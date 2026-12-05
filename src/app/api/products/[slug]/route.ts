import { NextResponse } from "next/server";
import { getProductBySlug } from "@/server/services/catalog";
import { resolveLocaleFromSearchParams } from "@/server/http/locale";

/**
 * `GET /api/products/[slug]?locale=`
 *
 * Lecture publique. Retourne 404 si le produit n'existe pas OU est archivé
 * (jamais exposé publiquement).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<NextResponse> {
  const { slug } = await params;
  const { searchParams } = new URL(request.url);
  const locale = resolveLocaleFromSearchParams(searchParams);

  const product = await getProductBySlug(locale, slug);
  if (!product) {
    return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });
  }

  return NextResponse.json(product, { status: 200 });
}
