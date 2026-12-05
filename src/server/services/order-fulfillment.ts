import { sendContractConfirmation } from "./contract-confirmation";
import { Prisma } from "@prisma/client";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { generateOrderNumber } from "@/lib/order-number";
import { ValidationError } from "@/server/errors";

type TransactionClient = Prisma.TransactionClient;

const RELEVANT_EVENT_TYPES = new Set<string>([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
]);

interface ResolvedLineItem {
  flockName: string;
  flockNumber: string;
  variantId: string;
  quantity: number;
  unitPriceCents: number;
  currency: string;
}

/**
 * Point d'entrée unique du webhook Stripe (appelé APRÈS vérification de
 * signature par le route handler — voir src/app/api/webhooks/stripe/route.ts).
 *
 * Idempotence : chaque `event.id` Stripe n'est traité qu'une seule fois,
 * garanti par l'insertion en base dans `StripeWebhookEvent` (clé primaire =
 * event.id) exécutée DANS LA MÊME transaction que les effets de bord
 * (création de commande, décrément de stock...). Si le traitement échoue en
 * cours de route, la transaction entière est annulée (y compris
 * l'enregistrement de l'event) : une re-livraison Stripe du même event sera
 * donc bien retraitée, au lieu d'être silencieusement ignorée.
 *
 * Les événements hors `RELEVANT_EVENT_TYPES` sont ignorés (no-op) — Stripe
 * peut envoyer beaucoup de types d'events non pertinents pour ce webhook.
 */
export async function handleStripeWebhookEvent(
  event: Stripe.Event,
): Promise<void> {
  if (!RELEVANT_EVENT_TYPES.has(event.type)) {
    return;
  }

  const session = event.data.object as Stripe.Checkout.Session;

  // Les appels réseau (récupération des line items) sont faits AVANT
  // d'ouvrir la transaction DB, pour ne jamais garder une transaction
  // ouverte pendant un I/O externe.
  const shouldFulfill =
    (event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded") &&
    session.payment_status !== "unpaid";

  const lineItems = await resolveLineItems(session.id);

  await prisma.$transaction(async (tx) => {
    // Different Stripe events for one session can arrive simultaneously.
    // The transaction lock also protects the first order creation, before a row exists.
    await tx.$queryRaw(
      Prisma.sql`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${session.id}))`,
    );
    const isNewEvent = await tryRecordEventOnce(tx, event);
    if (!isNewEvent) {
      logger.info("Event Stripe déjà traité, ignoré (idempotence).", {
        eventId: event.id,
        type: event.type,
      });
      return;
    }

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        if (session.payment_status === "unpaid") {
          // Moyen de paiement à notification différée : la session est
          // "completed" côté flux Checkout mais le paiement n'est pas
          // confirmé. On NE fulfill PAS ici (pas de commande finalisée, pas
          // de décrément de stock) — seulement `async_payment_succeeded`
          // (payment_status alors "paid") déclenchera le fulfillment réel.
          await recordPendingOrder(tx, session, lineItems);
        } else {
          await fulfillCheckoutSession(tx, session, lineItems);
        }
        break;
      }
      case "checkout.session.async_payment_failed": {
        await markCheckoutSessionFailed(tx, session, lineItems);
        break;
      }
      default:
        break;
    }
  });
  if (shouldFulfill) await sendContractConfirmation(session);
}

async function tryRecordEventOnce(
  tx: TransactionClient,
  event: Stripe.Event,
): Promise<boolean> {
  const result = await tx.stripeWebhookEvent.createMany({
    data: [{ id: event.id, type: event.type }],
    skipDuplicates: true,
  });
  return result.count === 1;
}

/**
 * Récupère les line items d'une Checkout Session via l'API Stripe (les
 * payloads d'event webhook n'incluent pas les line items par défaut).
 * Chaque Price Stripe porte `metadata.variantId` (posé lors de la
 * synchronisation, voir stripe-sync.ts) : c'est la source de vérité pour
 * relier une ligne à une `ProductVariant` locale, plutôt que de
 * ré-interroger `stripePriceId` (qui peut avoir changé entre-temps si le
 * prix a été re-synchronisé).
 */
