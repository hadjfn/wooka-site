import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();

/**
 * Fake Prisma minimal mais fidèle : `order.findFirst` applique réellement le
 * filtre `where.userId` (comme le ferait Postgres), pour vérifier que le
 * service ne peut PAS renvoyer la commande d'un autre utilisateur même si
 * l'`id` de commande est deviné/connu.
 */
const ORDERS = [
  {
    id: "order_1",
    orderNumber: "WK-2026-000001",
    userId: "user_A",
    status: "PAID",
    totalCents: 3900,
    currency: "eur",
    trackingNumber: null,
    createdAt: new Date("2026-01-01"),
    items: [
      {
        id: "item_1",
        variantId: "variant_1",
        quantity: 1,
        unitPriceCents: 3900,
        currency: "eur",
        variant: { size: "M", color: "Noir", product: { slug: "maillot-home-2026", nameFr: "Maillot" } },
      },
    ],
    address: null,
  },
  {
    id: "order_2",
    orderNumber: "WK-2026-000002",
    userId: "user_B",
    status: "PAID",
    totalCents: 4500,
    currency: "eur",
    trackingNumber: null,
    createdAt: new Date("2026-01-02"),
    items: [
      {
        id: "item_2",
        variantId: "variant_2",
        quantity: 1,
        unitPriceCents: 4500,
        currency: "eur",
        variant: { size: "L", color: "Blanc", product: { slug: "hoodie", nameFr: "Hoodie" } },
      },
    ],
    address: null,
  },
];

vi.mock("@/auth", () => ({
  auth: (...args: unknown[]) => authMock(...args),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    order: {
      findFirst: vi.fn(async ({ where }: { where: { id: string; userId: string } }) => {
        return ORDERS.find((o) => o.id === where.id && o.userId === where.userId) ?? null;
      }),
      findMany: vi.fn(async ({ where }: { where: { userId: string } }) => {
        return ORDERS.filter((o) => o.userId === where.userId);
      }),
    },
  },
}));

const { GET: getOrderDetail } = await import("@/app/api/orders/[id]/route");
const { GET: getOrderList } = await import("@/app/api/orders/route");

describe("Protection IDOR — historique de commandes client", () => {
  beforeEach(() => authMock.mockReset());

  it("un client connecté (user_A) peut lire SA PROPRE commande", async () => {
    authMock.mockResolvedValue({ user: { id: "user_A", email: "a@wooka.com", role: "CUSTOMER" } });

    const response = await getOrderDetail(new Request("http://localhost/api/orders/order_1"), {
      params: Promise.resolve({ id: "order_1" }),
    });

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.orderNumber).toBe("WK-2026-000001");
  });

  it("un client connecté (user_A) NE PEUT PAS lire la commande de user_B en devinant son id (404, jamais 403)", async () => {
    authMock.mockResolvedValue({ user: { id: "user_A", email: "a@wooka.com", role: "CUSTOMER" } });

    const response = await getOrderDetail(new Request("http://localhost/api/orders/order_2"), {
      params: Promise.resolve({ id: "order_2" }),
    });

    // 404 et non 403 : on ne confirme jamais l'existence de la commande d'un tiers.
    expect(response.status).toBe(404);
  });

  it("la liste des commandes ne renvoie QUE les commandes de l'utilisateur connecté", async () => {
    authMock.mockResolvedValue({ user: { id: "user_B", email: "b@wooka.com", role: "CUSTOMER" } });

    const response = await getOrderList();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0].orderNumber).toBe("WK-2026-000002");
  });

  it("renvoie 401 si non connecté", async () => {
    authMock.mockResolvedValue(null);

    const response = await getOrderDetail(new Request("http://localhost/api/orders/order_1"), {
      params: Promise.resolve({ id: "order_1" }),
    });

    expect(response.status).toBe(401);
  });
});
