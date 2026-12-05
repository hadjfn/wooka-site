import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/http/guards";
import { getOrderAdmin } from "@/server/services/admin-orders";
import { toErrorResponse } from "@/server/http/error-response";

/**
 * `GET /api/admin/orders/[id]`
 *
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminOrderDetailDTO`.
 * Erreurs : 401, 403, 404 (commande introuvable).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;

  try {
    await requireAdmin();
    const order = await getOrderAdmin(id);
    return NextResponse.json(order, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
