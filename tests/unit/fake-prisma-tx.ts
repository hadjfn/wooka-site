import { Prisma } from "@prisma/client";

/**
 * Fake in-memory du client de transaction Prisma, implémentant uniquement
 * le sous-ensemble de méthodes utilisé par
 * `src/server/services/order-fulfillment.ts`.
 *
 * Objectif : tester la logique métier du webhook (idempotence, transitions
 * de statut, décrément de stock) sans base de données réelle ni appel
 * réseau, tout en respectant fidèlement la sémantique Prisma (erreurs de
 * contrainte unique, `updateMany` conditionnel, etc.).
 */

interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string | null;
  guestEmail: string | null;
  cartId: string | null;
  status:
    | "PENDING"
    | "PAID"
    | "FAILED"
    | "CANCELLED"
    | "SHIPPED"
    | "DELIVERED"
    | "REFUNDED";
  fulfilledAt: Date | null;
  totalCents: number;
  currency: string;
  stripeCheckoutSessionId: string;
  stripePaymentIntentId: string | null;
  trackingNumber: string | null;
  needsStockReview: boolean;
}

interface VariantRecord {
  id: string;
  stock: number;
}

export interface FakePrismaState {
  webhookEventIds: Set<string>;
  orders: Map<string, OrderRecord>;
  orderItemsByOrderId: Map<
    string,
    Array<{
      id: string;
      orderId: string;
      variantId: string;
      quantity: number;
      stockReservedQuantity: number;
      [key: string]: unknown;
    }>
  >;
  users: Set<string>;
  missingCarts: Set<string>;
  addressesByOrderId: Map<string, unknown>;
  variants: Map<string, VariantRecord>;
  cartsConverted: Set<string>;
  orderNumberSeq: number;
}

export function createFakePrismaState(
  initialVariants: VariantRecord[] = [],
): FakePrismaState {
  return {
    users: new Set(),
    missingCarts: new Set(),
    webhookEventIds: new Set(),
    orders: new Map(),
    orderItemsByOrderId: new Map(),
    addressesByOrderId: new Map(),
    variants: new Map(initialVariants.map((v) => [v.id, { ...v }])),
    cartsConverted: new Set(),
    orderNumberSeq: 1,
  };
}

function findOrderBySession(
  state: FakePrismaState,
  sessionId: string,
): OrderRecord | undefined {
  return [...state.orders.values()].find(
    (o) => o.stripeCheckoutSessionId === sessionId,
  );
}

