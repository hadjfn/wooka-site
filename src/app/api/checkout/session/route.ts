import { LEGAL_VERSION, salesReady } from "@/lib/legal/config";
import { z } from "zod";
import { NextResponse } from "next/server";
import { createCheckoutSession } from "@/server/services/checkout";
import { toErrorResponse } from "@/server/http/error-response";
import { resolveLocaleFromSearchParams } from "@/server/http/locale";

/**
 * `POST /api/checkout/session?locale=`
 *
 * Construit une Stripe Checkout Session (mode "payment", one-time) à partir
 * du panier courant (cookie httpOnly signé) et retourne l'URL de
 * redirection Stripe Checkout.
 *
 * Body : acceptedTerms=true et termsVersion actuelle. Réponse 201 : `{ "url": string }`.
 * Le frontend doit rediriger le navigateur vers `url` (`window.location.href = url`).
 *
 * Erreurs : 400 (panier vide), 404 (aucun panier actif), 409 (stock
 * insuffisant sur au moins une ligne du panier).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const locale = resolveLocaleFromSearchParams(searchParams);

  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin)
      return NextResponse.json({ error: "Origine refusée." }, { status: 403 });
    const parsed = z
      .object({
        acceptedTerms: z.literal(true),
        termsVersion: z.literal(LEGAL_VERSION),
        shippingCountry: z
          .string()
          .trim()
          .regex(/^[A-Za-z]{2}$/, "Destination de livraison invalide.")
          .transform((value) => value.toUpperCase()),
      })
      .safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json(
        { error: "Veuillez accepter la version actuelle des CGV." },
        { status: 400 },
      );
    if (!salesReady())
      return NextResponse.json(
        { error: "Les ventes ne sont pas encore ouvertes." },
        { status: 503 },
      );
    const result = await createCheckoutSession(
      locale,
      parsed.data,
      parsed.data.shippingCountry,
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
