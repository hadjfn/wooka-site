import { NextResponse } from "next/server";
import { getCurrentCart } from "@/server/services/cart";
import { EMPTY_CART } from "@/server/dto/cart";
import { toErrorResponse } from "@/server/http/error-response";

/**
 * `GET /api/cart`
 *
 * Lecture du panier courant (identifié via le cookie httpOnly signé
 * `wooka_cart`). Ne crée JAMAIS de panier ici (lecture pure) : retourne un
 * panier vide (id: null) si aucun cookie/panier n'existe encore — le panier
 * n'est créé qu'au premier ajout d'item (`POST /api/cart/items`).
 */
export async function GET(): Promise<NextResponse> {
  try {
    const cart = await getCurrentCart();
    return NextResponse.json(cart ?? { id: null, ...EMPTY_CART }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
