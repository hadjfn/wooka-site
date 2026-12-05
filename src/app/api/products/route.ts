import { NextResponse } from "next/server";
import { listProducts } from "@/server/services/catalog";
import { resolveLocaleFromSearchParams } from "@/server/http/locale";
import type { ProductSort } from "@/server/dto/catalog";

const VALID_SORTS = new Set<ProductSort>([
  "newest",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
]);

function parseIntParam(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * `GET /api/products?collection=&size=&color=&minPrice=&maxPrice=&sort=&page=&pageSize=&locale=`
 *
 * Lecture publique, aucune authentification requise. Pagination classique
 * numérotée (décision Team Leader) — pas d'infinite scroll.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const locale = resolveLocaleFromSearchParams(searchParams);

  const sortParam = searchParams.get("sort");
  const sort = VALID_SORTS.has(sortParam as ProductSort)
    ? (sortParam as ProductSort)
    : undefined;

  const result = await listProducts(locale, {
    search: searchParams.get("q")?.slice(0, 200),
    collectionSlug: searchParams.get("collection") ?? undefined,
    size: searchParams.get("size") ?? undefined,
    color: searchParams.get("color") ?? undefined,
    minPriceCents: parseIntParam(searchParams.get("minPrice")),
    maxPriceCents: parseIntParam(searchParams.get("maxPrice")),
    sort,
    page: parseIntParam(searchParams.get("page")),
    pageSize: parseIntParam(searchParams.get("pageSize")),
  });

  return NextResponse.json(result, { status: 200 });
}
