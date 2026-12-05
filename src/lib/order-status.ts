import type { OrderStatus } from "@prisma/client";

/** Seules les transitions logistiques validées sont disponibles manuellement.
 * Les remboursements restent la responsabilité de Stripe. Une commande en
 * attente doit d'abord voir son paiement confirmé ou échoué par le webhook. */
export const ADMIN_ORDER_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  PENDING: [],
  PAID: ["SHIPPED"],
  FAILED: ["CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
};
