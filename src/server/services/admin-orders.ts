import { ADMIN_ORDER_TRANSITIONS } from "@/lib/order-status";
import { Prisma, type OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import { sendOrderShippedEmail } from "@/server/services/order-emails";
import type {
  AdminOrderDetailDTO,
  AdminOrderSummaryDTO,
  OrderAddressDTO,
  OrderItemDTO,
} from "@/server/dto/order";
import type { PaginatedResult } from "@/server/dto/catalog";
import type {
  Address,
  Order,
  OrderItem,
  OrderStatusHistory,
  Product,
  ProductVariant,
  User,
} from "@prisma/client";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/** Statuts pouvant être atteints depuis le back-office (jamais PENDING/PAID/FAILED, réservés au webhook Stripe). */
const ADMIN_ASSIGNABLE_STATUSES: OrderStatus[] = [
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

type OrderWithUser = Order & {
  user: Pick<User, "email" | "name"> | null;
  items: OrderItem[];
};

function toAdminSummaryDTO(order: OrderWithUser): AdminOrderSummaryDTO {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    totalCents: order.totalCents,
    currency: order.currency,
    createdAt: order.createdAt.toISOString(),
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    customerEmail: order.user?.email ?? order.guestEmail,
    customerName: order.user?.name ?? null,
    needsStockReview: order.needsStockReview,
  };
}

function toAddressDTO(address: Address | null): OrderAddressDTO | null {
  if (!address) return null;
  return {
    firstName: address.firstName,
    lastName: address.lastName,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    postalCode: address.postalCode,
    country: address.country,
    phone: address.phone,
  };
}

function toItemDTO(
  item: OrderItem & { variant: ProductVariant & { product: Product } },
): OrderItemDTO {
  return {
    id: item.id,
    variantId: item.variantId,
    flockName: item.flockName ?? "",
    flockNumber: item.flockNumber ?? "",
    productSlug: item.variant.product.slug,
    productName: item.variant.product.nameFr,
    size: item.variant.size,
    color: item.variant.color,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    currency: item.currency,
    lineTotalCents: item.unitPriceCents * item.quantity,
  };
}

export interface AdminOrderListFilters {
  status?: OrderStatus;
  /** Recherche libre sur numéro de commande OU email (client ou invité). */
  search?: string;
  from?: Date;
  to?: Date;
  needsStockReview?: boolean;
  /** Commandes payées restant à expédier (statut PAID). */
  toShip?: boolean;
  page?: number;
  pageSize?: number;
}

/** Liste paginée des commandes, avec filtres (statut, période, recherche, stock à vérifier). */
export async function listOrdersAdmin(
  filters: AdminOrderListFilters = {},
): Promise<PaginatedResult<AdminOrderSummaryDTO>> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, filters.pageSize ?? DEFAULT_PAGE_SIZE),
  );

  const where: Prisma.OrderWhereInput = {};

  if (filters.status) where.status = filters.status;
  if (filters.needsStockReview !== undefined)
    where.needsStockReview = filters.needsStockReview;
  if (filters.toShip) where.status = "PAID";
  if (filters.from || filters.to) {
    where.createdAt = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }
  if (filters.search) {
    const search = filters.search.trim();
    if (search.length > 0) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { guestEmail: { contains: search, mode: "insensitive" } },
        { user: { email: { contains: search, mode: "insensitive" } } },
      ];
    }
  }

  const [orders, totalItems] = await Promise.all([
    prisma.order.findMany({
      where,
      include: { user: { select: { email: true, name: true } }, items: true },
      orderBy: { createdAt: filters.toShip ? "asc" : "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.order.count({ where }),
  ]);

  return {
    items: orders.map(toAdminSummaryDTO),
    page,
    pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / pageSize),
  };
}

/** Détail complet d'une commande (accès admin, aucun scoping par propriétaire). */
export async function getOrderAdmin(
  orderId: string,
): Promise<AdminOrderDetailDTO> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { email: true, name: true } },
      items: { include: { variant: { include: { product: true } } } },
      address: true,
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) {
    throw new NotFoundError(`Commande introuvable : ${orderId}`);
  }

  return {
    ...toAdminSummaryDTO(order),
    items: order.items.map(toItemDTO),
    address: toAddressDTO(order.address),
    trackingNumber: order.trackingNumber,
    stripeCheckoutSessionId: order.stripeCheckoutSessionId,
    stripePaymentIntentId: order.stripePaymentIntentId,
    statusHistory: order.statusHistory.map((entry: OrderStatusHistory) => ({
      status: entry.status,
      trackingNumber: entry.trackingNumber,
      changedByAdminId: entry.changedByAdminId,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

export interface UpdateOrderStatusInput {
  orderId: string;
  status: OrderStatus;
  trackingNumber?: string;
  adminUserId: string;
}

/**
 * Change le statut d'une commande depuis le back-office. Historise chaque
 * changement (`OrderStatusHistory`) pour traçabilité (voir
 * docs/ux/07-back-office-admin.md — litiges client).
 *
 * Règles métier :
 * - Seuls SHIPPED / DELIVERED / CANCELLED / REFUNDED sont assignables
 *   manuellement (PENDING/PAID/FAILED restent la propriété exclusive du
 *   webhook Stripe — un admin ne doit jamais pouvoir se faire passer pour
 *   une confirmation de paiement Stripe).
 * - Passage à SHIPPED : un numéro de suivi est OBLIGATOIRE (cf. wireframe
 *   Phase 2 : "champ requis conditionnel").
 */
export async function updateOrderStatus(
  input: UpdateOrderStatusInput,
): Promise<AdminOrderDetailDTO> {
  if (!ADMIN_ASSIGNABLE_STATUSES.includes(input.status)) {
    throw new ValidationError(
      `Statut "${input.status}" non assignable manuellement depuis le back-office.`,
    );
  }

  if (
    input.status === "SHIPPED" &&
    (!input.trackingNumber || input.trackingNumber.trim().length === 0)
  ) {
    throw new ValidationError(
      "Un numéro de suivi est requis pour passer une commande au statut Expédiée.",
    );
  }

  const changed = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: input.orderId } });
    if (!order)
      throw new NotFoundError(`Commande introuvable : ${input.orderId}`);

    if (input.status === "REFUNDED") {
      throw new ValidationError(
        "Un remboursement doit être confirmé par Stripe ; ce formulaire ne rembourse pas le paiement.",
      );
    }
    if (
      input.status === "CANCELLED" &&
      order.status !== "FAILED" &&
      order.status !== "CANCELLED"
    ) {
      throw new ValidationError(
        "Un paiement en attente doit d'abord être clôturé par Stripe. Une commande payée nécessite un remboursement confirmé avant annulation.",
      );
    }
    const trackingNumber = input.trackingNumber?.trim() || order.trackingNumber;
    if (
      input.status === order.status &&
      trackingNumber === order.trackingNumber
    )
      return false;
    if (
      !ADMIN_ORDER_TRANSITIONS[order.status].includes(input.status) &&
      !(order.status === "SHIPPED" && input.status === "SHIPPED")
    ) {
      throw new ValidationError(
        `Transition impossible : ${order.status} → ${input.status}.`,
      );
    }
    if (input.status === "SHIPPED" && order.needsStockReview) {
      throw new ValidationError(
        "Cette commande nécessite une vérification du stock avant expédition.",
      );
    }

    // Compare-and-swap : deux onglets ne peuvent pas expédier/notifier deux fois
    // ni écraser silencieusement une transition concurrente.
    const result = await tx.order.updateMany({
      where: {
        id: order.id,
        status: order.status,
        trackingNumber: order.trackingNumber,
      },
      data: { status: input.status, trackingNumber },
    });
    if (result.count !== 1)
      throw new ConflictError(
        "La commande a changé. Actualisez la page avant de réessayer.",
      );
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: input.status,
        trackingNumber,
        changedByAdminId: input.adminUserId,
      },
    });
    return true;
  });
  const updated = await getOrderAdmin(input.orderId);
  if (changed && input.status === "SHIPPED")
    await sendOrderShippedEmail(updated);

  return updated;
}
