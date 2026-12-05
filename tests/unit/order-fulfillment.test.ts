import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import {
  createFakePrismaClient,
  createFakePrismaState,
  type FakePrismaState,
} from "./fake-prisma-tx";
import {
  CART_ID,
  VARIANT_ID,
  makeAsyncPaymentFailedEvent,
  makeAsyncPaymentSucceededEvent,
  makeCheckoutSessionCompletedEvent,
  makeLineItemsFixture,
} from "../fixtures/stripe-events";

// --- Mocks (aucun appel réseau réel, aucune connexion DB réelle) ---------

let fakeState: FakePrismaState;
let listLineItemsMock: Mock<
  (...args: unknown[]) => Promise<ReturnType<typeof makeLineItemsFixture>>
>;

vi.mock("@/lib/prisma", () => ({
  get prisma() {
    return createFakePrismaClient(fakeState);
  },
}));

vi.mock("@/lib/stripe", () => ({
  stripe: {
    checkout: {
      sessions: {
        listLineItems: (...args: unknown[]) => listLineItemsMock(...args),
      },
    },
  },
  assertStripeConfigured: () => {},
}));

// Import APRÈS les mocks (hoisting vitest garantit l'ordre correct).
const { handleStripeWebhookEvent } =
  await import("@/server/services/order-fulfillment");

beforeEach(() => {
  fakeState = createFakePrismaState([{ id: VARIANT_ID, stock: 10 }]);
  listLineItemsMock = vi.fn().mockResolvedValue(makeLineItemsFixture());
});

describe("handleStripeWebhookEvent", () => {
  it("fulfill une commande quand checkout.session.completed arrive avec payment_status=paid", async () => {
    const event = makeCheckoutSessionCompletedEvent({
      eventId: "evt_1",
      sessionId: "cs_test_1",
      paymentStatus: "paid",
    });

    await handleStripeWebhookEvent(event);

    const order = [...fakeState.orders.values()][0];
    expect(order).toBeDefined();
    expect(order.status).toBe("PAID");
    expect(order.guestEmail).toBe("client.test@example.com");
    expect(fakeState.orderItemsByOrderId.get(order.id)).toHaveLength(1);
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(8); // 10 - 2 (quantity de la fixture)
    expect(fakeState.cartsConverted.has(CART_ID)).toBe(true);
    expect(fakeState.addressesByOrderId.get(order.id)).toBeDefined();
  });

  it("NE fulfill PAS quand checkout.session.completed arrive avec payment_status=unpaid (paiement différé)", async () => {
    const event = makeCheckoutSessionCompletedEvent({
      eventId: "evt_2",
      sessionId: "cs_test_2",
      paymentStatus: "unpaid",
    });

    await handleStripeWebhookEvent(event);

    const order = [...fakeState.orders.values()][0];
    expect(order).toBeDefined();
    expect(order.status).toBe("PENDING");
    // Aucun décrément de stock, aucune conversion de panier tant que le
    // paiement n'est pas confirmé.
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(10);
    expect(fakeState.cartsConverted.has(CART_ID)).toBe(false);
    expect(listLineItemsMock).toHaveBeenCalledOnce();
    expect(fakeState.orderItemsByOrderId.get(order.id)).toHaveLength(1);
    expect(order.totalCents).toBe(19800);
    expect(order.fulfilledAt).toBeNull();
  });

  it("fulfill la commande PENDING existante quand async_payment_succeeded confirme le paiement", async () => {
    const sessionId = "cs_test_3";
    await handleStripeWebhookEvent(
      makeCheckoutSessionCompletedEvent({
        eventId: "evt_3a",
        sessionId,
        paymentStatus: "unpaid",
      }),
    );
    expect([...fakeState.orders.values()][0].status).toBe("PENDING");

    await handleStripeWebhookEvent(
      makeAsyncPaymentSucceededEvent({ eventId: "evt_3b", sessionId }),
    );

    const order = [...fakeState.orders.values()][0];
    expect(order.status).toBe("PAID");
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(8);
    expect(fakeState.cartsConverted.has(CART_ID)).toBe(true);
  });

  it("marque la commande comme FAILED sur async_payment_failed", async () => {
    const sessionId = "cs_test_4";
    await handleStripeWebhookEvent(
      makeCheckoutSessionCompletedEvent({
        eventId: "evt_4a",
        sessionId,
        paymentStatus: "unpaid",
      }),
    );

    await handleStripeWebhookEvent(
      makeAsyncPaymentFailedEvent({ eventId: "evt_4b", sessionId }),
    );

    const order = [...fakeState.orders.values()][0];
    expect(order.status).toBe("FAILED");
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(10); // jamais décrémenté
  });

  it("est idempotent : un event Stripe déjà traité (même event.id) est ignoré (no-op)", async () => {
    const event = makeCheckoutSessionCompletedEvent({
      eventId: "evt_5",
      sessionId: "cs_test_5",
      paymentStatus: "paid",
    });

    await handleStripeWebhookEvent(event);
    const firstOrder = [...fakeState.orders.values()][0];

    // Re-livraison Stripe du MÊME event (même event.id) : ne doit pas créer
    // de deuxième commande ni redécrémenter le stock.
    await handleStripeWebhookEvent(event);

    expect(fakeState.orders.size).toBe(1);
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(8);
    expect(fakeState.orderItemsByOrderId.get(firstOrder.id)).toHaveLength(1);
  });

  it("gère le stock insuffisant au moment du fulfillment sans annuler la commande déjà payée", async () => {
    // Un seul article en stock, mais la commande porte sur 2 unités.
    fakeState = createFakePrismaState([{ id: VARIANT_ID, stock: 1 }]);

    const event = makeCheckoutSessionCompletedEvent({
      eventId: "evt_6",
      sessionId: "cs_test_6",
      paymentStatus: "paid",
    });

    await expect(handleStripeWebhookEvent(event)).resolves.not.toThrow();

    const order = [...fakeState.orders.values()][0];
    // La commande reste PAID malgré le stock insuffisant : le paiement a
    // déjà été encaissé, il n'y a pas de retour en arrière possible ici.
    expect(order.status).toBe("PAID");
    // Le stock est clampé à 0 plutôt que de passer négatif.
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(0);
    // La commande est marquée "à vérifier manuellement" pour le back-office
    // admin (voir GET /api/admin/orders?needsStockReview=true).
    expect(order.needsStockReview).toBe(true);
  });

  it("ignore silencieusement les types d'events Stripe non pertinents", async () => {
    const event = {
      id: "evt_7",
      type: "customer.created",
      data: { object: {} },
    };
    await expect(
      handleStripeWebhookEvent(event as never),
    ).resolves.not.toThrow();
    expect(fakeState.orders.size).toBe(0);
  });
});

