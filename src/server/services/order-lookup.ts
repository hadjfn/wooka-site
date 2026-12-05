import { prisma } from "@/lib/prisma";
import type { OrderStatus } from "@prisma/client";

export interface OrderStatusDTO {
  items: {
    id: string;
    productName: string;
    size: string;
    quantity: number;
    flockName: string;
    flockNumber: string;
  }[];
  confirmationSent: boolean;
  trackingNumber: string | null;
  orderNumber: string;
  status: OrderStatus;
  totalCents: number;
  currency: string;
}

/**
 * Lecture seule — utilisée par les pages `checkout/success` et
 * `checkout/cancel` pour afficher l'état d'une commande déjà créée (ou pas
 * encore) par le webhook Stripe. AUCUNE logique de fulfillment ici : si le
 * webhook n'est pas encore passé, la commande n'existe pas encore et cette
 * fonction retourne `null` (le frontend affiche alors un état "en cours de
 * traitement").
 */
export async function getOrderStatusByCheckoutSessionId(
  sessionId: string,
): Promise<OrderStatusDTO | null> {
  const order = await prisma.order.findUnique({
    where: { stripeCheckoutSessionId: sessionId },
    include: {
      items: { include: { variant: { include: { product: true } } } },
    },
  });
  if (!order) return null;

  const agreement = await prisma.checkoutAgreement.findUnique({
    where: { stripeSessionId: sessionId },
    select: { confirmationSentAt: true },
  });
  return {
    confirmationSent: Boolean(agreement?.confirmationSentAt),
    trackingNumber: order.trackingNumber,
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.variant.product.nameFr,
      size: item.variant.size,
      quantity: item.quantity,
      flockName: item.flockName,
      flockNumber: item.flockNumber,
    })),
    orderNumber: order.orderNumber,
    status: order.status,
    totalCents: order.totalCents,
    currency: order.currency,
  };
}
