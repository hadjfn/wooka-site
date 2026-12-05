import { prisma } from "@/lib/prisma";
import {
  InsufficientStockError,
  NotFoundError,
  ValidationError,
} from "@/server/errors";
import { getOrderAdmin } from "@/server/services/admin-orders";

/** Réserve uniquement le reliquat d'une commande payée après réapprovisionnement.
 * La transaction annule toutes les réservations si une variante manque encore. */
export async function reserveMissingOrderStock(
  orderId: string,
  adminUserId: string,
) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) throw new NotFoundError("Commande introuvable.");
    if (order.status !== "PAID")
      throw new ValidationError(
        "Seules les commandes payées à préparer peuvent réserver du stock.",
      );
    if (!order.needsStockReview) return;
    if (!order.items.length)
      throw new ValidationError(
        "Cette commande ne comporte aucun article à réserver.",
      );

    const missingByVariant = new Map<string, number>();
    for (const item of order.items) {
      const missing = Math.max(0, item.quantity - item.stockReservedQuantity);
      missingByVariant.set(
        item.variantId,
        (missingByVariant.get(item.variantId) ?? 0) + missing,
      );
    }
    // Même ordre de verrouillage que le fulfillment Stripe pour éviter les interblocages.
    for (const [variantId, missing] of [...missingByVariant].sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      if (!missing) continue;
      const reserved = await tx.productVariant.updateMany({
        where: { id: variantId, stock: { gte: missing } },
        data: { stock: { decrement: missing } },
      });
      if (reserved.count !== 1) {
        const variant = await tx.productVariant.findUnique({
          where: { id: variantId },
          select: { stock: true },
        });
        throw new InsufficientStockError(
          "Stock encore insuffisant. Réapprovisionnez toutes les tailles manquantes puis réessayez.",
          variantId,
          missing,
          variant?.stock ?? 0,
        );
      }
    }
    for (const item of order.items) {
      if (item.stockReservedQuantity < item.quantity) {
        await tx.orderItem.update({
          where: { id: item.id },
          data: { stockReservedQuantity: item.quantity },
        });
      }
    }
    await tx.order.update({
      where: { id: orderId },
      data: { needsStockReview: false },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        status: order.status,
        trackingNumber: order.trackingNumber,
        changedByAdminId: adminUserId,
      },
    });
  });
  return getOrderAdmin(orderId);
}
