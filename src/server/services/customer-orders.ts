import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/server/errors";
import type {
  OrderAddressDTO,
  OrderDetailDTO,
  OrderItemDTO,
  OrderSummaryDTO,
  OrderTimelineEntryDTO,
} from "@/server/dto/order";
import type {
  Address,
  Order,
  OrderItem,
  OrderStatusHistory,
  Product,
  ProductVariant,
} from "@prisma/client";

type OrderWithRelations = Order & {
  items: (OrderItem & { variant: ProductVariant & { product: Product } })[];
  address: Address | null;
  statusHistory?: OrderStatusHistory[];
};

const orderInclude = {
  items: { include: { variant: { include: { product: true } } } },
  address: true,
  statusHistory: true,
} as const;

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

function toSummaryDTO(order: Order & { items: OrderItem[] }): OrderSummaryDTO {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    totalCents: order.totalCents,
    currency: order.currency,
    createdAt: order.createdAt.toISOString(),
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
  };
}

/** Chronologie exposée au client : statut + date uniquement. */
function toTimeline(order: OrderWithRelations): OrderTimelineEntryDTO[] {
  const history = order.statusHistory ?? [];
  return [...history]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((entry) => ({
      status: entry.status,
      createdAt: entry.createdAt.toISOString(),
    }));
}

function toDetailDTO(order: OrderWithRelations): OrderDetailDTO {
  return {
    ...toSummaryDTO(order),
    items: order.items.map(toItemDTO),
    address: toAddressDTO(order.address),
    trackingNumber: order.trackingNumber,
    timeline: toTimeline(order),
  };
}

/**
 * Historique de commandes de l'utilisateur connecté. Scoping strict par
 * `userId` (jamais par email ni par id de commande brut) : impossible de
 * lister les commandes d'un autre client via cet endpoint.
 */
export async function listOrdersForUser(
  userId: string,
): Promise<OrderSummaryDTO[]> {
  const orders = await prisma.order.findMany({
    where: { userId },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return orders.map(toSummaryDTO);
}

/**
 * Détail d'une commande, STRICTEMENT scopé à `userId` (protection IDOR) :
 * la clause `where` filtre sur `id` ET `userId` simultanément — une
 * commande appartenant à un autre utilisateur renvoie `NotFoundError` (404),
 * jamais un 403 qui confirmerait son existence à un tiers.
 */
export async function getOrderForUser(
  userId: string,
  orderId: string,
): Promise<OrderDetailDTO> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: orderInclude,
  });

  if (!order) {
    throw new NotFoundError(`Commande introuvable : ${orderId}`);
  }

  return toDetailDTO(order);
}
