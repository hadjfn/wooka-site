import { revalidateTag, unstable_cache } from "next/cache";
import { logger } from "@/lib/logger";
import { getProductBySlug, listProducts } from "@/server/services/catalog";

const CATALOG_TAG = "catalog";

/**
 * Display-only copies of the catalog, so that pages don't wait for the
 * database (which sleeps when idle). Refreshed every minute and as soon as an
 * administrator or a paid order changes a product. The cart and the checkout
 * keep reading price and stock directly from the database.
 */
const options = { tags: [CATALOG_TAG], revalidate: 60 };

export const getCachedProductBySlug = unstable_cache(
  getProductBySlug,
  ["product-by-slug"],
  options,
);

export const listCachedProducts = unstable_cache(
  listProducts,
  ["product-list"],
  options,
);

/** Never fails: the change is already saved, and the copy expires by itself. */
export function refreshCatalogCache(): void {
  try {
    revalidateTag(CATALOG_TAG);
  } catch (error) {
    logger.warn("Cache du catalogue non rafraîchi.", {
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}
