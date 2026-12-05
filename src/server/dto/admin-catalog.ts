import type { ProductStatus } from "@prisma/client";

/**
 * DTOs back-office — exposent les deux locales (FR/EN) brutes pour édition,
 * contrairement aux DTOs publics (`src/server/dto/catalog.ts`) qui résolvent
 * déjà la locale demandée.
 */
export interface AdminVariantDTO {
  id: string;
  productId: string;
  size: string;
  color: string;
  sku: string;
  priceCents: number;
  currency: string;
  stock: number;
  stripeProductId: string | null;
  stripePriceId: string | null;
  /** `true` si une modification de prix vient d'être enregistrée mais que la
   * synchronisation Stripe correspondante a échoué (ex. clé non configurée
   * en dev) : le prochain checkout la redéclenchera automatiquement
   * (voir stripe-sync.ts), mais l'admin doit en être informé. */
  stripeSyncPending: boolean;
}

export interface AdminImageDTO {
  id: string;
  url: string;
  alt: string | null;
  position: number;
}

export interface AdminProductListItemDTO {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  status: ProductStatus;
  thumbnail: string | null;
  variantCount: number;
  totalStock: number;
  hasLowStock: boolean;
}

export interface AdminProductDetailDTO {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  status: ProductStatus;
  images: AdminImageDTO[];
  variants: AdminVariantDTO[];
  collectionSlugs: string[];
}

export interface AdminCollectionDTO {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
}