describe("fulfillment avec flocage", () => {
  it("enregistre deux flocages Stripe distincts sur la même variante et reste idempotent", async () => {
    const fixture = makeLineItemsFixture();
    const base = fixture.data[0];
    listLineItemsMock.mockResolvedValue({
      ...fixture,
      data: ["ALICE", "BOB"].map((name, index) => ({
        ...base,
        id: `li_${index}`,
        quantity: 1,
        price: {
          ...base.price,
          metadata: {},
          product: {
            id: `prod_${index}`,
            object: "product",
            metadata: {
              variantId: VARIANT_ID,
              flockName: name,
              flockNumber: index ? "99" : "07",
            },
          },
        },
      })),
    });
    const event = makeCheckoutSessionCompletedEvent({
      eventId: "evt_flock",
      sessionId: "cs_flock",
      paymentStatus: "paid",
    });
    await handleStripeWebhookEvent(event);
    await handleStripeWebhookEvent(event);
    const order = [...fakeState.orders.values()][0];
    expect(fakeState.orderItemsByOrderId.get(order.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          flockName: "ALICE",
          flockNumber: "07",
          quantity: 1,
        }),
        expect.objectContaining({
          flockName: "BOB",
          flockNumber: "99",
          quantity: 1,
        }),
      ]),
    );
    expect(fakeState.orderItemsByOrderId.get(order.id)).toHaveLength(2);
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(8);
  });
});

