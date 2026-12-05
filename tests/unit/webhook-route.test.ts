import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const constructEventMock = vi.fn();
const handleStripeWebhookEventMock = vi.fn();

vi.mock("@/lib/stripe", () => ({
  stripe: {
    webhooks: {
      constructEvent: (...args: unknown[]) => constructEventMock(...args),
    },
  },
}));

vi.mock("@/server/services/order-fulfillment", () => ({
  handleStripeWebhookEvent: (...args: unknown[]) =>
    handleStripeWebhookEventMock(...args),
}));

const { POST } = await import("@/app/api/webhooks/stripe/route");

function makeRequest(body: string, signature: string | null): Request {
  const headers = new Headers();
  if (signature !== null) headers.set("stripe-signature", signature);
  return new Request("http://localhost/api/webhooks/stripe", {
    method: "POST",
    headers,
    body,
  });
}

describe("POST /api/webhooks/stripe", () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
    constructEventMock.mockReset();
    handleStripeWebhookEventMock.mockReset();
  });

  it("rejette une signature invalide (400) sans appeler le handler de fulfillment", async () => {
    constructEventMock.mockImplementation(() => {
      throw new Error(
        "No signatures found matching the expected signature for payload",
      );
    });

    const response = await POST(makeRequest("{}", "invalid_signature"));

    expect(response.status).toBe(400);
    expect(handleStripeWebhookEventMock).not.toHaveBeenCalled();
  });

  it("rejette une requête sans header stripe-signature (400)", async () => {
    const response = await POST(makeRequest("{}", null));
    expect(response.status).toBe(400);
    expect(constructEventMock).not.toHaveBeenCalled();
  });

  it("traite un event valide et répond 200", async () => {
    const fakeEvent = {
      id: "evt_ok",
      type: "checkout.session.completed",
      data: { object: {} },
    };
    constructEventMock.mockReturnValue(fakeEvent);
    handleStripeWebhookEventMock.mockResolvedValue(undefined);

    const response = await POST(makeRequest("{}", "valid_signature"));

    expect(response.status).toBe(200);
    expect(handleStripeWebhookEventMock).toHaveBeenCalledWith(fakeEvent);
  });

  it("renvoie 500 si le fulfillment échoue (Stripe re-livrera l'event)", async () => {
    const fakeEvent = {
      id: "evt_fail",
      type: "checkout.session.completed",
      data: { object: {} },
    };
    constructEventMock.mockReturnValue(fakeEvent);
    handleStripeWebhookEventMock.mockRejectedValue(new Error("DB down"));

    const response = await POST(makeRequest("{}", "valid_signature"));

    expect(response.status).toBe(500);
  });

  it("renvoie 500 si STRIPE_WEBHOOK_SECRET n'est pas configuré", async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const response = await POST(makeRequest("{}", "valid_signature"));
    expect(response.status).toBe(500);
  });

  it("refuse un événement de test signé sur le déploiement de production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    constructEventMock.mockReturnValue({
      id: "evt_test",
      type: "checkout.session.completed",
      livemode: false,
      data: { object: {} },
    });
    expect((await POST(makeRequest("{}", "valid_signature"))).status).toBe(400);
    expect(handleStripeWebhookEventMock).not.toHaveBeenCalled();
  });

  it("accepte un événement live signé en production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("WOOKA_DEV_MODE", "false");
    constructEventMock.mockReturnValue({
      id: "evt_live",
      type: "checkout.session.completed",
      livemode: true,
      data: { object: {} },
    });
    handleStripeWebhookEventMock.mockResolvedValue(undefined);
    expect((await POST(makeRequest("{}", "valid_signature"))).status).toBe(200);
  });
});
