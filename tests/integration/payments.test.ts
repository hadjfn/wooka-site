import { createHash, randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import path from "node:path";
import StripeSDK from "stripe";
import {
  beforeAll,
  beforeEach,
  afterAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";

// Only Stripe/HTTP identity are simulated: every transaction, constraint and lock uses local PostgreSQL.
const run = `QA-DEV-PAYMENTS-${randomUUID()}`;
const sessionPrefix = `cs_test_${run}`;
const eventPrefix = `evt_${run}`;
const userId = `${run}-user`;
const productId = `${run}-product`;
const variantId = `${run}-variant`;
const cartIds: string[] = [];
let token: string;
let cartSequence = 0;
let localDatabaseVerified = false;
let realConfirmation = false;
const capturedMailIds: string[] = [];
const originalWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const localWebhookSecret = `whsec_integration_${randomUUID()}`;
const stripeSessions = new Map<string, Stripe.Checkout.Session>();
const stripePayloads = new Map<string, Stripe.Checkout.SessionCreateParams>();
const stripeKeys = new Map<string, string>();
vi.mock("@/auth", () => ({
  auth: async () => ({
    user: { id: userId, email: "payment-qa@example.invalid" },
  }),
}));
vi.mock("@/lib/cart-cookie", () => ({ readCartToken: async () => token }));
vi.mock("@/lib/legal/config", async (original) => ({
  ...(await original<typeof import("@/lib/legal/config")>()),
  salesReady: () => true,
}));
vi.mock("@/server/services/contract-confirmation", async (original) => {
  const actual =
    await original<typeof import("@/server/services/contract-confirmation")>();
  return {
    sendContractConfirmation: async (session: Stripe.Checkout.Session) => {
      if (realConfirmation) await actual.sendContractConfirmation(session);
    },
  };
});
vi.mock("@/lib/stripe", async () => {
  const { default: ActualStripe } = await import("stripe");
  const verifier = new ActualStripe("sk_test_local_signature_verification");
  return {
    assertStripeConfigured: () => {},
    stripe: {
      webhooks: verifier.webhooks,
      checkout: {
        sessions: {
          create: async (
            payload: Stripe.Checkout.SessionCreateParams,
            options: { idempotencyKey: string },
          ) => {
            const known = stripeKeys.get(options.idempotencyKey);
            if (known) return structuredClone(stripeSessions.get(known));
            const id = `${sessionPrefix}_${stripeSessions.size + 1}`;
            const session = {
              id,
              status: "open",
              payment_status: "unpaid",
              mode: "payment",
              url: `https://checkout.stripe.com/test/${id}`,
              metadata: payload.metadata,
              client_reference_id: payload.client_reference_id,
              currency: "eur",
              payment_intent: `pi_${id}`,
              amount_total: (payload.line_items ?? []).reduce(
                (n, i) =>
                  n + (i.price_data?.unit_amount ?? 0) * (i.quantity ?? 0),
                payload.shipping_options?.[0]?.shipping_rate_data?.fixed_amount
                  ?.amount ?? 0,
              ),
              customer_details: {
                email: "payment-qa@example.invalid",
                name: "Test Client",
                phone: null,
                address: {
                  line1: "1 rue de test",
                  city: "Paris",
                  postal_code: "75001",
                  country: "FR",
                },
              },
              collected_information: {
                shipping_details: {
                  name: "Test Client",
                  address: {
                    line1: "1 rue de test",
                    city: "Paris",
                    postal_code: "75001",
                    country: "FR",
                  },
                },
              },
            } as Stripe.Checkout.Session;
            stripeKeys.set(options.idempotencyKey, id);
            stripeSessions.set(id, session);
            stripePayloads.set(id, structuredClone(payload));
            return structuredClone(session);
          },
          retrieve: async (id: string) =>
            structuredClone(stripeSessions.get(id)),
          expire: async (id: string) => {
            const session = stripeSessions.get(id)!;
            if (session.status !== "open") throw new Error("already complete");
            session.status = "expired";
            session.url = null;
            return structuredClone(session);
          },
          listLineItems: async (id: string) => ({
            has_more: false,
            data: stripePayloads.get(id)!.line_items!.map((item, index) => ({
              id: `${id}_li_${index}`,
              quantity: item.quantity,
              price: {
                unit_amount: item.price_data!.unit_amount,
                currency: "eur",
                metadata: {},
                product: {
                  id: `${id}_prod_${index}`,
                  metadata: item.price_data!.product_data!.metadata,
                },
              },
            })),
          }),
        },
      },
    },
  };
});
const { createCheckoutSession } = await import("@/server/services/checkout");
const { handleStripeWebhookEvent } =
  await import("@/server/services/order-fulfillment");
const { LEGAL_VERSION } = await import("@/lib/legal/config");
const acceptance = { acceptedTerms: true, termsVersion: LEGAL_VERSION };

async function addCart(quantity = 2, flockName = "ALICE") {
  const id = `${run}-cart-${++cartSequence}`;
  token = `${id}-token`;
  cartIds.push(id);
  await prisma.cart.create({
    data: {
      id,
      token,
      userId,
      items: { create: { variantId, quantity, flockName, flockNumber: "07" } },
    },
  });
  return id;
}
async function startCheckout(quantity = 2) {
  await addCart(quantity);
  const { url } = await createCheckoutSession("fr", acceptance);
  return stripeSessions.get(url.split("/").at(-1)!)!;
}
function event(
  session: Stripe.Checkout.Session,
  suffix: string,
  type: string,
  status: "paid" | "unpaid" = "paid",
) {
  return {
    id: `${eventPrefix}-${suffix}`,
    type,
    data: {
      object: {
        ...structuredClone(session),
        status: "complete",
        payment_status: status,
      },
    },
  } as Stripe.Event;
}
async function orderFor(session: Stripe.Checkout.Session) {
  return prisma.order.findUniqueOrThrow({
    where: { stripeCheckoutSessionId: session.id },
    include: { items: true, address: true },
  });
}

beforeAll(async () => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  if (
    process.env.WOOKA_DEV_MODE !== "true" ||
    process.env.VERCEL ||
    !["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname)
  )
    throw new Error(
      "Integration tests require explicit local development mode and a loopback database.",
    );
  localDatabaseVerified = true;
  process.env.STRIPE_WEBHOOK_SECRET = localWebhookSecret;
  await prisma.user.create({
    data: {
      id: userId,
      email: `${run.toLowerCase()}@example.invalid`,
      name: "Payment QA",
    },
  });
  await prisma.product.create({
    data: {
      id: productId,
      slug: run.toLowerCase(),
      nameFr: "Maillot QA local",
      nameEn: "Local QA jersey",
      variants: {
        create: {
          id: variantId,
          sku: run,
          color: "Rouge",
          size: "M",
          priceCents: 3900,
          stock: 10,
        },
      },
    },
  });
});
beforeEach(async () => {
  realConfirmation = false;
  await prisma.productVariant.update({
    where: { id: variantId },
    data: { stock: 10 },
  });
});
afterAll(async () => {
  if (!localDatabaseVerified) {
    await prisma.$disconnect();
    return;
  }
  // Remove only fixtures bearing this run's unguessable prefix, never reset the database.
  await prisma.order.deleteMany({
    where: { stripeCheckoutSessionId: { startsWith: sessionPrefix } },
  });
  await prisma.stripeWebhookEvent.deleteMany({
    where: { id: { startsWith: eventPrefix } },
  });
  await prisma.checkoutAgreement.deleteMany({
    where: { cartId: { in: cartIds } },
  });
  await prisma.cart.deleteMany({ where: { id: { in: cartIds } } });
  await prisma.product.deleteMany({ where: { id: productId } });
  await prisma.user.deleteMany({ where: { id: userId } });
  for (const id of capturedMailIds) {
    await unlink(
      path.join(process.cwd(), ".local", "mail", `${id}.json`),
    ).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
  if (originalWebhookSecret === undefined)
    delete process.env.STRIPE_WEBHOOK_SECRET;
  else process.env.STRIPE_WEBHOOK_SECRET = originalWebhookSecret;
  await prisma.$disconnect();
});

describe("payments with real local PostgreSQL and simulated Stripe", () => {
  it("serializes concurrent checkout double clicks into one immutable session", async () => {
    const cartId = await addCart();
    const urls = await Promise.all(
      Array.from({ length: 6 }, () => createCheckoutSession("fr", acceptance)),
    );
    expect(new Set(urls.map((r) => r.url)).size).toBe(1);
    expect(await prisma.checkoutAgreement.count({ where: { cartId } })).toBe(1);
  });
  it("stores the pending order and fulfills concurrent different events exactly once", async () => {
    const session = await startCheckout();
    await handleStripeWebhookEvent(
      event(session, "pending", "checkout.session.completed", "unpaid"),
    );
    const pending = await orderFor(session);
    expect(pending).toMatchObject({
      status: "PENDING",
      totalCents: 8559,
      fulfilledAt: null,
      userId,
    });
    expect(pending.items[0]).toMatchObject({
      flockName: "ALICE",
      flockNumber: "07",
      stockReservedQuantity: 0,
    });
    await Promise.all([
      handleStripeWebhookEvent(
        event(
          session,
          "parallel-one",
          "checkout.session.async_payment_succeeded",
        ),
      ),
      handleStripeWebhookEvent(
        event(session, "parallel-two", "checkout.session.completed"),
      ),
      handleStripeWebhookEvent(
        event(
          session,
          "parallel-one",
          "checkout.session.async_payment_succeeded",
        ),
      ),
    ]);
    const paid = await orderFor(session);
    expect(paid.status).toBe("PAID");
    expect(paid.items).toHaveLength(1);
    expect(paid.items[0].stockReservedQuantity).toBe(2);
    expect(
      (
        await prisma.productVariant.findUniqueOrThrow({
          where: { id: variantId },
        })
      ).stock,
    ).toBe(8);
  });
  it("preserves every paid attempt of the same cart", async () => {
    const session = await startCheckout();
    const other = { ...session, id: `${session.id}_legacy_second` };
    stripePayloads.set(other.id, stripePayloads.get(session.id)!);
    await Promise.all([
      handleStripeWebhookEvent(
        event(session, "samecart-one", "checkout.session.completed"),
      ),
      handleStripeWebhookEvent(
        event(other, "samecart-two", "checkout.session.completed"),
      ),
    ]);
    expect(
      await prisma.order.count({
        where: { cartId: session.client_reference_id! },
      }),
    ).toBe(2);
    expect(
      (
        await prisma.productVariant.findUniqueOrThrow({
          where: { id: variantId },
        })
      ).stock,
    ).toBe(6);
  });
  it("reserves exactly the remaining stock when two payments race for the last units", async () => {
    const one = await startCheckout();
    const two = await startCheckout();
    await prisma.productVariant.update({
      where: { id: variantId },
      data: { stock: 3 },
    });
    await Promise.all([
      handleStripeWebhookEvent(
        event(one, "lastunits-one", "checkout.session.completed"),
      ),
      handleStripeWebhookEvent(
        event(two, "lastunits-two", "checkout.session.completed"),
      ),
    ]);
    const orders = await prisma.order.findMany({
      where: { stripeCheckoutSessionId: { in: [one.id, two.id] } },
      include: { items: true },
    });
    expect(orders.filter((o) => o.needsStockReview)).toHaveLength(1);
    expect(
      orders
        .flatMap((o) => o.items)
        .reduce((n, i) => n + i.stockReservedQuantity, 0),
    ).toBe(3);
    expect(
      (
        await prisma.productVariant.findUniqueOrThrow({
          where: { id: variantId },
        })
      ).stock,
    ).toBe(0);
  });
  it("preserves a shipped order when later success and failure events arrive", async () => {
    const session = await startCheckout();
    await handleStripeWebhookEvent(
      event(session, "ship-paid", "checkout.session.completed"),
    );
    const order = await orderFor(session);
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "SHIPPED", trackingNumber: "QA-LOCAL-ONLY" },
    });
    await handleStripeWebhookEvent(
      event(
        session,
        "ship-late-success",
        "checkout.session.async_payment_succeeded",
      ),
    );
    await handleStripeWebhookEvent(
      event(
        session,
        "ship-late-failure",
        "checkout.session.async_payment_failed",
        "unpaid",
      ),
    );
    expect((await orderFor(session)).status).toBe("SHIPPED");
    expect(
      (
        await prisma.productVariant.findUniqueOrThrow({
          where: { id: variantId },
        })
      ).stock,
    ).toBe(8);
  });
  it("rolls back webhook acknowledgement and order if the real database rejects a line", async () => {
    const session = await startCheckout();
    const payload = stripePayloads.get(session.id)!;
    payload.line_items![0].price_data!.product_data!.metadata!.variantId =
      "QA-DEV-NONEXISTENT-VARIANT";
    const notification = event(
      session,
      "rollback",
      "checkout.session.completed",
    );
    await expect(handleStripeWebhookEvent(notification)).rejects.toThrow();
    expect(
      await prisma.stripeWebhookEvent.count({ where: { id: notification.id } }),
    ).toBe(0);
    expect(
      await prisma.order.count({
        where: { stripeCheckoutSessionId: session.id },
      }),
    ).toBe(0);
    payload.line_items![0].price_data!.product_data!.metadata!.variantId =
      variantId;
    await handleStripeWebhookEvent(notification);
    expect((await orderFor(session)).status).toBe("PAID");
  });
});

