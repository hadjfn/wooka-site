import { beforeEach, describe, expect, it, vi } from "vitest";

type Item = {
  id: string;
  variantId: string;
  quantity: number;
  stockReservedQuantity: number;
};
let order: {
  id: string;
  status: string;
  needsStockReview: boolean;
  trackingNumber: string | null;
  items: Item[];
} | null;
let stocks: Record<string, number>;
let history: unknown[];
const authMock = vi.fn();
vi.mock("@/auth", () => ({ auth: (...args: unknown[]) => authMock(...args) }));
vi.mock("@/server/services/admin-orders", () => ({
  getOrderAdmin: async () => order,
}));
vi.mock("@/lib/prisma", () => {
  const tx = {
    $queryRaw: vi.fn(async () => []),
    order: {
      findUnique: vi.fn(async () => order),
      update: vi.fn(
        async ({ data }: { data: { needsStockReview: boolean } }) => {
          Object.assign(order!, data);
          return order;
        },
      ),
    },
    orderItem: {
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { stockReservedQuantity: number };
        }) => {
          Object.assign(
            order!.items.find((i) => i.id === where.id)!,
            data,
          );
        },
      ),
    },
    productVariant: {
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; stock: { gte: number } };
          data: { stock: { decrement: number } };
        }) => {
          if ((stocks[where.id] ?? 0) < where.stock.gte) return { count: 0 };
          stocks[where.id] -= data.stock.decrement;
          return { count: 1 };
        },
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => ({
        stock: stocks[where.id] ?? 0,
      })),
    },
    orderStatusHistory: {
      create: vi.fn(async ({ data }: { data: unknown }) => {
        history.push(data);
      }),
    },
  };
  return {
    prisma: {
      ...tx,
      $transaction: async (callback: (client: typeof tx) => unknown) => {
        const snapshot = structuredClone({ order, stocks, history });
        try {
          return await callback(tx);
        } catch (error) {
          ({ order, stocks, history } = snapshot);
          throw error;
        }
      },
    },
  };
});
const { reserveMissingOrderStock } =
  await import("@/server/services/admin-order-stock");
const { POST } = await import("@/app/api/admin/orders/[id]/stock/route");

beforeEach(() => {
  order = {
    id: "o",
    status: "PAID",
    needsStockReview: true,
    trackingNumber: null,
    items: [
      { id: "a", variantId: "v1", quantity: 2, stockReservedQuantity: 1 },
      { id: "b", variantId: "v1", quantity: 1, stockReservedQuantity: 0 },
      { id: "c", variantId: "v2", quantity: 1, stockReservedQuantity: 1 },
    ],
  };
  stocks = { v1: 4, v2: 10 };
  history = [];
  authMock.mockReset();
});
describe("résolution stock", () => {
  it("réserve uniquement le reliquat cumulé des flocages d'une même variante", async () => {
    await reserveMissingOrderStock("o", "admin");
    expect(stocks).toEqual({ v1: 2, v2: 10 });
    expect(order!.items.map((i) => i.stockReservedQuantity)).toEqual([2, 1, 1]);
    expect(order!.needsStockReview).toBe(false);
    expect(history).toHaveLength(1);
    await reserveMissingOrderStock("o", "admin");
    expect(stocks.v1).toBe(2);
    expect(history).toHaveLength(1);
  });
  it("annule toute la transaction si une deuxième variante manque encore", async () => {
    order!.items[2].stockReservedQuantity = 0;
    stocks.v2 = 0;
    await expect(reserveMissingOrderStock("o", "admin")).rejects.toThrow(
      /insuffisant/,
    );
    expect(stocks.v1).toBe(4);
    expect(order!.needsStockReview).toBe(true);
    expect(order!.items[0].stockReservedQuantity).toBe(1);
    expect(history).toHaveLength(0);
  });
  it.each(["PENDING", "FAILED", "SHIPPED", "REFUNDED"])(
    "rejette une commande %s",
    async (status) => {
      order!.status = status;
      await expect(reserveMissingOrderStock("o", "admin")).rejects.toThrow(
        /payées/,
      );
      expect(stocks.v1).toBe(4);
    },
  );
  it("rejette une commande inexistante", async () => {
    order = null;
    await expect(reserveMissingOrderStock("missing", "admin")).rejects.toThrow(
      /introuvable/,
    );
  });
  it.each([null, { user: { id: "customer", role: "CUSTOMER" } }])(
    "protège la route administrative",
    async (session) => {
      authMock.mockResolvedValue(session);
      const response = await POST(
        new Request("http://localhost/api/admin/orders/o/stock", {
          method: "POST",
        }),
        { params: Promise.resolve({ id: "o" }) },
      );
      expect(response.status).toBe(session ? 403 : 401);
      expect(stocks.v1).toBe(4);
    },
  );
});
