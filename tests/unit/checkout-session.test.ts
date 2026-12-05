import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CheckoutAgreement } from "@prisma/client";
import type Stripe from "stripe";
import { LEGAL_VERSION } from "@/lib/legal/config";

// Stripe API and database are simulated here. Real sandbox payments are a separate integration check.
interface Variant {
  id: string;
  priceCents: number;
  currency: string;
  stock: number;
  status?: "ACTIVE" | "ARCHIVED";
}
interface Item {
  id: string;
  variantId: string;
  quantity: number;
  flockName?: string;
  flockNumber?: string;
}
let items: Item[];
let variants: Variant[];
let cart: { id: string; status: string; userId: string | null } | null;
let cookieToken: string | null;
let customer: { user: { id: string; email: string } } | null;
let ready: boolean;
let records: CheckoutAgreement[];
let sessions: Map<string, Stripe.Checkout.Session>;
let requests: Map<string, Stripe.Checkout.SessionCreateParams>;
let orderStatus: string | null;
const createSessionMock = vi.fn();
const retrieveSessionMock = vi.fn();
const expireSessionMock = vi.fn();
vi.mock("@/auth", () => ({ auth: vi.fn(async () => customer) }));
vi.mock("@/lib/legal/config", async (original) => ({
  ...(await original<typeof import("@/lib/legal/config")>()),
  salesReady: () => ready,
}));
vi.mock("@/lib/legal/shipping", () => ({
  shippingConfig: () => ({
    zones: [
      {
        id: "france",
        labelFr: "France",
        labelEn: "France",
        countries: ["FR"],
        feeCents: 759,
        minDays: 3,
        maxDays: 7,
      },
    ],
  }),
  shippingZoneForCountry: (country?: string) =>
    !country || country === "FR"
      ? {
          id: "france",
          labelFr: "France",
          labelEn: "France",
          countries: ["FR"],
          feeCents: 759,
          minDays: 3,
          maxDays: 7,
        }
      : null,
}));
vi.mock("@/lib/cart-cookie", () => ({
  readCartToken: vi.fn(async () => cookieToken),
}));
vi.mock("@/lib/stripe", () => ({
  stripe: {
    checkout: {
      sessions: {
        create: (...args: unknown[]) => createSessionMock(...args),
        retrieve: (...args: unknown[]) => retrieveSessionMock(...args),
        expire: (...args: unknown[]) => expireSessionMock(...args),
      },
    },
  },
  assertStripeConfigured: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    checkoutAgreement: {
      upsert: vi.fn(
        async ({
          where,
          create,
        }: {
          where: { activeCartId: string };
          create: Partial<CheckoutAgreement>;
        }) => {
          let record = records.find(
            (r) => r.activeCartId === where.activeCartId,
          );
          if (!record) {
            record = {
              ...structuredClone(create),
              id: `agreement_${records.length + 1}`,
              stripeSessionId: null,
              acceptedAt: new Date("2026-09-30T12:00:00Z"),
              confirmationSentAt: null,
            } as CheckoutAgreement;
            records.push(record);
          }
          return structuredClone(record);
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<CheckoutAgreement>;
        }) =>
          Object.assign(
            records.find((r) => r.id === where.id)!,
            data,
          ),
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; activeCartId: string };
          data: Partial<CheckoutAgreement>;
        }) => {
          const record = records.find(
            (r) => r.id === where.id && r.activeCartId === where.activeCartId,
          );
          if (record) Object.assign(record, data);
          return { count: record ? 1 : 0 };
        },
      ),
    },
    order: {
      findUnique: vi.fn(async () =>
        orderStatus ? { status: orderStatus } : null,
      ),
    },
    cart: {
      findUnique: vi.fn(async () =>
        cart
          ? {
              ...cart,
              items: items.map((item) => {
                const variant = variants.find((v) => v.id === item.variantId)!;
                return {
                  ...item,
                  flockName: item.flockName ?? "",
                  flockNumber: item.flockNumber ?? "",
                  variant: {
                    ...variant,
                    size: "M",
                    color: "Rouge",
                    sku: "WK-M",
                    product: {
                      nameFr: "Maillot",
                      nameEn: "Jersey",
                      status: variant.status ?? "ACTIVE",
                    },
                  },
                };
              }),
            }
          : null,
      ),
    },
  },
}));
const { createCheckoutSession } = await import("@/server/services/checkout");
const acceptance = { acceptedTerms: true, termsVersion: LEGAL_VERSION };

