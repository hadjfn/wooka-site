import { NextResponse } from "next/server";
import { getOrderForUser } from "@/server/services/customer-orders";
import { requireUser } from "@/server/http/guards";
import { toErrorResponse } from "@/server/http/error-response";

/**
 * `GET /api/orders/[id]`
 *
 * Détail d'une commande — protection IDOR explicite : la requête est
 * scopée par `userId` de la session ET l'`id` de commande simultanément
 * (voir `getOrderForUser`). Une commande appartenant à un autre client (ou
 * une commande invité) renvoie 404, jamais 403 (ne confirme pas son
 * existence à un tiers).
 *
 * Auth requise : oui (CUSTOMER ou ADMIN).
 * Réponse 200 : `OrderDetailDTO`.
 * Erreurs : 401 (non connecté), 404 (commande introuvable ou appartenant à un autre compte).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;

  try {
    const user = await requireUser();
    const order = await getOrderForUser(user.id, id);
    return NextResponse.json(order, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