async function resolveLineItems(
  sessionId: string,
): Promise<ResolvedLineItem[]> {
  const result: ResolvedLineItem[] = [];
  let cursor: string | undefined;
  do {
    const page = await stripe.checkout.sessions.listLineItems(sessionId, {
      expand: ["data.price.product"],
      limit: 100,
      ...(cursor ? { starting_after: cursor } : {}),
    });
    for (const item of page.data) {
      const price = item.price;
      const product = price?.product;
      const metadata =
        product && typeof product !== "string" && !product.deleted
          ? product.metadata
          : {};
      const variantId = price?.metadata?.variantId || metadata.variantId;
      if (
        !price ||
        !variantId ||
        price.unit_amount === null ||
        !Number.isInteger(item.quantity) ||
        (item.quantity ?? 0) <= 0
      )
        throw new ValidationError(
          `Ligne Stripe invalide pour la session ${sessionId}.`,
        );
      result.push({
        variantId,
        flockName: metadata.flockName ?? "",
        flockNumber: metadata.flockNumber ?? "",
        quantity: item.quantity!,
        unitPriceCents: price.unit_amount,
        currency: price.currency,
      });
    }
    cursor = page.has_more ? page.data.at(-1)?.id : undefined;
    if (page.has_more && !cursor)
      throw new ValidationError("Pagination Stripe incomplète.");
  } while (cursor);
  if (!result.length)
    throw new ValidationError(`Session ${sessionId} sans article.`);
  return result;
}

function resolveCartId(session: Stripe.Checkout.Session): string | null {
  return (
    session.client_reference_id ??
    (session.metadata?.cartId as string | undefined) ??
    null
  );
}

/** Use the authenticated identity captured at checkout, never an email match or mutable cart owner. */
async function resolveOwnership(
  tx: TransactionClient,
  session: Stripe.Checkout.Session,
) {
  const candidateCartId = resolveCartId(session);
  const candidateUserId = session.metadata?.userId || null;
  const cart = candidateCartId
    ? await tx.cart.findUnique({
        where: { id: candidateCartId },
        select: { id: true },
      })
    : null;
  const user = candidateUserId
    ? await tx.user.findUnique({
        where: { id: candidateUserId },
        select: { id: true },
      })
    : null;
  return { cartId: cart?.id ?? null, userId: user?.id ?? null };
}

async function persistItemsIfMissing(
  tx: TransactionClient,
  orderId: string,
  lineItems: ResolvedLineItem[],
) {
  if (await tx.orderItem.count({ where: { orderId } })) return;
  await tx.orderItem.createMany({
    data: lineItems.map((item) => ({ orderId, ...item })),
  });
}

/** A delayed payment already has a useful, immutable order summary, without consuming stock. */
async function recordPendingOrder(
  tx: TransactionClient,
  session: Stripe.Checkout.Session,
  lineItems: ResolvedLineItem[],
): Promise<void> {
  const existing = await tx.order.findUnique({
    where: { stripeCheckoutSessionId: session.id },
  });
  if (existing) return;
  const ownership = await resolveOwnership(tx, session);
  const guestEmail = session.customer_details?.email ?? null;
  if (!ownership.userId && !guestEmail)
    throw new ValidationError(
      `Session ${session.id} : identité client manquante.`,
    );
  const order = await tx.order.create({
    data: {
      orderNumber: generateOrderNumber(),
      ...ownership,
      guestEmail,
      status: "PENDING",
      totalCents:
        session.amount_total ??
        lineItems.reduce(
          (sum, item) => sum + item.unitPriceCents * item.quantity,
          0,
        ),
      currency: session.currency ?? "eur",
      stripeCheckoutSessionId: session.id,
    },
  });
  await persistItemsIfMissing(tx, order.id, lineItems);
  await upsertAddressIfMissing(tx, order.id, session);
}

/** Payment and stock are fulfilled exactly once, independently of later logistics status changes. */
async function fulfillCheckoutSession(
  tx: TransactionClient,
  session: Stripe.Checkout.Session,
  lineItems: ResolvedLineItem[],
): Promise<void> {
  const existingOrder = await tx.order.findUnique({
    where: { stripeCheckoutSessionId: session.id },
  });
  if (existingOrder?.fulfilledAt) return;
  // Also preserve legacy completed orders during an incremental rollout.
  if (
    existingOrder &&
    ["PAID", "SHIPPED", "DELIVERED", "REFUNDED"].includes(existingOrder.status)
  )
    return;
  const ownership = await resolveOwnership(tx, session);
  const guestEmail =
    session.customer_details?.email ?? existingOrder?.guestEmail ?? null;
  const userId = existingOrder?.userId ?? ownership.userId;
  if (!userId && !guestEmail)
    throw new ValidationError(
      `Session ${session.id} : identité client manquante.`,
    );
  const data = {
    userId,
    guestEmail,
    cartId: existingOrder?.cartId ?? ownership.cartId,
    totalCents:
      session.amount_total ??
      lineItems.reduce(
        (sum, item) => sum + item.unitPriceCents * item.quantity,
        0,
      ),
    currency: session.currency ?? lineItems[0]?.currency ?? "eur",
    stripePaymentIntentId:
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : (session.payment_intent?.id ?? null),
  };
  const order = await tx.order.upsert({
    where: { stripeCheckoutSessionId: session.id },
    update: { ...data, status: "PAID" },
    create: {
      ...data,
      orderNumber: generateOrderNumber(),
      status: "PAID",
      stripeCheckoutSessionId: session.id,
    },
  });
  await persistItemsIfMissing(tx, order.id, lineItems);
  await decrementStockForOrder(tx, order.id, order.orderNumber, lineItems);
  await tx.order.update({
    where: { id: order.id },
    data: { fulfilledAt: new Date() },
  });
  await upsertAddressIfMissing(tx, order.id, session);
  if (data.cartId)
    await tx.cart.updateMany({
      where: { id: data.cartId, status: "ACTIVE" },
      data: { status: "CONVERTED" },
    });
}