beforeEach(() => {
  vi.clearAllMocks();
  ready = true;
  cookieToken = "tok";
  customer = null;
  orderStatus = null;
  cart = { id: "cart_1", status: "ACTIVE", userId: null };
  items = [{ id: "item_1", variantId: "v1", quantity: 2 }];
  variants = [{ id: "v1", priceCents: 3900, currency: "eur", stock: 10 }];
  records = [];
  sessions = new Map();
  requests = new Map();
  createSessionMock
    .mockReset()
    .mockImplementation(
      async (
        payload: Stripe.Checkout.SessionCreateParams,
        options: { idempotencyKey: string },
      ) => {
        if (sessions.has(options.idempotencyKey))
          return structuredClone(sessions.get(options.idempotencyKey));
        const session = {
          id: `cs_${sessions.size + 1}`,
          status: "open",
          payment_status: "unpaid",
          url: `https://checkout.stripe.com/test/${sessions.size + 1}`,
        } as Stripe.Checkout.Session;
        sessions.set(options.idempotencyKey, session);
        requests.set(session.id, structuredClone(payload));
        return structuredClone(session);
      },
    );
  retrieveSessionMock
    .mockReset()
    .mockImplementation(async (id: string) =>
      structuredClone([...sessions.values()].find((s) => s.id === id)),
    );
  expireSessionMock.mockReset().mockImplementation(async (id: string) => {
    const session = [...sessions.values()].find((s) => s.id === id)!;
    if (session.status !== "open") throw new Error("not open");
    session.status = "expired";
    session.url = null;
    return structuredClone(session);
  });
});

function firstSession() {
  return [...sessions.values()][0];
}
function firstPayload() {
  return [...requests.values()][0];
}

describe("checkout snapshot and session lifecycle", () => {
  it("uses the exact current server price, shipping and immutable personalization", async () => {
    items[0].flockName = "ALICE";
    items[0].flockNumber = "07";
    const result = await createCheckoutSession("fr", acceptance);
    expect(result.url).toContain("checkout.stripe.com");
    expect(firstPayload().line_items).toEqual([
      expect.objectContaining({
        quantity: 2,
        price_data: expect.objectContaining({
          unit_amount: 3900,
          currency: "eur",
          product_data: expect.objectContaining({
            metadata: {
              variantId: "v1",
              flockName: "ALICE",
              flockNumber: "07",
            },
          }),
        }),
      }),
    ]);
    expect(
      firstPayload().shipping_options?.[0].shipping_rate_data?.fixed_amount
        ?.amount,
    ).toBe(759);
    expect(
      firstPayload().shipping_address_collection?.allowed_countries,
    ).toEqual(["FR"]);
    expect(firstPayload().payment_method_types).toBeUndefined();
    items[0].flockName = "CHANGED";
    expect(records[0].cartSummary).toContain("ALICE — Numéro : 07");
    expect(
      firstPayload().line_items?.[0].price_data?.product_data?.metadata
        ?.flockName,
    ).toBe("ALICE");
  });
  it("keeps different flockings as separate Stripe line items", async () => {
    items = [
      { id: "a", variantId: "v1", quantity: 1, flockName: "ALICE" },
      { id: "b", variantId: "v1", quantity: 1, flockName: "BOB" },
    ];
    await createCheckoutSession("fr", acceptance);
    expect(firstPayload().line_items).toHaveLength(2);
  });
  it("uses the destination country in Stripe and refuses a country outside its zones", async () => {
    await createCheckoutSession("fr", acceptance, "FR");
    expect(firstPayload().metadata?.shippingCountry).toBe("FR");
    expect(firstPayload().metadata?.shippingZone).toBe("france");
    await expect(createCheckoutSession("fr", acceptance, "US")).rejects.toThrow(
      /destination/,
    );
  });
  it("reuses the same session across simultaneous double clicks", async () => {
    const [one, two] = await Promise.all([
      createCheckoutSession("fr", acceptance),
      createCheckoutSession("fr", acceptance),
    ]);
    expect(one.url).toBe(two.url);
    expect(records).toHaveLength(1);
    expect(sessions.size).toBe(1);
    expect(
      new Set(
        createSessionMock.mock.calls.map(
          ([, options]) => options.idempotencyKey,
        ),
      ).size,
    ).toBe(1);
  });
  it("reuses an open session on sequential retries", async () => {
    const one = await createCheckoutSession("fr", acceptance);
    expect(await createCheckoutSession("fr", acceptance)).toEqual(one);
    expect(createSessionMock).toHaveBeenCalledTimes(1);
  });
  it("recovers an uncertain Stripe response with the same idempotency key", async () => {
    const implementation = createSessionMock.getMockImplementation()!;
    createSessionMock.mockImplementationOnce(async (...args) => {
      await implementation(...args);
      throw new Error("network interrupted");
    });
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow(
      "network interrupted",
    );
    const result = await createCheckoutSession("fr", acceptance);
    expect(result.url).toBe(firstSession().url);
    expect(sessions.size).toBe(1);
    expect(records).toHaveLength(1);
  });
  it("expires an open session before creating one with changed personalization", async () => {
    await createCheckoutSession("fr", acceptance);
    const old = firstSession();
    items[0].flockName = "BOB";
    await createCheckoutSession("fr", acceptance);
    expect(old.status).toBe("expired");
    expect(sessions.size).toBe(2);
    expect(records.filter((r) => r.activeCartId)).toHaveLength(1);
    expect(records[0].cartSummary).not.toContain("BOB");
  });
  it("creates a fresh attempt after expiration even when the cart did not change", async () => {
    await createCheckoutSession("fr", acceptance);
    firstSession().status = "expired";
    await createCheckoutSession("fr", acceptance);
    expect(sessions.size).toBe(2);
    expect(records[0].checkoutKey).toBeNull();
  });
  it("does not charge again if the old session already completed", async () => {
    await createCheckoutSession("fr", acceptance);
    firstSession().status = "complete";
    firstSession().payment_status = "paid";
    items[0].quantity = 1;
    expect((await createCheckoutSession("fr", acceptance)).url).toContain(
      "/checkout/success?session_id=cs_1",
    );
    expect(sessions.size).toBe(1);
  });
  it("handles payment completion racing with expiration", async () => {
    await createCheckoutSession("fr", acceptance);
    items[0].quantity = 1;
    expireSessionMock.mockImplementationOnce(async () => {
      firstSession().status = "complete";
      firstSession().payment_status = "paid";
      throw new Error("already complete");
    });
    expect((await createCheckoutSession("fr", acceptance)).url).toContain(
      "session_id=cs_1",
    );
    expect(sessions.size).toBe(1);
  });
  it("does not create another attempt while a delayed payment remains pending", async () => {
    await createCheckoutSession("fr", acceptance);
    firstSession().status = "complete";
    orderStatus = "PENDING";
    await createCheckoutSession("fr", acceptance);
    expect(sessions.size).toBe(1);
  });
  it("allows retry after a definitively failed delayed payment", async () => {
    await createCheckoutSession("fr", acceptance);
    firstSession().status = "complete";
    orderStatus = "FAILED";
    await createCheckoutSession("fr", acceptance);
    expect(sessions.size).toBe(2);
  });
  it("captures only the authenticated account id and locale", async () => {
    customer = { user: { id: "user_real", email: "test@example.com" } };
    await createCheckoutSession("en", acceptance);
    expect(firstPayload().metadata?.userId).toBe("user_real");
    expect(firstPayload().customer_email).toBe("test@example.com");
    expect(firstPayload().success_url).toContain("/en/checkout/success");
  });
});

