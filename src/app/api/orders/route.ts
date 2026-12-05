import { NextResponse } from "next/server";
import { listOrdersForUser } from "@/server/services/customer-orders";
import { requireUser } from "@/server/http/guards";
import { toErrorResponse } from "@/server/http/error-response";

/**
 * `GET /api/orders`
 *
 * Historique des commandes de l'utilisateur CONNECTÉ uniquement (jamais un
 * paramètre `userId` accepté en query/body — le scoping vient exclusivement
 * de la session serveur).
 *
 * Auth requise : oui (CUSTOMER ou ADMIN).
 * Réponse 200 : `OrderSummaryDTO[]`.
 * Erreurs : 401 (non connecté).
 */
export async function GET(): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const orders = await listOrdersForUser(user.id);
    return NextResponse.json(orders, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
