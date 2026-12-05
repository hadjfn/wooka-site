import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();

vi.mock("@/auth", () => ({
  auth: (...args: unknown[]) => authMock(...args),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    product: { findMany: vi.fn(), count: vi.fn() },
    order: { findMany: vi.fn(), count: vi.fn() },
  },
}));

const { GET: getAdminProducts } = await import("@/app/api/admin/products/route");
const { GET: getAdminOrders } = await import("@/app/api/admin/orders/route");

describe("Protection des routes admin — un CUSTOMER ne doit jamais accéder au back-office", () => {
  beforeEach(() => authMock.mockReset());

  it("GET /api/admin/products renvoie 403 pour un rôle CUSTOMER (jamais de fuite de données)", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", email: "customer@wooka.com", role: "CUSTOMER" } });

    const response = await getAdminProducts(new Request("http://localhost/api/admin/products"));

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body).not.toHaveProperty("items");
  });

  it("GET /api/admin/orders renvoie 403 pour un rôle CUSTOMER", async () => {
    authMock.mockResolvedValue({ user: { id: "u1", email: "customer@wooka.com", role: "CUSTOMER" } });

    const response = await getAdminOrders(new Request("http://localhost/api/admin/orders"));

    expect(response.status).toBe(403);
  });

  it("GET /api/admin/products renvoie 401 si non connecté", async () => {
    authMock.mockResolvedValue(null);

    const response = await getAdminProducts(new Request("http://localhost/api/admin/products"));

    expect(response.status).toBe(401);
  });
});
