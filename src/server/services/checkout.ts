import { createHash } from "node:crypto";
import type Stripe from "stripe";
import { Prisma, type CheckoutAgreement } from "@prisma/client";
import { auth } from "@/auth";
import { flockingText } from "@/lib/flocking";
import { salesReady, LEGAL_VERSION } from "@/lib/legal/config";
import { shippingZoneForCountry } from "@/lib/legal/shipping";
import { termsText } from "@/lib/legal/content";
import { prisma } from "@/lib/prisma";
import { readCartToken } from "@/lib/cart-cookie";
import { assertStripeConfigured, stripe } from "@/lib/stripe";
import {
  ConflictError,
  InsufficientStockError,
  NotFoundError,
  ValidationError,
} from "@/server/errors";
import type { Locale } from "@/server/services/catalog";

function buildLocalizedUrl(
  siteUrl: string,
  locale: Locale,
  path: string,
): string {
  return `${siteUrl}${locale === "en" ? "/en" : ""}${path}`;
}

/** One active Stripe attempt per cart, with immutable parameters and network retry idempotence. */
export async function createCheckoutSession(
  locale: Locale,
  agreement: { acceptedTerms: boolean; termsVersion: string },
  shippingCountry?: string,
): Promise<{ url: string }> {
  if (
    agreement?.acceptedTerms !== true ||
    agreement?.termsVersion !== LEGAL_VERSION
  )
    throw new ValidationError("Veuillez accepter la version actuelle des CGV.");
  if (!salesReady())
    throw new ValidationError("Les ventes ne sont pas encore ouvertes.");
  const shipping = shippingZoneForCountry(shippingCountry);
  if (!shipping)
    throw new ValidationError(
      "La destination de livraison sélectionnée n’est pas disponible.",
    );
  const normalizedShippingCountry = shippingCountry?.trim().toUpperCase();
  assertStripeConfigured();

  const token = await readCartToken();
  if (!token) throw new NotFoundError("Aucun panier actif pour ce visiteur.");
  const customer = await auth();
  const cart = await prisma.cart.findUnique({
    where: { token },
    include: {
      items: {
        include: { variant: { include: { product: true } } },
        orderBy: { id: "asc" },
      },
    },
  });
  if (!cart || (cart.userId && cart.userId !== customer?.user?.id))
    throw new NotFoundError("Aucun panier actif pour ce visiteur.");
  if (cart.status !== "ACTIVE" || cart.items.length === 0)
    throw new ValidationError(
      "Le panier est vide ou déjà converti en commande.",
    );
  if (cart.items.length > 100)
    throw new ValidationError(
      "Le panier ne peut pas dépasser 100 articles différents.",
    );

  const quantities = new Map<string, number>();
  for (const item of cart.items)
    quantities.set(
      item.variantId,
      (quantities.get(item.variantId) ?? 0) + item.quantity,
    );
  for (const item of cart.items) {
    if (item.variant.product.status !== "ACTIVE")
      throw new ValidationError(
        "Un produit de votre panier n’est plus disponible. Retirez-le pour continuer.",
      );
    if (item.variant.currency.toLowerCase() !== "eur")
      throw new ValidationError("Ce panier doit être réglé en euros.");
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0 ||
      !Number.isInteger(item.variant.priceCents) ||
      item.variant.priceCents <= 0
    )
      throw new ValidationError(
        "Le panier contient une quantité ou un prix invalide.",
      );
    const quantity = quantities.get(item.variantId)!;
    if (quantity > item.variant.stock)
      throw new InsufficientStockError(
        `Stock insuffisant pour la variante ${item.variantId}.`,
        item.variantId,
        quantity,
        item.variant.stock,
      );
  }

  // Inline immutable prices always reflect the server catalogue, even after a failed catalogue sync.
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] =
    cart.items.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: "eur",
        unit_amount: item.variant.priceCents,
        product_data: {
          name: `${locale === "en" ? item.variant.product.nameEn : item.variant.product.nameFr} — ${item.variant.size} / ${item.variant.color}`,
          ...(flockingText(item) ? { description: flockingText(item) } : {}),
          metadata: {
            variantId: item.variantId,
            flockName: item.flockName ?? "",
            flockNumber: item.flockNumber ?? "",
          },
        },
      },
    }));
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");
  const contract = termsText();
  const cartSummary =
    cart.items
      .map(
        (item) =>
          `${item.variant.product.nameFr} — ${item.variant.size} / ${item.variant.color} — ${item.variant.sku} — ${flockingText(item) || "Sans flocage"} — quantité ${item.quantity} — prix unitaire TTC ${(item.variant.priceCents / 100).toFixed(2)} EUR`,
      )
      .join("\n") +
    `\n${shipping.labelFr}${normalizedShippingCountry ? ` (${normalizedShippingCountry})` : ""} : ${(shipping.feeCents / 100).toFixed(2)} EUR ; délai de ${shipping.minDays} à ${shipping.maxDays} jours ouvrés à compter de la confirmation.`;
  const payload: Stripe.Checkout.SessionCreateParams = {
    mode: "payment",
    line_items: lineItems,
    success_url: buildLocalizedUrl(
      siteUrl,
      locale,
      "/checkout/success?session_id={CHECKOUT_SESSION_ID}",
    ),
    cancel_url: buildLocalizedUrl(siteUrl, locale, "/checkout/cancel"),
    client_reference_id: cart.id,
    metadata: {
      cartId: cart.id,
      userId: customer?.user?.id ?? "",
      shippingZone: shipping.id,
      shippingCountry: normalizedShippingCountry ?? "",
    },
    ...(customer?.user?.email ? { customer_email: customer.user.email } : {}),
    consent_collection: { terms_of_service: "required" },
    custom_text: {
      terms_of_service_acceptance: {
        message: `J’accepte les [conditions générales de vente](${siteUrl}/cgv).`,
      },
      submit: {
        message:
          "Commande avec obligation de paiement. Les prix incluent les taxes applicables.",
      },
    },
    shipping_options: [
      {
        shipping_rate_data: {
          display_name: locale === "en" ? shipping.labelEn : shipping.labelFr,
          type: "fixed_amount",
          fixed_amount: { amount: shipping.feeCents, currency: "eur" },
          delivery_estimate: {
            minimum: { unit: "business_day", value: shipping.minDays },
            maximum: { unit: "business_day", value: shipping.maxDays },
          },
        },
      },
    ],
    // Checkout must only accept the country that determined this rate. Passing
    // all countries here would let a buyer choose a cheaper zone afterwards.
    shipping_address_collection: {
      allowed_countries: [
        (normalizedShippingCountry ??
          shipping
            .countries[0]) as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry,
      ],
    },
    phone_number_collection: { enabled: false },
  };
  const checkoutKey = createHash("sha256")
    .update(
      JSON.stringify({
        payload,
        cartSummary,
        contract,
        version: LEGAL_VERSION,
      }),
    )
    .digest("hex");

  for (let attempt = 0; attempt < 3; attempt++) {
    // A unique activeCartId serializes even concurrent requests with different snapshots.
    let record: CheckoutAgreement;
    try {
      record = await prisma.checkoutAgreement.upsert({
        where: { activeCartId: cart.id },
        update: {},
        create: {
          cartId: cart.id,
          activeCartId: cart.id,
          checkoutKey,
          checkoutPayload: payload as unknown as Prisma.InputJsonValue,
          version: LEGAL_VERSION,
          termsText: contract,
          cartSummary,
        },
      });
    } catch (error) {
      // Prisma can emulate an upsert when several unique fields are present.
      // A competing request may have won the slot between its read and insert.
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== "P2002"
      )
        throw error;
      const winner = await prisma.checkoutAgreement.findUnique({
        where: { activeCartId: cart.id },
      });
      if (!winner) throw error;
      record = winner;
    }
    if (!record.checkoutPayload) throw new Error("Checkout snapshot missing");
    const savedPayload =
      record.checkoutPayload as unknown as Stripe.Checkout.SessionCreateParams;
    let session: Stripe.Checkout.Session;
    if (record.stripeSessionId) {
      session = await stripe.checkout.sessions.retrieve(record.stripeSessionId);
    } else {
      // An uncertain response is retried with exactly the same request and idempotency key.
      session = await stripe.checkout.sessions.create(
        {
          ...savedPayload,
          metadata: {
            ...savedPayload.metadata,
            agreementId: record.id,
            termsVersion: record.version,
            termsAcceptedAt: record.acceptedAt.toISOString(),
          },
        },
        { idempotencyKey: `checkout-${record.id}` },
      );
      await prisma.checkoutAgreement.update({
        where: { id: record.id },
        data: { stripeSessionId: session.id },
      });
    }

    if (session.status === "open" && record.checkoutKey !== checkoutKey) {
      try {
        session = await stripe.checkout.sessions.expire(session.id);
      } catch (error) {
        // The customer may have completed payment while the cart was being edited.
        session = await stripe.checkout.sessions.retrieve(session.id);
        if (session.status === "open") throw error;
      }
    }
    if (session.status === "complete") {
      const order = await prisma.order.findUnique({
        where: { stripeCheckoutSessionId: session.id },
        select: { status: true },
      });
      if (session.payment_status !== "unpaid" || order?.status !== "FAILED")
        return {
          url: buildLocalizedUrl(
            siteUrl,
            locale,
            `/checkout/success?session_id=${encodeURIComponent(session.id)}`,
          ),
        };
      // A definitively failed delayed payment may be retried as a fresh session.
    } else if (session.status === "open") {
      if (!session.url)
        throw new Error(
          "Stripe n'a pas renvoyé d'URL de redirection pour cette Checkout Session.",
        );
      return { url: session.url };
    } else if (session.status !== "expired") {
      throw new Error("État de session Stripe inattendu.");
    }
    await prisma.checkoutAgreement.updateMany({
      where: { id: record.id, activeCartId: cart.id },
      data: { activeCartId: null, checkoutKey: null },
    });
  }
  throw new ConflictError(
    "Le panier a changé pendant le paiement. Veuillez réessayer.",
  );
}