/**
 * Décrémente le stock de chaque variante commandée, de façon atomique
 * (`UPDATE ... WHERE stock >= quantity`, sans jamais passer sous 0).
 *
 * Cas limite documenté : stock insuffisant au moment du fulfillment (une
 * commande en attente peut coexister avec le stock vendu par un autre
 * paiement plus rapide, ou un ajustement manuel entre-temps). Le paiement
 * ayant déjà été encaissé par Stripe, la commande N'EST PAS annulée : le
 * stock est clampé à 0 et un log d'erreur explicite est émis pour
 * traitement manuel (backorder, remboursement partiel...) — l'outillage
 * admin correspondant sera livré en Phase 4.
 */
async function decrementStockForOrder(
  tx: TransactionClient,
  orderId: string,
  orderNumber: string,
  lineItems: ResolvedLineItem[],
): Promise<void> {
  const items = await tx.orderItem.findMany({
    where: { orderId },
    orderBy: { id: "asc" },
  });
  const totals = new Map<string, number>();
  for (const item of lineItems)
    totals.set(
      item.variantId,
      (totals.get(item.variantId) ?? 0) + item.quantity,
    );
  // Reserve the available units and record exactly which order lines received them.
  // Stable variant ordering also avoids deadlocks between simultaneous multi-variant orders.
  for (const [variantId, quantity] of [...totals].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM product_variants WHERE id = ${variantId} FOR NO KEY UPDATE`,
    );
    const variant = await tx.productVariant.findUniqueOrThrow({
      where: { id: variantId },
    });
    const reserved = Math.min(variant.stock, quantity);
    if (reserved > 0)
      await tx.productVariant.update({
        where: { id: variantId },
        data: { stock: { decrement: reserved } },
      });
    let remaining = reserved;
    for (const item of items.filter((item) => item.variantId === variantId)) {
      const stockReservedQuantity = Math.min(item.quantity, remaining);
      await tx.orderItem.update({
        where: { id: item.id },
        data: { stockReservedQuantity },
      });
      remaining -= stockReservedQuantity;
    }
    if (reserved < quantity) {
      await tx.order.update({
        where: { id: orderId },
        data: { needsStockReview: true },
      });
      logger.error(
        "Stock insuffisant pour une commande payée — réapprovisionnement et vérification requis.",
        {
          orderNumber,
          variantId,
          requestedQuantity: quantity,
          reservedQuantity: reserved,
        },
      );
    }
  }
}

async function upsertAddressIfMissing(
  tx: TransactionClient,
  orderId: string,
  session: Stripe.Checkout.Session,
): Promise<void> {
  const existingAddress = await tx.address.findUnique({ where: { orderId } });
  if (existingAddress) return;

  const shipping = session.collected_information?.shipping_details ?? null;
  const billingAddress = session.customer_details?.address ?? null;
  const address = shipping?.address ?? billingAddress;

  if (!address) {
    // Aucune adresse collectée (ne devrait pas arriver : shipping_address_collection
    // est activé à la création de la session — voir checkout.ts). On ne bloque pas
    // le fulfillment pour autant, l'adresse pourra être complétée manuellement.
    logger.warn(
      "Aucune adresse disponible pour la commande — à compléter manuellement.",
      {
        orderId,
        sessionId: session.id,
      },
    );
    return;
  }

  const fullName =
    shipping?.name ?? session.customer_details?.name ?? "Client Wooka";
  const [firstName, ...rest] = fullName.trim().split(/\s+/);

  await tx.address.create({
    data: {
      orderId,
      firstName: firstName || fullName,
      lastName: rest.join(" ") || "-",
      line1: address.line1 ?? "-",
      line2: address.line2 ?? null,
      city: address.city ?? "-",
      postalCode: address.postal_code ?? "-",
      country: address.country ?? "-",
      phone: session.customer_details?.phone ?? null,
    },
  });
}

/** A failed delayed payment never regresses a paid, shipped or refunded order. */
async function markCheckoutSessionFailed(
  tx: TransactionClient,
  session: Stripe.Checkout.Session,
  lineItems: ResolvedLineItem[],
): Promise<void> {
  await recordPendingOrder(tx, session, lineItems);
  const existing = await tx.order.findUnique({
    where: { stripeCheckoutSessionId: session.id },
  });
  if (!existing || existing.fulfilledAt || existing.status !== "PENDING")
    return;
  await tx.order.update({
    where: { id: existing.id },
    data: { status: "FAILED" },
  });
}
