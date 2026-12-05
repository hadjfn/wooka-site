import { NextResponse } from "next/server";
import { z } from "zod";
import { removeCartItem, updateCartItemQuantity } from "@/server/services/cart";
import { toErrorResponse } from "@/server/http/error-response";

const updateItemSchema = z.object({
  quantity: z.number().int().min(0).max(99),
});

/**
 * `PATCH /api/cart/items/[itemId]`
 *
 * Body : `{ "quantity": number }` — `quantity: 0` retire l'item du panier.
 * Vérifie que l'item appartient bien au panier courant (cookie) avant toute
 * modification (un visiteur ne peut modifier que SON panier).
 *
 * Réponse 200 : `CartDTO` à jour.
 * Erreurs : 400, 404 (item/panier introuvable), 409 (stock insuffisant).
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ itemId: string }> },
): Promise<NextResponse> {
  const { itemId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
  }

  const parsed = updateItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const cart = await updateCartItemQuantity({ itemId, quantity: parsed.data.quantity });
    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * `DELETE /api/cart/items/[itemId]`
 *
 * Retire l'item du panier courant. Réponse 200 : `CartDTO` à jour.
 * Erreurs : 404 (item/panier introuvable).
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ itemId: string }> },
): Promise<NextResponse> {
  const { itemId } = await params;

  try {
    const cart = await removeCartItem({ itemId });
    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
