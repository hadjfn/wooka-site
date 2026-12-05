import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Couverture EXHAUSTIVE de la protection 403/401 sur TOUTES les routes
 * `/api/admin/**`, y compris les endpoints ajoutés après la première passe
 * (`admin-routes-403.test.ts` ne couvrait que GET products/orders).
 *
 * Toutes les dépendances Prisma/stripe-sync sont mockées à vide : si le
 * handler appelle quoi que ce soit dessus AVANT `requireAdmin()`, le test
 * échouera avec une exception (preuve que le contrôle d'accès n'est pas la
 * toute première opération du handler).
 */

const authMock = vi.fn();

vi.mock("@/auth", () => ({ auth: (...args: unknown[]) => authMock(...args) }));

vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy(
    {},
    {
      get() {
        throw new Error("prisma ne doit jamais être touché avant requireAdmin().");
      },
    },
  ),
}));

vi.mock("@/server/services/stripe-sync", () => ({
  syncVariantToStripe: vi.fn(async () => {
    throw new Error("ne doit pas être appelé");
  }),
}));

const { GET: getAdminProducts, POST: postAdminProducts } = await import("@/app/api/admin/products/route");
const {
  GET: getAdminProductDetail,
  PATCH: patchAdminProduct,
  DELETE: deleteAdminProduct,
} = await import("@/app/api/admin/products/[id]/route");
const { POST: postAdminVariant } = await import("@/app/api/admin/products/[id]/variants/route");
const { PATCH: patchAdminVariant } = await import("@/app/api/admin/variants/[id]/route");
const { PATCH: patchAdminVariantStock } = await import("@/app/api/admin/variants/[id]/stock/route");
const { GET: getAdminCollections, POST: postAdminCollections } = await import("@/app/api/admin/collections/route");
const {
  PATCH: patchAdminCollection,
  DELETE: deleteAdminCollection,
} = await import("@/app/api/admin/collections/[id]/route");
const { GET: getAdminOrders } = await import("@/app/api/admin/orders/route");
const { GET: getAdminOrderDetail } = await import("@/app/api/admin/orders/[id]/route");
const { PATCH: patchAdminOrderStatus } = await import("@/app/api/admin/orders/[id]/status/route");

function jsonRequest(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

const idParams = { params: Promise.resolve({ id: "some_id" }) };

const CASES: Array<{ name: string; call: () => Promise<Response> }> = [
  { name: "GET /api/admin/products", call: () => getAdminProducts(jsonRequest("http://localhost/api/admin/products", "GET")) },
  {
    name: "POST /api/admin/products",
    call: () => postAdminProducts(jsonRequest("http://localhost/api/admin/products", "POST", { slug: "x", nameFr: "x", nameEn: "x" })),
  },
  { name: "GET /api/admin/products/[id]", call: () => getAdminProductDetail(jsonRequest("http://localhost/x", "GET"), idParams) },
  {
    name: "PATCH /api/admin/products/[id]",
    call: () => patchAdminProduct(jsonRequest("http://localhost/x", "PATCH", { nameFr: "x" }), idParams),
  },
  { name: "DELETE /api/admin/products/[id]", call: () => deleteAdminProduct(jsonRequest("http://localhost/x", "DELETE"), idParams) },
  {
    name: "POST /api/admin/products/[id]/variants",
    call: () =>
      postAdminVariant(
        jsonRequest("http://localhost/x", "POST", { size: "M", color: "Noir", sku: "SKU-1", priceCents: 100 }),
        idParams,
      ),
  },
  {
    name: "PATCH /api/admin/variants/[id]",
    call: () => patchAdminVariant(jsonRequest("http://localhost/x", "PATCH", { priceCents: 100 }), idParams),
  },
  {
    name: "PATCH /api/admin/variants/[id]/stock",
    call: () => patchAdminVariantStock(jsonRequest("http://localhost/x", "PATCH", { stock: 10 }), idParams),
  },
  { name: "GET /api/admin/collections", call: () => getAdminCollections() },
  {
    name: "POST /api/admin/collections",
    call: () =>
      postAdminCollections(
        jsonRequest("http://localhost/x", "POST", { slug: "x", nameFr: "x", nameEn: "x" }),
      ),
  },
  {
    name: "PATCH /api/admin/collections/[id]",
    call: () => patchAdminCollection(jsonRequest("http://localhost/x", "PATCH", { nameFr: "x" }), idParams),
  },
  { name: "DELETE /api/admin/collections/[id]", call: () => deleteAdminCollection(jsonRequest("http://localhost/x", "DELETE"), idParams) },
  { name: "GET /api/admin/orders", call: () => getAdminOrders(jsonRequest("http://localhost/api/admin/orders", "GET")) },
  { name: "GET /api/admin/orders/[id]", call: () => getAdminOrderDetail(jsonRequest("http://localhost/x", "GET"), idParams) },
  {
    name: "PATCH /api/admin/orders/[id]/status",
    call: () =>
      patchAdminOrderStatus(
        jsonRequest("http://localhost/x", "PATCH", { status: "CANCELLED" }),
        idParams,
      ),
  },
];

describe("Protection exhaustive 403/401 — toutes les routes /api/admin/**", () => {
  beforeEach(() => authMock.mockReset());

  it.each(CASES)("$name renvoie 403 pour un rôle CUSTOMER", async ({ call }) => {
    authMock.mockResolvedValue({ user: { id: "u1", email: "customer@wooka.com", role: "CUSTOMER" } });
    const response = await call();
    expect(response.status).toBe(403);
  });

  it.each(CASES)("$name renvoie 401 si non connecté", async ({ call }) => {
    authMock.mockResolvedValue(null);
    const response = await call();
    expect(response.status).toBe(401);
  });
});
