/**
 * DTOs exposés par le catalogue (frontière API — jamais les entités Prisma
 * directement). Les champs i18n (`nameFr`/`nameEn`) sont résolus ici en un
 * seul champ `name`/`description` selon la locale demandée.
 */

export const LOW_STOCK_THRESHOLD = 5;

export interface ProductImageDTO {
  id: string;
  url: string;
  alt: string | null;
  position: number;
}

export interface ProductVariantDTO {
  id: string;
  size: string;
  color: string;
  sku: string;
  priceCents: number;
  currency: string;
  stock: number;
  inStock: boolean;
  lowStock: boolean;
}

export interface CollectionSummaryDTO {
  slug: string;
  name: string;
}

export interface ProductListItemDTO {
  id: string;
  slug: string;
  name: string;
  thumbnail: ProductImageDTO | null;
  priceRangeCents: { min: number; max: number };
  inStock: boolean;
  currency: string;
  collections: CollectionSummaryDTO[];
}

export interface ProductDetailDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  images: ProductImageDTO[];
  variants: ProductVariantDTO[];
  collections: CollectionSummaryDTO[];
}

export interface CollectionDetailDTO {
  slug: string;
  name: string;
  description: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export type ProductSort =
  "newest" | "price_asc" | "price_desc" | "name_asc" | "name_desc";

export interface ProductListFilters {
  search?: string;
  collectionSlug?: string;
  size?: string;
  color?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}
