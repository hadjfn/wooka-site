/**
 * Fixtures d'events Stripe mockées (payloads simplifiés mais structurellement
 * fidèles à l'API Checkout Sessions). Aucune de ces fixtures n'est envoyée à
 * l'API Stripe réelle — utilisées uniquement pour tester la logique métier
 * du handler webhook en isolation (voir tests/unit/order-fulfillment.test.ts).
 */

export const VARIANT_ID = "variant_test_1";
export const VARIANT_ID_2 = "variant_test_2";
export const CART_ID = "cart_test_1";

export function makeCheckoutSessionCompletedEvent(overrides: {
  eventId: string;
  sessionId: string;
  paymentStatus: "paid" | "unpaid";
  email?: string;
}) {
  return {
    id: overrides.eventId,
    type: "checkout.session.completed",
    data: {
      object: {
        id: overrides.sessionId,
        object: "checkout.session",
        payment_status: overrides.paymentStatus,
        client_reference_id: CART_ID,
        metadata: { cartId: CART_ID },
        currency: "eur",
        payment_intent: `pi_${overrides.sessionId}`,
        customer_details: {
          email: overrides.email ?? "client.test@example.com",
          name: "Jean Dupont",
          phone: "+33600000000",
          address: {
            line1: "1 rue de la République",
            line2: null,
            city: "Lyon",
            postal_code: "69001",
            country: "FR",
          },
        },
        collected_information: {
          shipping_details: {
            name: "Jean Dupont",
            address: {
              line1: "1 rue de la République",
              line2: null,
              city: "Lyon",
              postal_code: "69001",
              country: "FR",
            },
          },
        },
      },
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

export function makeAsyncPaymentSucceededEvent(overrides: { eventId: string; sessionId: string; email?: string }) {
  const event = makeCheckoutSessionCompletedEvent({
    eventId: overrides.eventId,
    sessionId: overrides.sessionId,
    paymentStatus: "paid",
    email: overrides.email,
  });
  event.type = "checkout.session.async_payment_succeeded";
  return event;
}

export function makeAsyncPaymentFailedEvent(overrides: { eventId: string; sessionId: string; email?: string }) {
  return {
    id: overrides.eventId,
    type: "checkout.session.async_payment_failed",
    data: {
      object: {
        id: overrides.sessionId,
        object: "checkout.session",
        payment_status: "unpaid",
        client_reference_id: CART_ID,
        metadata: { cartId: CART_ID },
        currency: "eur",
        customer_details: { email: overrides.email ?? "client.test@example.com" },
      },
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

/** Fixture de line items Stripe (retour de `stripe.checkout.sessions.listLineItems`). */
export function makeLineItemsFixture(
  items: Array<{ variantId: string; quantity: number; unitAmount: number }> = [
    { variantId: VARIANT_ID, quantity: 2, unitAmount: 9900 },
  ],
) {
  return {
    object: "list",
    data: items.map((item, index) => ({
      id: `li_${index}`,
      object: "item",
      quantity: item.quantity,
      price: {
        id: `price_${item.variantId}`,
        object: "price",
        unit_amount: item.unitAmount,
        currency: "eur",
        metadata: { variantId: item.variantId },
      },
    })),
    has_more: false,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}
