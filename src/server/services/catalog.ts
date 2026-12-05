import {
  Prisma,
  type Product,
  type ProductImage,
  type ProductVariant,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { compareSizes } from "@/lib/catalog-filters";
import {
  LOW_STOCK_THRESHOLD,
  type CollectionDetailDTO,
  type CollectionSummaryDTO,
  type PaginatedResult,
  type ProductDetailDTO,
  type ProductListFilters,
  type ProductListItemDTO,
  type ProductVariantDTO,
} from "@/server/dto/catalog";

export type Locale = "fr" | "en";

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 48;

function resolveName(locale: Locale, nameFr: string, nameEn: string): string {
  return locale === "en" ? nameEn : nameFr;
}

function resolveDescription(
  locale: Locale,
  descriptionFr: string | null,
  descriptionEn: string | null,
): string | null {
  return locale === "en" ? descriptionEn : descriptionFr;
}

function toVariantDTO(variant: ProductVariant): ProductVariantDTO {
  return {
    id: variant.id,
    size: variant.size,
    color: variant.color,
    sku: variant.sku,
    priceCents: variant.priceCents,
    currency: variant.currency,
    stock: variant.stock,
    inStock: variant.stock > 0,
    lowStock: variant.stock > 0 && variant.stock <= LOW_STOCK_THRESHOLD,
  };
}

function toCollectionSummaryDTO(
  locale: Locale,
  collection: { slug: string; nameFr: string; nameEn: string },
): CollectionSummaryDTO {
  return {
    slug: collection.slug,
    name: resolveName(locale, collection.nameFr, collection.nameEn),
  };
}

/**
 * Liste paginée des produits actifs, avec filtres taille/couleur/prix/collection
 * et tri. Pagination classique numérotée (décision Team Leader), pas
 * d'infinite scroll.
 *
 * Implémentation en 2 requêtes brutes SQL (ids paginés + count total) car le
 * tri par prix se fait sur MIN(variant.priceCents), une agrégation que
 * Prisma ne sait pas exprimer nativement dans `orderBy` sur une relation.
 * Les lignes sont ensuite re-fetchées via Prisma (`findMany` + `include`)
 * pour bénéficier du typage et du mapping DTO habituel.
 */
export async function listProducts(
  locale: Locale,
  filters: ProductListFilters = {},
): Promise<PaginatedResult<ProductListItemDTO>> {
  const page =
    Number.isSafeInteger(filters.page) && (filters.page ?? 0) > 0
      ? filters.page!
      : 1;
  const pageSize =
    Number.isSafeInteger(filters.pageSize) && (filters.pageSize ?? 0) > 0
      ? Math.min(MAX_PAGE_SIZE, filters.pageSize!)
      : DEFAULT_PAGE_SIZE;
  const offset = (page - 1) * pageSize;

  const conditions: Prisma.Sql[] = [Prisma.sql`p.status = 'ACTIVE'`];

  if (filters.search?.trim()) {
    const query = filters.search.trim().slice(0, 200);
    conditions.push(Prisma.sql`(
      POSITION(LOWER(${query}) IN LOWER(p."nameFr")) > 0
      OR POSITION(LOWER(${query}) IN LOWER(p."nameEn")) > 0
      OR EXISTS (SELECT 1 FROM product_variants sv WHERE sv."productId" = p.id AND POSITION(LOWER(${query}) IN LOWER(sv.sku)) > 0)
    )`);
  }

  if (filters.collectionSlug) {
    conditions.push(Prisma.sql`
      EXISTS (
        SELECT 1 FROM product_collections pc
        JOIN collections c ON c.id = pc."collectionId"
        WHERE pc."productId" = p.id AND c.slug = ${filters.collectionSlug}
      )
    `);
  }

  if (filters.size) {
    conditions.push(Prisma.sql`
      v.size = ${filters.size}
    `);
  }

  if (filters.color) {
    conditions.push(Prisma.sql`
      v.color = ${filters.color}
    `);
  }

  if (filters.minPriceCents !== undefined) {
    conditions.push(Prisma.sql`
      v."priceCents" >= ${filters.minPriceCents}
    `);
  }

  if (filters.maxPriceCents !== undefined) {
    conditions.push(Prisma.sql`
      v."priceCents" <= ${filters.maxPriceCents}
    `);
  }

  const whereClause = Prisma.join(conditions, " AND ");

  const orderByClause = (() => {
    switch (filters.sort) {
      case "price_asc":
        return Prisma.sql`MIN(v."priceCents") ASC`;
      case "price_desc":
        return Prisma.sql`MIN(v."priceCents") DESC`;
      case "name_asc":
        return locale === "en"
          ? Prisma.sql`p."nameEn" ASC`
          : Prisma.sql`p."nameFr" ASC`;
      case "name_desc":
        return locale === "en"
          ? Prisma.sql`p."nameEn" DESC`
          : Prisma.sql`p."nameFr" DESC`;
      case "newest":
      default:
        return Prisma.sql`p."createdAt" DESC`;
    }
  })();

  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT p.id
    FROM products p
    JOIN product_variants v ON v."productId" = p.id
    WHERE ${whereClause}
    GROUP BY p.id
    ORDER BY ${orderByClause}, p.id ASC
    LIMIT ${pageSize} OFFSET ${offset}
  `;

  const countRows = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(DISTINCT p.id) as count
    FROM products p
    JOIN product_variants v ON v."productId" = p.id
    WHERE ${whereClause}
  `;
  const totalItems = Number(countRows[0]?.count ?? BigInt(0));

  const ids = rows.map((row) => row.id);
  if (ids.length === 0) {
    return {
      items: [],
      page,
      pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
    };
  }

  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    include: {
      variants: true,
      images: { orderBy: { position: "asc" }, take: 1 },
      collections: { include: { collection: true } },
    },
  });

  // Prisma ne préserve pas l'ordre de `id: { in: ids }` : on ré-ordonne
  // manuellement selon l'ordre retourné par la requête paginée/triée.
  const productsById = new Map(
    products.map((product) => [product.id, product]),
  );
  const orderedProducts = ids
    .map((id) => productsById.get(id))
    .filter(
      (product): product is NonNullable<typeof product> =>
        product !== undefined,
    );

  const items = orderedProducts.map((product) =>
    toListItemDTO(locale, product),
  );

  return {
    items,
    page,
    pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / pageSize),
  };
}

