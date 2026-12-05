import type { OrderStatus } from "@prisma/client";

export interface OrderAddressDTO {
  firstName: string;
  lastName: string;
  line1: string;
  line2: string | null;
  city: string;
  postalCode: string;
  country: string;
  phone: string | null;
}

export interface OrderItemDTO {
  id: string;
  variantId: string;
  flockName: string;
  flockNumber: string;
  productSlug: string;
  productName: string;
  size: string;
  color: string;
  quantity: number;
  unitPriceCents: number;
  currency: string;
  lineTotalCents: number;
}

export interface OrderSummaryDTO {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  createdAt: string;
  itemCount: number;
}

export interface OrderDetailDTO extends OrderSummaryDTO {
  items: OrderItemDTO[];
  address: OrderAddressDTO | null;
  trackingNumber: string | null;
  /** Chronologie de suivi, du plus ancien au plus récent. Ne contient jamais
   *  l'identifiant de l'admin ayant opéré le changement (donnée interne). */
  timeline: OrderTimelineEntryDTO[];
}

export interface OrderTimelineEntryDTO {
  status: OrderStatus;
  createdAt: string;
}

/** DTO admin — inclut les informations client (compte ou invité), jamais exposées au client final. */
export interface AdminOrderSummaryDTO extends OrderSummaryDTO {
  customerEmail: string | null;
  customerName: string | null;
  needsStockReview: boolean;
}

export interface OrderStatusHistoryEntryDTO {
  status: OrderStatus;
  trackingNumber: string | null;
  changedByAdminId: string | null;
  createdAt: string;
}

export interface AdminOrderDetailDTO extends AdminOrderSummaryDTO {
  items: OrderItemDTO[];
  address: OrderAddressDTO | null;
  trackingNumber: string | null;
  stripeCheckoutSessionId: string;
  stripePaymentIntentId: string | null;
  statusHistory: OrderStatusHistoryEntryDTO[];
}
