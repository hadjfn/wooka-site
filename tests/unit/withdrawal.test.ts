import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withdrawalReceipt, withdrawalSchema } from "@/lib/legal/request";
const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  count: vi.fn(),
  upsert: vi.fn(),
  acknowledge: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { customerRequest: mocks } }));
vi.mock("@/server/services/legal-requests", () => ({
  acknowledgeRequest: mocks.acknowledge,
}));
const { POST } = await import("@/app/api/retractation/route");
const data = {
  requestKey: "34a5baf6-c852-4abc-b3a4-a08a61c6bca6",
  name: "Test Client",
  email: "test@example.com",
  reference: "Maillot commandé le 1 septembre",
  message: "",
  confirmed: true,
};
function req(body: unknown, origin = "http://localhost") {
  return new Request("http://localhost/api/retractation", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.findUnique.mockResolvedValue(null);
  mocks.count.mockResolvedValue(0);
  mocks.upsert.mockImplementation(async ({ create }) => create);
  mocks.acknowledge.mockResolvedValue(false);
});
afterEach(() => vi.unstubAllEnvs());
describe("withdrawal declaration", () => {
  it("does not require order number, account, address or reason", () => {
    expect(withdrawalSchema.safeParse(data).success).toBe(true);
  });
  it("uses the configured legal contact in the durable receipt", () => {
    vi.stubEnv("LEGAL_CONTACT_EMAIL", "legal@example.test");
    expect(withdrawalReceipt(data, "request-1", new Date(0))).toContain(
      "legal@example.test",
    );
  });
  it("requires explicit confirmation", async () => {
    const response = await POST(req({ ...data, confirmed: false }));
    expect(response.status).toBe(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("rejects cross-origin submission", async () => {
    expect((await POST(req(data, "https://evil.example"))).status).toBe(403);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("persists declaration before attempting mail and returns durable receipt on mail failure", async () => {
    const response = await POST(req(data));
    const result = await response.json();
    expect(response.status).toBe(201);
    expect(result.emailSent).toBe(false);
    expect(result.receipt).toContain(data.reference);
    expect(result.receipt).toContain(data.name);
    expect(result.receipt).toContain(result.receivedAt);
    expect(mocks.upsert.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.acknowledge.mock.invocationCallOrder[0],
    );
  });
  it("retry does not create a second declaration or alter its timestamp", async () => {
    const first = await (await POST(req(data))).json();
    const row = mocks.upsert.mock.calls[0][0].create;
    mocks.findUnique.mockResolvedValue(row);
    const second = await (await POST(req(data))).json();
    expect(second.id).toBe(first.id);
    expect(second.receivedAt).toBe(first.receivedAt);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });
  it("does not expose someone else's receipt when key/content mismatch", async () => {
    mocks.findUnique.mockResolvedValue({
      ...data,
      email: "someone@example.com",
      receiptText: "PRIVATE",
    });
    const response = await POST(req(data));
    expect(response.status).toBe(409);
    expect(await response.text()).not.toContain("PRIVATE");
  });
  it("does not report success when persistence fails", async () => {
    mocks.upsert.mockRejectedValue(new Error("database unavailable"));
    const response = await POST(req(data));
    expect(response.status).toBe(503);
    expect(mocks.acknowledge).not.toHaveBeenCalled();
  });
});
