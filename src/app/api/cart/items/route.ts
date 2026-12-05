import { NextResponse } from "next/server";
import { flockingSchema } from "@/lib/flocking";
import { z } from "zod";
import { addCartItem } from "@/server/services/cart";
import { toErrorResponse } from "@/server/http/error-response";

const addItemSchema = flockingSchema.extend({
  variantId: z.string().min(1),
  quantity: z.number().int().positive().max(99),
});

/**
 * `POST /api/cart/items`
 *
 * Body : `{ "variantId": string, "quantity": number }`
 * Crée le panier courant s'il n'existe pas encore (pose le cookie
 * httpOnly signé `wooka_cart`). Incrémente la quantité si la variante est
 * déjà présente dans le panier.
 *
 * Réponse 201 : `CartDTO` (panier complet à jour).
 * Erreurs : 400 (validation / body invalide), 404 (variante inconnue),
 * 409 (stock insuffisant).
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400 },
    );
  }

  const parsed = addItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const cart = await addCartItem(parsed.data);
    return NextResponse.json(cart, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