it("verifies real Stripe signatures, fulfills once and captures the real local confirmation", async () => {
  realConfirmation = true;
  const session = await startCheckout();
  const notification = {
    ...event(session, "signed-http", "checkout.session.completed"),
    livemode: false,
  };
  const payload = JSON.stringify(notification);
  const verifier = new StripeSDK("sk_test_local_signature_verification");
  const signature = verifier.webhooks.generateTestHeaderString({
    payload,
    secret: localWebhookSecret,
  });
  const { POST } = await import("@/app/api/webhooks/stripe/route");
  const request = (body: string, header = signature) =>
    new Request("http://localhost:3010/api/webhooks/stripe", {
      method: "POST",
      headers: { "stripe-signature": header },
      body,
    });
  const agreementId = session.metadata!.agreementId;
  const mailId = createHash("sha256")
    .update(`contract-${agreementId}`)
    .digest("hex");
  capturedMailIds.push(mailId);
  // Whitespace tampering invalidates the HMAC over the raw request body.
  expect((await POST(request(payload + " "))).status).toBe(400);
  expect(
    await prisma.order.count({
      where: { stripeCheckoutSessionId: session.id },
    }),
  ).toBe(0);
  const livePayload = JSON.stringify({ ...notification, livemode: true });
  const liveSignature = verifier.webhooks.generateTestHeaderString({
    payload: livePayload,
    secret: localWebhookSecret,
  });
  expect((await POST(request(livePayload, liveSignature))).status).toBe(400);
  expect(
    await prisma.order.count({
      where: { stripeCheckoutSessionId: session.id },
    }),
  ).toBe(0);
  expect((await POST(request(payload))).status).toBe(200);
  expect((await POST(request(payload))).status).toBe(200);
  const paid = await orderFor(session);
  expect(paid.items[0]).toMatchObject({
    flockName: "ALICE",
    flockNumber: "07",
    stockReservedQuantity: 2,
  });
  expect(
    (
      await prisma.productVariant.findUniqueOrThrow({
        where: { id: variantId },
      })
    ).stock,
  ).toBe(8);
  const { listDevEmails } = await import("@/server/services/dev-mailbox");
  const mail = (await listDevEmails()).filter((m) => m.id === mailId);
  expect(mail).toHaveLength(1);
  expect(mail[0].text).toContain("Pseudo : ALICE — Numéro : 07");
  expect(mail[0].text).toContain("85.59 EUR");
  expect(
    (
      await prisma.checkoutAgreement.findUniqueOrThrow({
        where: { id: agreementId },
      })
    ).confirmationSentAt,
  ).toBeInstanceOf(Date);
});
