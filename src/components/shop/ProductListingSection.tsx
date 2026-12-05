import { getTranslations } from "next-intl/server";
import { listProducts, listProductFacets } from "@/server/services/catalog";
import type { Locale } from "@/server/services/catalog";
import type { ProductSort } from "@/server/dto/catalog";
import { ProductCard } from "@/components/product/ProductCard";
import { ShopFilters } from "@/components/shop/ShopFilters";
import { ActiveFilterChips } from "@/components/shop/ActiveFilterChips";
import { SortDropdown } from "@/components/shop/SortDropdown";
import { Pagination } from "@/components/shop/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { Link } from "@/i18n/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildItemListJsonLd } from "@/lib/structured-data";
import { parsePriceCents } from "@/lib/catalog-filters";

const VALID_SORTS = new Set<ProductSort>([
  "newest",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
]);

export interface ShopSearchParams {
  q?: string;
  size?: string;
  color?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  page?: string;
}

/**
 * Grille produits + filtres + tri + pagination, partagée entre `/boutique`
 * et `/collections/[slug]`. Server Component : appelle directement
 * `listProducts` (pas de fetch `/api/products` interne, cf. brief).
 */
export async function ProductListingSection({
  locale,
  pathname,
  collectionSlug,
  searchParams,
}: {
  locale: Locale;
  pathname: string;
  collectionSlug?: string;
  searchParams: ShopSearchParams;
}) {
  const t = await getTranslations({ locale, namespace: "Shop" });

  const sort = VALID_SORTS.has(searchParams.sort as ProductSort)
    ? (searchParams.sort as ProductSort)
    : "newest";
  const page = searchParams.page ? Number.parseInt(searchParams.page, 10) : 1;

  const [result, facets] = await Promise.all([
    listProducts(locale, {
      collectionSlug,
      search: typeof searchParams.q === "string" ? searchParams.q : undefined,
      size: searchParams.size,
      color: searchParams.color,
      minPriceCents: parsePriceCents(searchParams.minPrice),
      maxPriceCents: parsePriceCents(searchParams.maxPrice),
      sort,
      page: Number.isFinite(page) && page > 0 ? page : 1,
    }),
    listProductFacets(collectionSlug),
  ]);

  const resultsLabel =
    result.totalItems === 1
      ? t("resultsCount", { count: result.totalItems })
      : t("resultsCountPlural", { count: result.totalItems });

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
      {result.items.length > 0 && (
        <JsonLd data={buildItemListJsonLd(result.items, locale)} />
      )}
      <ShopFilters resultCount={result.totalItems} {...facets} />

      <div className="min-w-0 flex-1">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <p aria-live="polite" className="text-sm">
            {resultsLabel}
          </p>
          <SortDropdown currentSort={sort} />
        </div>

        <ActiveFilterChips />

        {result.items.length === 0 ? (
          <EmptyState
            title={t("emptyTitle")}
            action={
              <Link
                href={pathname}
                className="font-heading border-border hover:bg-surface-alt inline-flex items-center justify-center border px-6 py-3 text-sm font-semibold uppercase"
              >
                {t("emptyCta")}
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
            {result.items.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={index < 4}
              />
            ))}
          </div>
        )}

        <Pagination
          currentPage={result.page}
          totalPages={result.totalPages}
          pathname={pathname}
          searchParams={{
            q: searchParams.q,
            size: searchParams.size,
            color: searchParams.color,
            minPrice: searchParams.minPrice,
            maxPrice: searchParams.maxPrice,
            sort: searchParams.sort,
          }}
        />
      </div>
    </div>
  );
}
