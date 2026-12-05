import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { updateOrderStatus } from "@/server/services/admin-orders";
import { toErrorResponse } from "@/server/http/error-response";

const updateStatusSchema = z.object({
  status: z.enum(["SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"]),
  trackingNumber: z.string().trim().min(1).max(100).optional(),
});

/**
 * `PATCH /api/admin/orders/[id]/status`
 *
 * Body : `{ "status": "SHIPPED"|"DELIVERED"|"CANCELLED"|"REFUNDED", "trackingNumber"?: string }`
 * `trackingNumber` est OBLIGATOIRE si `status === "SHIPPED"` (validé
 * également côté service — défense en profondeur).
 *
 * PENDING/PAID/FAILED restent réservés au webhook Stripe : rejetés ici.
 * Chaque changement est historisé (`OrderStatusHistory`, auteur =
 * l'administrateur de la session courante).
 *
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminOrderDetailDTO` à jour.
 * Erreurs : 400 (statut non assignable ou numéro de suivi manquant pour SHIPPED),
 * 401, 403, 404.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
  }

  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const admin = await requireAdmin();
    const order = await updateOrderStatus({
      orderId: id,
      status: parsed.data.status,
      trackingNumber: parsed.data.trackingNumber,
      adminUserId: admin.id,
    });
    return NextResponse.json(order, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
