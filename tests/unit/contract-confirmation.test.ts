import { beforeEach, expect, it, vi } from "vitest";
import type Stripe from "stripe";
const mocks = vi.hoisted(() => ({
  agreement: vi.fn(),
  order: vi.fn(),
  update: vi.fn(),
  send: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    checkoutAgreement: {
      findUniqueOrThrow: mocks.agreement,
      update: mocks.update,
    },
    order: { findUniqueOrThrow: mocks.order },
  },
}));
vi.mock("@/server/services/mailer", () => ({ sendEmail: mocks.send }));
const { sendContractConfirmation } =
  await import("@/server/services/contract-confirmation");
const session = {
  id: "cs_1",
  metadata: { agreementId: "a_1" },
} as unknown as Stripe.Checkout.Session;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.agreement.mockResolvedValue({
    id: "a_1",
    stripeSessionId: "cs_1",
    acceptedAt: new Date("2026-09-17"),
    version: "v1",
    cartSummary: "2 maillots à 50 EUR",
    termsText: "CGV immuables avec formulaire de rétractation",
    confirmationSentAt: null,
  });
  mocks.order.mockResolvedValue({
    orderNumber: "WK-1",
    createdAt: new Date("2026-09-17"),
    totalCents: 10500,
    currency: "eur",
    guestEmail: "test@example.com",
    address: null,
    items: [],
  });
  mocks.send.mockResolvedValue(true);
});
it("sends immutable terms plus full paid total and form", async () => {
  await sendContractConfirmation(session);
  const email = mocks.send.mock.calls[0][0];
  expect(email.text).toContain("105.00 EUR");
  expect(email.text).toContain("CGV immuables avec formulaire de rétractation");
  expect(email.idempotencyKey).toBe("contract-a_1");
  expect(mocks.update).toHaveBeenCalledOnce();
});
it("keeps confirmation pending and throws for a webhook retry when email fails", async () => {
  mocks.send.mockResolvedValue(false);
  await expect(sendContractConfirmation(session)).rejects.toThrow(/pending/);
  expect(mocks.update).not.toHaveBeenCalled();
});
it("does not resend an acknowledged contract", async () => {
  mocks.agreement.mockResolvedValue({ confirmationSentAt: new Date() });
  await sendContractConfirmation(session);
  expect(mocks.send).not.toHaveBeenCalled();
});
it("rejects a session linked to a different agreement", async () => {
  await expect(
    sendContractConfirmation({ ...session, id: "cs_other" }),
  ).rejects.toThrow(/mismatch/);
  expect(mocks.send).not.toHaveBeenCalled();
});
