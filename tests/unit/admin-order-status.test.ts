import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tests du changement de statut de commande côté back-office
 * (`updateOrderStatus` + route `PATCH /api/admin/orders/[id]/status`) :
 * validation du numéro de suivi obligatoire pour SHIPPED, statuts non
 * assignables manuellement (PENDING/PAID/FAILED réservés au webhook Stripe).
 */

interface FakeOrder {
  id: string;
  orderNumber: string;
  status: string;
  trackingNumber: string | null;
  totalCents: number;
  currency: string;
  createdAt: Date;
  guestEmail: string | null;
  needsStockReview: boolean;
}

let orders: FakeOrder[];
let statusHistory: {
  orderId: string;
  status: string;
  trackingNumber: string | null;
  changedByAdminId: string;
}[];
const authMock = vi.fn();
const shippedEmailMock = vi.fn().mockResolvedValue(true);
vi.mock("@/server/services/order-emails", () => ({
  sendOrderShippedEmail: (...args: unknown[]) => shippedEmailMock(...args),
}));

vi.mock("@/auth", () => ({ auth: (...args: unknown[]) => authMock(...args) }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    order: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const order = orders.find((o) => o.id === where.id);
        if (!order) return null;
        return {
          ...order,
          user: null,
          items: [],
          address: null,
          statusHistory: [],
        };
      }),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; status: string; trackingNumber: string | null };
          data: { status: string; trackingNumber: string | null };
        }) => {
          const order = orders.find(
            (o) =>
              o.id === where.id &&
              o.status === where.status &&
              o.trackingNumber === where.trackingNumber,
          );
          if (!order) return { count: 0 };
          Object.assign(order, data);
          return { count: 1 };
        },
      ),
    },
    orderStatusHistory: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            orderId: string;
            status: string;
            trackingNumber: string | null;
            changedByAdminId: string;
          };
        }) => {
          statusHistory.push(data);
        },
      ),
    },
    $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => {
      const { prisma } = await import("@/lib/prisma");
      return callback(prisma);
    }),
  },
}));

const { updateOrderStatus } = await import("@/server/services/admin-orders");
const { NotFoundError, ValidationError } = await import("@/server/errors");
const { PATCH } = await import("@/app/api/admin/orders/[id]/status/route");

beforeEach(() => {
  orders = [
    {
      id: "order_1",
      orderNumber: "WK-2026-000001",
      status: "PAID",
      trackingNumber: null,
      totalCents: 3900,
      currency: "eur",
      createdAt: new Date(),
      guestEmail: "client@test.com",
      needsStockReview: false,
    },
  ];
  statusHistory = [];
  authMock.mockReset();
  shippedEmailMock.mockClear();
});