describe("checkout guards", () => {
  it("refuses another account's cart", async () => {
    cart!.userId = "someone_else";
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow(
      /panier actif/,
    );
    expect(createSessionMock).not.toHaveBeenCalled();
  });
  it("refuses missing cookie, empty and converted carts", async () => {
    cookieToken = null;
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow();
    cookieToken = "tok";
    cart!.status = "CONVERTED";
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow();
    cart!.status = "ACTIVE";
    items = [];
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow();
  });
  it("requires accepted current terms and sales readiness", async () => {
    await expect(
      createCheckoutSession("fr", { ...acceptance, acceptedTerms: false }),
    ).rejects.toThrow(/CGV/);
    await expect(
      createCheckoutSession("fr", { ...acceptance, termsVersion: "old" }),
    ).rejects.toThrow(/CGV/);
    ready = false;
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow(
      /ventes/,
    );
  });
  it("rejects archived products and incompatible currency", async () => {
    variants[0].status = "ARCHIVED";
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow(
      /disponible/,
    );
    variants[0].status = "ACTIVE";
    variants[0].currency = "usd";
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow(
      /euros/,
    );
  });
  it("checks aggregate stock across personalized items", async () => {
    variants[0].stock = 2;
    items.push({
      id: "item_2",
      variantId: "v1",
      quantity: 1,
      flockName: "BOB",
    });
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow(
      /Stock insuffisant/,
    );
    expect(createSessionMock).not.toHaveBeenCalled();
  });
  it("rejects a session that has no redirect URL", async () => {
    createSessionMock.mockResolvedValueOnce({
      id: "cs_bad",
      status: "open",
      url: null,
    });
    await expect(createCheckoutSession("fr", acceptance)).rejects.toThrow(
      /URL de redirection/,
    );
  });
});
