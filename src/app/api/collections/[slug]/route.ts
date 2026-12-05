import { NextResponse } from "next/server";
import { getCollectionBySlug } from "@/server/services/catalog";
import { resolveLocaleFromSearchParams } from "@/server/http/locale";

/** `GET /api/collections/[slug]?locale=` — lecture publique, produits actifs uniquement. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<NextResponse> {
  const { slug } = await params;
  const { searchParams } = new URL(request.url);
  const locale = resolveLocaleFromSearchParams(searchParams);

  const collection = await getCollectionBySlug(locale, slug);
  if (!collection) {
    return NextResponse.json({ error: "Collection introuvable." }, { status: 404 });
  }

  return NextResponse.json(collection, { status: 200 });
}