type ProductWithRelations = Product & {
  variants: ProductVariant[];
  images: ProductImage[];
  collections: {
    collection: { slug: string; nameFr: string; nameEn: string };
  }[];
};

function toListItemDTO(
  locale: Locale,
  product: ProductWithRelations,
): ProductListItemDTO {
  const prices = product.variants.map((variant) => variant.priceCents);
  const thumbnail = product.images[0];

  return {
    id: product.id,
    slug: product.slug,
    name: resolveName(locale, product.nameFr, product.nameEn),
    thumbnail: thumbnail
      ? {
          id: thumbnail.id,
          url: thumbnail.url,
          alt: thumbnail.alt,
          position: thumbnail.position,
        }
      : null,
    priceRangeCents: {
      min: prices.length > 0 ? Math.min(...prices) : 0,
      max: prices.length > 0 ? Math.max(...prices) : 0,
    },
    inStock: product.variants.some((variant) => variant.stock > 0),
    currency: product.variants[0]?.currency ?? "eur",
    collections: product.collections.map((pc) =>
      toCollectionSummaryDTO(locale, pc.collection),
    ),
  };
}

/** Récupère un produit actif par son slug. Retourne `null` si absent ou archivé. */
export async function getProductBySlug(
  locale: Locale,
  slug: string,
): Promise<ProductDetailDTO | null> {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      variants: { orderBy: [{ size: "asc" }, { color: "asc" }] },
      images: { orderBy: { position: "asc" } },
      collections: { include: { collection: true } },
    },
  });

  if (!product || product.status !== "ACTIVE") {
    return null;
  }

  return {
    id: product.id,
    slug: product.slug,
    name: resolveName(locale, product.nameFr, product.nameEn),
    description: resolveDescription(
      locale,
      product.descriptionFr,
      product.descriptionEn,
    ),
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      alt: image.alt,
      position: image.position,
    })),
    variants: [...product.variants]
      .sort(
        (a, b) =>
          compareSizes(a.size, b.size) || a.color.localeCompare(b.color),
      )
      .map(toVariantDTO),
    collections: product.collections.map((pc) =>
      toCollectionSummaryDTO(locale, pc.collection),
    ),
  };
}

/** Liste toutes les collections (pas de pagination : nombre de collections toujours restreint). */
export async function listCollections(
  locale: Locale,
): Promise<CollectionDetailDTO[]> {
  const collections = await prisma.collection.findMany({
    orderBy: { createdAt: "asc" },
  });
  return collections.map((collection) => ({
    slug: collection.slug,
    name: resolveName(locale, collection.nameFr, collection.nameEn),
    description: resolveDescription(
      locale,
      collection.descriptionFr,
      collection.descriptionEn,
    ),
  }));
}

/** Récupère une collection par slug (avec ses produits actifs, non paginé). */
export async function getCollectionBySlug(
  locale: Locale,
  slug: string,
): Promise<(CollectionDetailDTO & { products: ProductListItemDTO[] }) | null> {
  const collection = await prisma.collection.findUnique({
    where: { slug },
    include: {
      products: {
        include: {
          product: {
            include: {
              variants: true,
              images: { orderBy: { position: "asc" }, take: 1 },
              collections: { include: { collection: true } },
            },
          },
        },
      },
    },
  });

  if (!collection) return null;

  const activeProducts = collection.products
    .map((pc) => pc.product)
    .filter((product) => product.status === "ACTIVE");

  return {
    slug: collection.slug,
    name: resolveName(locale, collection.nameFr, collection.nameEn),
    description: resolveDescription(
      locale,
      collection.descriptionFr,
      collection.descriptionEn,
    ),
    products: activeProducts.map((product) => toListItemDTO(locale, product)),
  };
}

export { toVariantDTO };

/** Available filter values come from active products in the current collection. */
export async function listProductFacets(
  collectionSlug?: string,
): Promise<{ sizes: string[]; colors: string[] }> {
  const variants = await prisma.productVariant.findMany({
    where: {
      product: {
        status: "ACTIVE",
        ...(collectionSlug
          ? { collections: { some: { collection: { slug: collectionSlug } } } }
          : {}),
      },
    },
    select: { size: true, color: true },
    distinct: ["size", "color"],
  });
  return {
    sizes: [...new Set(variants.map((variant) => variant.size))].sort(
      compareSizes,
    ),
    colors: [...new Set(variants.map((variant) => variant.color))].sort(
      (a, b) => a.localeCompare(b, "fr"),
    ),
  };
}