export function createFakeTx(state: FakePrismaState) {
  return {
    $queryRaw: async () => [],
    user: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        state.users.has(where.id) ? { id: where.id } : null,
    },
    stripeWebhookEvent: {
      createMany: async ({
        data,
      }: {
        data: { id: string; type: string }[];
      }) => {
        let count = 0;
        for (const item of data)
          if (!state.webhookEventIds.has(item.id)) {
            state.webhookEventIds.add(item.id);
            count++;
          }
        return { count };
      },
      create: async ({ data }: { data: { id: string; type: string } }) => {
        if (state.webhookEventIds.has(data.id)) {
          throw new Prisma.PrismaClientKnownRequestError(
            "Unique constraint failed",
            {
              code: "P2002",
              clientVersion: "test",
            },
          );
        }
        state.webhookEventIds.add(data.id);
        return data;
      },
    },
    order: {
      findUnique: async ({
        where,
      }: {
        where: { stripeCheckoutSessionId: string };
      }) => {
        return findOrderBySession(state, where.stripeCheckoutSessionId) ?? null;
      },
      create: async ({ data }: { data: Partial<OrderRecord> }) => {
        const id =
          data.stripeCheckoutSessionId ?? `order_${state.orderNumberSeq}`;
        const record: OrderRecord = {
          id,
          orderNumber: data.orderNumber ?? `WK-TEST-${state.orderNumberSeq}`,
          userId: data.userId ?? null,
          guestEmail: data.guestEmail ?? null,
          cartId: data.cartId ?? null,
          status: (data.status as OrderRecord["status"]) ?? "PENDING",
          totalCents: data.totalCents ?? 0,
          currency: data.currency ?? "eur",
          stripeCheckoutSessionId: data.stripeCheckoutSessionId!,
          stripePaymentIntentId: data.stripePaymentIntentId ?? null,
          fulfilledAt: data.fulfilledAt ?? null,
          trackingNumber: data.trackingNumber ?? null,
          needsStockReview: data.needsStockReview ?? false,
        };
        state.orderNumberSeq += 1;
        state.orders.set(record.id, record);
        return record;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<OrderRecord>;
      }) => {
        const record = state.orders.get(where.id);
        if (!record) throw new Error("Order not found in fake tx");
        Object.assign(record, data);
        return record;
      },
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { stripeCheckoutSessionId: string };
        update: Partial<OrderRecord>;
        create: Partial<OrderRecord>;
      }) => {
        const existing = findOrderBySession(
          state,
          where.stripeCheckoutSessionId,
        );
        if (existing) {
          Object.assign(existing, update);
          return existing;
        }
        const id = where.stripeCheckoutSessionId;
        const record: OrderRecord = {
          id,
          orderNumber: create.orderNumber ?? `WK-TEST-${state.orderNumberSeq}`,
          userId: create.userId ?? null,
          guestEmail: create.guestEmail ?? null,
          cartId: create.cartId ?? null,
          status: (create.status as OrderRecord["status"]) ?? "PENDING",
          totalCents: create.totalCents ?? 0,
          currency: create.currency ?? "eur",
          stripeCheckoutSessionId: where.stripeCheckoutSessionId,
          stripePaymentIntentId: create.stripePaymentIntentId ?? null,
          fulfilledAt: create.fulfilledAt ?? null,
          trackingNumber: create.trackingNumber ?? null,
          needsStockReview: create.needsStockReview ?? false,
        };
        state.orderNumberSeq += 1;
        state.orders.set(id, record);
        return record;
      },
    },
    orderItem: {
      findMany: async ({ where }: { where: { orderId: string } }) =>
        state.orderItemsByOrderId.get(where.orderId) ?? [],
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { stockReservedQuantity: number };
      }) => {
        const item = [...state.orderItemsByOrderId.values()]
          .flat()
          .find((item) => item.id === where.id)!;
        Object.assign(item, data);
        return item;
      },
      count: async ({ where }: { where: { orderId: string } }) => {
        return state.orderItemsByOrderId.get(where.orderId)?.length ?? 0;
      },
      createMany: async ({
        data,
      }: {
        data: Array<
          { orderId: string; variantId: string; quantity: number } & Record<
            string,
            unknown
          >
        >;
      }) => {
        for (const item of data) {
          const existing = state.orderItemsByOrderId.get(item.orderId) ?? [];
          existing.push({
            ...item,
            id: `${item.orderId}_item_${existing.length}`,
            stockReservedQuantity: 0,
          });
          state.orderItemsByOrderId.set(item.orderId, existing);
        }
        return { count: data.length };
      },
    },
    address: {
      findUnique: async ({ where }: { where: { orderId: string } }) => {
        return state.addressesByOrderId.get(where.orderId) ?? null;
      },
      create: async ({
        data,
      }: {
        data: { orderId: string } & Record<string, unknown>;
      }) => {
        state.addressesByOrderId.set(data.orderId, data);
        return data;
      },
    },
    productVariant: {
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const variant = state.variants.get(where.id);
        if (!variant) throw new Error("Missing variant");
        return variant;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { stock: { decrement: number } };
      }) => {
        const variant = state.variants.get(where.id)!;
        variant.stock -= data.stock.decrement;
        return variant;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; stock?: { gte: number } };
        data: { stock: number | { decrement: number } };
      }) => {
        const variant = state.variants.get(where.id);
        if (!variant) return { count: 0 };
        if (where.stock && variant.stock < where.stock.gte) {
          return { count: 0 };
        }
        if (typeof data.stock === "number") {
          variant.stock = data.stock;
        } else {
          variant.stock -= data.stock.decrement;
        }
        return { count: 1 };
      },
    },
    cart: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        state.missingCarts.has(where.id) ? null : { id: where.id },
      updateMany: async ({
        where,
      }: {
        where: { id: string; status: string };
      }) => {
        state.cartsConverted.add(where.id);
        return { count: 1 };
      },
    },
  };
}

function cloneState(state: FakePrismaState): FakePrismaState {
  return {
    users: new Set(state.users),
    missingCarts: new Set(state.missingCarts),
    webhookEventIds: new Set(state.webhookEventIds),
    orders: new Map([...state.orders].map(([k, v]) => [k, { ...v }])),
    orderItemsByOrderId: new Map(
      [...state.orderItemsByOrderId].map(([k, v]) => [
        k,
        v.map((item) => ({ ...item })),
      ]),
    ),
    addressesByOrderId: new Map(state.addressesByOrderId),
    variants: new Map([...state.variants].map(([k, v]) => [k, { ...v }])),
    cartsConverted: new Set(state.cartsConverted),
    orderNumberSeq: state.orderNumberSeq,
  };
}

function restoreState(
  target: FakePrismaState,
  snapshot: FakePrismaState,
): void {
  target.users = snapshot.users;
  target.missingCarts = snapshot.missingCarts;
  target.webhookEventIds = snapshot.webhookEventIds;
  target.orders = snapshot.orders;
  target.orderItemsByOrderId = snapshot.orderItemsByOrderId;
  target.addressesByOrderId = snapshot.addressesByOrderId;
  target.variants = snapshot.variants;
  target.cartsConverted = snapshot.cartsConverted;
  target.orderNumberSeq = snapshot.orderNumberSeq;
}

/**
 * `$transaction` fidèle au comportement Postgres/Prisma réel : si le
 * callback lève une erreur, TOUTES les mutations effectuées via `tx`
 * pendant cet appel sont annulées (y compris l'insertion dans
 * `stripeWebhookEvent`) — c'est précisément ce qui garantit qu'un event
 * Stripe re-livré après un échec de traitement sera bien retraité.
 */
export function createFakePrismaClient(state: FakePrismaState) {
  return {
    $transaction: async <T>(
      callback: (tx: ReturnType<typeof createFakeTx>) => Promise<T>,
    ): Promise<T> => {
      const snapshot = cloneState(state);
      const tx = createFakeTx(state);
      try {
        return await callback(tx);
      } catch (error) {
        restoreState(state, snapshot);
        throw error;
      }
    },
  };
}