describe("payment regressions", () => {
  it.each(["SHIPPED", "DELIVERED", "REFUNDED", "CANCELLED"] as const)(
    "never regresses a fulfilled %s order on a later different payment event",
    async (status) => {
      const sessionId = `cs_late_${status}`;
      await handleStripeWebhookEvent(
        makeCheckoutSessionCompletedEvent({
          eventId: "evt_first",
          sessionId,
          paymentStatus: "paid",
        }),
      );
      const order = [...fakeState.orders.values()][0];
      order.status = status;
      await handleStripeWebhookEvent(
        makeAsyncPaymentSucceededEvent({
          eventId: "evt_late_success",
          sessionId,
        }),
      );
      await handleStripeWebhookEvent(
        makeAsyncPaymentFailedEvent({ eventId: "evt_late_failure", sessionId }),
      );
      expect(order.status).toBe(status);
      expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(8);
    },
  );

  it("persists two paid Stripe attempts for the same cart without dropping either payment", async () => {
    for (const id of ["one", "two"])
      await handleStripeWebhookEvent(
        makeCheckoutSessionCompletedEvent({
          eventId: `evt_${id}`,
          sessionId: `cs_${id}`,
          paymentStatus: "paid",
        }),
      );
    expect(fakeState.orders.size).toBe(2);
    expect(
      [...fakeState.orders.values()].every(
        (o) => o.cartId === CART_ID && o.status === "PAID",
      ),
    ).toBe(true);
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(6);
  });

  it("reserves stock exactly once when a pending personalized order becomes paid", async () => {
    const sessionId = "cs_delayed_snapshot";
    await handleStripeWebhookEvent(
      makeCheckoutSessionCompletedEvent({
        eventId: "evt_pending",
        sessionId,
        paymentStatus: "unpaid",
      }),
    );
    const order = [...fakeState.orders.values()][0];
    const item = fakeState.orderItemsByOrderId.get(order.id)![0];
    expect(item.stockReservedQuantity).toBe(0);
    await handleStripeWebhookEvent(
      makeAsyncPaymentSucceededEvent({ eventId: "evt_success", sessionId }),
    );
    expect(item.stockReservedQuantity).toBe(2);
    expect(order.fulfilledAt).toBeInstanceOf(Date);
    await handleStripeWebhookEvent(
      makeCheckoutSessionCompletedEvent({
        eventId: "evt_other_success",
        sessionId,
        paymentStatus: "paid",
      }),
    );
    expect(fakeState.variants.get(VARIANT_ID)?.stock).toBe(8);
  });

  it("records the exact partial stock reservation for replenishment", async () => {
    fakeState.variants.get(VARIANT_ID)!.stock = 1;
    await handleStripeWebhookEvent(
      makeCheckoutSessionCompletedEvent({
        eventId: "evt_shortage",
        sessionId: "cs_shortage",
        paymentStatus: "paid",
      }),
    );
    const order = [...fakeState.orders.values()][0];
    expect(
      fakeState.orderItemsByOrderId.get(order.id)![0].stockReservedQuantity,
    ).toBe(1);
    expect(order.needsStockReview).toBe(true);
    expect(fakeState.variants.get(VARIANT_ID)!.stock).toBe(0);
  });

  it("attaches the order to the authenticated snapshot account", async () => {
    fakeState.users.add("customer_1");
    const event = makeCheckoutSessionCompletedEvent({
      eventId: "evt_account",
      sessionId: "cs_account",
      paymentStatus: "paid",
    });
    event.data.object.metadata.userId = "customer_1";
    await handleStripeWebhookEvent(event);
    expect([...fakeState.orders.values()][0].userId).toBe("customer_1");
  });

  it("keeps paid orders even when the original cart or account has been deleted", async () => {
    fakeState.missingCarts.add(CART_ID);
    const event = makeCheckoutSessionCompletedEvent({
      eventId: "evt_deleted",
      sessionId: "cs_deleted",
      paymentStatus: "paid",
    });
    event.data.object.metadata.userId = "deleted_user";
    await handleStripeWebhookEvent(event);
    expect([...fakeState.orders.values()][0]).toMatchObject({
      cartId: null,
      userId: null,
      status: "PAID",
    });
  });

  it("rolls back the event and the order if a line cannot be fulfilled, allowing a retry", async () => {
    fakeState.variants.clear();
    const event = makeCheckoutSessionCompletedEvent({
      eventId: "evt_retry",
      sessionId: "cs_retry",
      paymentStatus: "paid",
    });
    await expect(handleStripeWebhookEvent(event)).rejects.toThrow();
    expect(fakeState.webhookEventIds.has("evt_retry")).toBe(false);
    expect(fakeState.orders.size).toBe(0);
    fakeState.variants.set(VARIANT_ID, { id: VARIANT_ID, stock: 5 });
    await handleStripeWebhookEvent(event);
    expect(fakeState.orders.size).toBe(1);
    expect(fakeState.variants.get(VARIANT_ID)!.stock).toBe(3);
  });

  it("reads every Stripe page instead of truncating the order", async () => {
    const page = makeLineItemsFixture([
      { variantId: VARIANT_ID, quantity: 1, unitAmount: 100 },
    ]);
    listLineItemsMock
      .mockResolvedValueOnce({ ...page, has_more: true })
      .mockResolvedValueOnce({
        ...page,
        has_more: false,
        data: [{ ...page.data[0], id: "li_second" }],
      });
    await handleStripeWebhookEvent(
      makeCheckoutSessionCompletedEvent({
        eventId: "evt_pages",
        sessionId: "cs_pages",
        paymentStatus: "paid",
      }),
    );
    expect(listLineItemsMock).toHaveBeenNthCalledWith(
      2,
      "cs_pages",
      expect.objectContaining({ starting_after: "li_0" }),
    );
    expect(fakeState.orderItemsByOrderId.values().next().value).toHaveLength(2);
  });
});