describe("updateOrderStatus — service", () => {
  it("passe une commande à SHIPPED avec un numéro de suivi fourni", async () => {
    const order = await updateOrderStatus({
      orderId: "order_1",
      status: "SHIPPED",
      trackingNumber: "TRACK123",
      adminUserId: "admin_1",
    });

    expect(order.status).toBe("SHIPPED");
    expect(order.trackingNumber).toBe("TRACK123");
    expect(statusHistory).toHaveLength(1);
  });

  it("rejette le passage à SHIPPED sans numéro de suivi (ValidationError → 400)", async () => {
    await expect(
      updateOrderStatus({
        orderId: "order_1",
        status: "SHIPPED",
        adminUserId: "admin_1",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejette le passage à SHIPPED avec un numéro de suivi vide/espaces", async () => {
    await expect(
      updateOrderStatus({
        orderId: "order_1",
        status: "SHIPPED",
        trackingNumber: "   ",
        adminUserId: "admin_1",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("permet l’archivage CANCELLED d’un paiement échoué sans numéro de suivi", async () => {
    orders[0].status = "FAILED";
    const cancelled = await updateOrderStatus({
      orderId: "order_1",
      status: "CANCELLED",
      adminUserId: "admin_1",
    });
    expect(cancelled.status).toBe("CANCELLED");
  });

  it("rejette les statuts réservés au webhook Stripe (PENDING/PAID/FAILED) — jamais assignables manuellement", async () => {
    for (const status of ["PENDING", "PAID", "FAILED"]) {
      await expect(
        updateOrderStatus({
          orderId: "order_1",
          status: status as Parameters<typeof updateOrderStatus>[0]["status"],
          adminUserId: "admin_1",
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    }
  });

  it("rejette le changement de statut d'une commande introuvable (404)", async () => {
    await expect(
      updateOrderStatus({
        orderId: "inexistante",
        status: "CANCELLED",
        adminUserId: "admin_1",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("conserve l'ancien numéro de suivi si aucun nouveau n'est fourni (ex. passage à DELIVERED après SHIPPED)", async () => {
    await updateOrderStatus({
      orderId: "order_1",
      status: "SHIPPED",
      trackingNumber: "TRACK123",
      adminUserId: "admin_1",
    });
    const delivered = await updateOrderStatus({
      orderId: "order_1",
      status: "DELIVERED",
      adminUserId: "admin_1",
    });
    expect(delivered.trackingNumber).toBe("TRACK123");
  });
});

describe("PATCH /api/admin/orders/[id]/status — route", () => {
  function makeRequest(body: unknown): Request {
    return new Request("http://localhost/api/admin/orders/order_1/status", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  it("renvoie 403 pour un rôle CUSTOMER (jamais de fuite de données)", async () => {
    authMock.mockResolvedValue({
      user: { id: "u1", email: "c@wooka.com", role: "CUSTOMER" },
    });

    const response = await PATCH(
      makeRequest({ status: "SHIPPED", trackingNumber: "T1" }),
      {
        params: Promise.resolve({ id: "order_1" }),
      },
    );

    expect(response.status).toBe(403);
  });

  it("renvoie 401 si non connecté", async () => {
    authMock.mockResolvedValue(null);
    const response = await PATCH(
      makeRequest({ status: "SHIPPED", trackingNumber: "T1" }),
      {
        params: Promise.resolve({ id: "order_1" }),
      },
    );
    expect(response.status).toBe(401);
  });

  it("renvoie 400 si status=SHIPPED sans trackingNumber (validation zod au niveau route)", async () => {
    authMock.mockResolvedValue({
      user: { id: "admin_1", email: "a@wooka.com", role: "ADMIN" },
    });
    const response = await PATCH(makeRequest({ status: "SHIPPED" }), {
      params: Promise.resolve({ id: "order_1" }),
    });
    // Rejeté soit par le service (ValidationError -> 400), soit par le schéma zod -> 400 dans tous les cas.
    expect(response.status).toBe(400);
  });

  it("renvoie 400 pour un statut hors de l'enum autorisé (ex. PAID)", async () => {
    authMock.mockResolvedValue({
      user: { id: "admin_1", email: "a@wooka.com", role: "ADMIN" },
    });
    const response = await PATCH(makeRequest({ status: "PAID" }), {
      params: Promise.resolve({ id: "order_1" }),
    });
    expect(response.status).toBe(400);
  });

  it("renvoie 200 pour un ADMIN avec un body valide", async () => {
    authMock.mockResolvedValue({
      user: { id: "admin_1", email: "a@wooka.com", role: "ADMIN" },
    });
    const response = await PATCH(
      makeRequest({ status: "SHIPPED", trackingNumber: "TRACK1" }),
      {
        params: Promise.resolve({ id: "order_1" }),
      },
    );
    expect(response.status).toBe(200);
  });
});

describe("transitions logistiques sûres", () => {
  it.each(["PENDING", "FAILED", "CANCELLED", "REFUNDED", "DELIVERED"])(
    "n'expédie pas une commande %s",
    async (status) => {
      orders[0].status = status;
      await expect(
        updateOrderStatus({
          orderId: "order_1",
          status: "SHIPPED",
          trackingNumber: "T",
          adminUserId: "a",
        }),
      ).rejects.toThrow(ValidationError);
      expect(statusHistory).toHaveLength(0);
      expect(shippedEmailMock).not.toHaveBeenCalled();
    },
  );
  it("n'expédie pas une commande en anomalie de stock", async () => {
    orders[0].needsStockReview = true;
    await expect(
      updateOrderStatus({
        orderId: "order_1",
        status: "SHIPPED",
        trackingNumber: "T",
        adminUserId: "a",
      }),
    ).rejects.toThrow(/stock/);
  });
  it("ne marque pas remboursé un paiement Stripe sans remboursement", async () => {
    await expect(
      updateOrderStatus({
        orderId: "order_1",
        status: "REFUNDED",
        adminUserId: "a",
      }),
    ).rejects.toThrow(/Stripe/);
    expect(orders[0].status).toBe("PAID");
  });
  it.each(["PAID", "PENDING", "SHIPPED"])(
    "n'annule pas silencieusement une commande %s",
    async (status) => {
      orders[0].status = status;
      await expect(
        updateOrderStatus({
          orderId: "order_1",
          status: "CANCELLED",
          adminUserId: "a",
        }),
      ).rejects.toThrow(/Stripe/);
    },
  );
  it("ne livre pas une commande non expédiée", async () => {
    await expect(
      updateOrderStatus({
        orderId: "order_1",
        status: "DELIVERED",
        adminUserId: "a",
      }),
    ).rejects.toThrow(/Transition/);
  });
  it("ne renvoie pas d'email ni de ligne historique sur répétition identique", async () => {
    const input = {
      orderId: "order_1",
      status: "SHIPPED" as const,
      trackingNumber: "T",
      adminUserId: "a",
    };
    await updateOrderStatus(input);
    await updateOrderStatus(input);
    expect(statusHistory).toHaveLength(1);
    expect(shippedEmailMock).toHaveBeenCalledTimes(1);
  });
});
