import { Prisma, type ProductStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  LOW_STOCK_THRESHOLD,
  type PaginatedResult,
} from "@/server/dto/catalog";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import { syncVariantToStripe } from "@/server/services/stripe-sync";
import type {
  AdminCollectionDTO,
  AdminProductDetailDTO,
  AdminProductListItemDTO,
  AdminVariantDTO,
} from "@/server/dto/admin-catalog";
import type {
  Collection,
  Product,
  ProductImage,
  ProductVariant,
} from "@prisma/client";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function isUniqueConstraintError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function toVariantDTO(
  variant: ProductVariant,
  stripeSyncPending = false,
): AdminVariantDTO {
  return {
    id: variant.id,
    productId: variant.productId,
    size: variant.size,
    color: variant.color,
    sku: variant.sku,
    priceCents: variant.priceCents,
    currency: variant.currency,
    stock: variant.stock,
    stripeProductId: variant.stripeProductId,
    stripePriceId: variant.stripePriceId,
    stripeSyncPending,
  };
}

type ProductWithRelations = Product & {
  variants: ProductVariant[];
  images: ProductImage[];
  collections: { collection: { slug: string } }[];
};

function toDetailDTO(product: ProductWithRelations): AdminProductDetailDTO {
  return {
    id: product.id,
    slug: product.slug,
    nameFr: product.nameFr,
    nameEn: product.nameEn,
    descriptionFr: product.descriptionFr,
    descriptionEn: product.descriptionEn,
    status: product.status,
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      alt: image.alt,
      position: image.position,
    })),
    variants: product.variants.map((variant) => toVariantDTO(variant)),
    collectionSlugs: product.collections.map((pc) => pc.collection.slug),
  };
}

export interface AdminProductListFilters {
  search?: string;
  status?: ProductStatus;
  page?: number;
  pageSize?: number;
}

/** Liste paginée des produits (toutes statuts confondus), avec stock agrégé et alerte stock faible. */
export async function listProductsAdmin(
  filters: AdminProductListFilters = {},
): Promise<PaginatedResult<AdminProductListItemDTO>> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, filters.pageSize ?? DEFAULT_PAGE_SIZE),
  );

  const where: Prisma.ProductWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.search) {
    const search = filters.search.trim();
    if (search.length > 0) {
      where.OR = [
        { nameFr: { contains: search, mode: "insensitive" } },
        { nameEn: { contains: search, mode: "insensitive" } },
        {
          variants: {
            some: { sku: { contains: search, mode: "insensitive" } },
          },
        },
      ];
    }
  }

  const [products, totalItems] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        variants: true,
        images: { orderBy: { position: "asc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.product.count({ where }),
  ]);

  const items: AdminProductListItemDTO[] = products.map((product) => ({
    id: product.id,
    slug: product.slug,
    nameFr: product.nameFr,
    nameEn: product.nameEn,
    status: product.status,
    thumbnail: product.images[0]?.url ?? null,
    variantCount: product.variants.length,
    totalStock: product.variants.reduce(
      (sum, variant) => sum + variant.stock,
      0,
    ),
    hasLowStock: product.variants.some(
      (variant) => variant.stock <= LOW_STOCK_THRESHOLD,
    ),
  }));

  return {
    items,
    page,
    pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / pageSize),
  };
}

const productInclude = {
  variants: true,
  images: { orderBy: { position: "asc" as const } },
  collections: { include: { collection: true } },
} as const;

export async function getProductAdmin(
  productId: string,
): Promise<AdminProductDetailDTO> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: productInclude,
  });
  if (!product) throw new NotFoundError(`Produit introuvable : ${productId}`);
  return toDetailDTO(product);
}

export interface ProductImageInput {
  url: string;
  alt: string | null;
  position: number;
}

export interface CreateProductInput {
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr?: string | null;
  descriptionEn?: string | null;
  status?: ProductStatus;
  collectionSlugs?: string[];
  images?: ProductImageInput[];
}

/** Crée un produit (sans variante — ajoutées séparément via `createVariant`). */
export async function createProduct(
  input: CreateProductInput,
): Promise<AdminProductDetailDTO> {
  const collections =
    input.collectionSlugs && input.collectionSlugs.length > 0
      ? await prisma.collection.findMany({
          where: { slug: { in: input.collectionSlugs } },
        })
      : [];

  if (
    input.collectionSlugs &&
    collections.length !== input.collectionSlugs.length
  ) {
    throw new ValidationError(
      "Une ou plusieurs collections indiquées sont introuvables.",
    );
  }

  try {
    const product = await prisma.product.create({
      data: {
        slug: input.slug,
        nameFr: input.nameFr,
        nameEn: input.nameEn,
        descriptionFr: input.descriptionFr ?? null,
        descriptionEn: input.descriptionEn ?? null,
        status: input.status ?? "ACTIVE",
        images: input.images ? { create: input.images } : undefined,
        collections: {
          create: collections.map((c) => ({ collectionId: c.id })),
        },
      },
      include: productInclude,
    });
    return toDetailDTO(product);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError(
        `Le slug "${input.slug}" est déjà utilisé par un autre produit.`,
      );
    }
    throw error;
  }
}

export interface UpdateProductInput {
  nameFr?: string;
  nameEn?: string;
  descriptionFr?: string | null;
  descriptionEn?: string | null;
  status?: ProductStatus;
  collectionSlugs?: string[];
  images?: ProductImageInput[];
}

export async function updateProduct(
  productId: string,
  input: UpdateProductInput,
): Promise<AdminProductDetailDTO> {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
  });
  if (!existing) throw new NotFoundError(`Produit introuvable : ${productId}`);

  let collectionIds: string[] | undefined;
  if (input.collectionSlugs) {
    const collections = await prisma.collection.findMany({
      where: { slug: { in: input.collectionSlugs } },
    });
    if (collections.length !== input.collectionSlugs.length) {
      throw new ValidationError(
        "Une ou plusieurs collections indiquées sont introuvables.",
      );
    }
    collectionIds = collections.map((c) => c.id);
  }

  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id: productId },
      data: {
        nameFr: input.nameFr,
        nameEn: input.nameEn,
        descriptionFr: input.descriptionFr,
        descriptionEn: input.descriptionEn,
        status: input.status,
      },
    });

    if (collectionIds) {
      await tx.productCollection.deleteMany({ where: { productId } });
      await tx.productCollection.createMany({
        data: collectionIds.map((collectionId) => ({
          productId,
          collectionId,
        })),
      });
    }

    if (input.images) {
      await tx.productImage.deleteMany({ where: { productId } });
      await tx.productImage.createMany({
        data: input.images.map((image) => ({ ...image, productId })),
      });
    }
  });

  return getProductAdmin(productId);
}

/** Archive un produit (soft-delete : n'apparaît plus dans le catalogue public, historique conservé). */
export async function archiveProduct(
  productId: string,
): Promise<AdminProductDetailDTO> {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
  });
  if (!existing) throw new NotFoundError(`Produit introuvable : ${productId}`);

  await prisma.product.update({
    where: { id: productId },
    data: { status: "ARCHIVED" },
  });
  return getProductAdmin(productId);
}

export interface CreateVariantInput {
  productId: string;
  size: string;
  color: string;
  sku: string;
  priceCents: number;
  currency?: string;
  stock?: number;
}

/**
 * Crée une variante. Ne déclenche PAS de synchronisation Stripe immédiate
 * (cohérent avec la conception Phase 3 : la synchro se fait à la demande,
 * voir stripe-sync.ts — le premier checkout portant sur cette variante la
 * déclenchera via `ensureVariantStripePriceId`).
 */
export async function createVariant(
  input: CreateVariantInput,
): Promise<AdminVariantDTO> {
  if (input.priceCents <= 0) {
    throw new ValidationError("Le prix doit être strictement positif.");
  }

  const product = await prisma.product.findUnique({
    where: { id: input.productId },
  });
  if (!product)
    throw new NotFoundError(`Produit introuvable : ${input.productId}`);

  try {
    const variant = await prisma.productVariant.create({
      data: {
        productId: input.productId,
        size: input.size,
        color: input.color,
        sku: input.sku,
        priceCents: input.priceCents,
        currency: input.currency ?? "eur",
        stock: input.stock ?? 0,
      },
    });
    return toVariantDTO(variant);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError(
        `SKU déjà utilisé, ou combinaison taille/couleur déjà existante pour ce produit.`,
      );
    }
    throw error;
  }
}

export interface UpdateVariantInput {
  size?: string;
  color?: string;
  sku?: string;
  priceCents?: number;
  currency?: string;
}

/**
 * Modifie une variante. Toute modification de `priceCents`/`currency` sur
 * une variante DÉJÀ synchronisée avec Stripe (`stripePriceId` non nul)
 * déclenche `syncVariantToStripe` (archivage de l'ancien Price, création
 * d'un nouveau — voir stripe-sync.ts). Best-effort : si l'appel Stripe
 * échoue (ex. `STRIPE_SECRET_KEY` non configurée en dev), le prix local est
 * tout de même mis à jour et `stripeSyncPending: true` est renvoyé — le
 * prochain checkout portant sur cette variante redéclenchera la synchro
 * automatiquement (`ensureVariantStripePriceId`).
 */
export async function updateVariant(
  variantId: string,
  input: UpdateVariantInput,
): Promise<AdminVariantDTO> {
  if (input.priceCents !== undefined && input.priceCents <= 0) {
    throw new ValidationError("Le prix doit être strictement positif.");
  }

  const existing = await prisma.productVariant.findUnique({
    where: { id: variantId },
  });
  if (!existing) throw new NotFoundError(`Variante introuvable : ${variantId}`);

  const priceChanged =
    (input.priceCents !== undefined &&
      input.priceCents !== existing.priceCents) ||
    (input.currency !== undefined && input.currency !== existing.currency);

  let updated: ProductVariant;
  try {
    updated = await prisma.productVariant.update({
      where: { id: variantId },
      data: {
        size: input.size,
        color: input.color,
        sku: input.sku,
        priceCents: input.priceCents,
        currency: input.currency,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError(
        `SKU déjà utilisé, ou combinaison taille/couleur déjà existante pour ce produit.`,
      );
    }
    throw error;
  }

  let stripeSyncPending = false;
  if (priceChanged && updated.stripePriceId) {
    try {
      await syncVariantToStripe(variantId);
    } catch (error) {
      stripeSyncPending = true;
      logger.error(
        "Échec de la synchronisation Stripe suite à un changement de prix — synchro différée au prochain checkout.",
        {
          variantId,
          message: error instanceof Error ? error.message : String(error),
        },
      );
    }
  }

  const refreshed = await prisma.productVariant.findUniqueOrThrow({
    where: { id: variantId },
  });
  return toVariantDTO(refreshed, stripeSyncPending);
}

export interface AdjustVariantStockInput {
  stock: number;
  expectedStock?: number;
  reason?: string;
}

/**
 * Ajustement manuel de stock (back-office). Le motif n'est volontairement
 * PAS persisté en base (pas de table d'audit dédiée à ce stade — cf.
 * consigne "sans sur-ingénierie") : seulement loggé pour trace applicative.
 * Si un historique d'ajustement de stock devient un besoin produit réel,
 * il faudra introduire une table dédiée (`StockAdjustment`).
 */
export async function adjustVariantStock(
  variantId: string,
  input: AdjustVariantStockInput,
): Promise<AdminVariantDTO> {
  if (
    !Number.isInteger(input.stock) ||
    input.stock < 0 ||
    input.stock > 2147483647
  ) {
    throw new ValidationError("Le stock doit être un entier positif ou nul.");
  }

  const existing = await prisma.productVariant.findUnique({
    where: { id: variantId },
  });
  if (!existing) throw new NotFoundError(`Variante introuvable : ${variantId}`);

  // Compare-and-set: a payment or another administrator must not be overwritten.
  const expectedStock = input.expectedStock ?? existing.stock;
  const result = await prisma.productVariant.updateMany({
    where: { id: variantId, stock: expectedStock },
    data: { stock: input.stock },
  });
  if (result.count !== 1) {
    throw new ConflictError(
      "Le stock a changé. Rechargez la page avant de réessayer.",
    );
  }
  const updated = await prisma.productVariant.findUniqueOrThrow({
    where: { id: variantId },
  });

  logger.info("Ajustement manuel de stock.", {
    variantId,
    previousStock: existing.stock,
    newStock: input.stock,
    reason: input.reason ?? "non renseigné",
  });

  return toVariantDTO(updated);
}

function toCollectionDTO(collection: Collection): AdminCollectionDTO {
  return {
    id: collection.id,
    slug: collection.slug,
    nameFr: collection.nameFr,
    nameEn: collection.nameEn,
    descriptionFr: collection.descriptionFr,
    descriptionEn: collection.descriptionEn,
  };
}

export async function listCollectionsAdmin(): Promise<AdminCollectionDTO[]> {
  const collections = await prisma.collection.findMany({
    orderBy: { createdAt: "asc" },
  });
  return collections.map(toCollectionDTO);
}

export interface CollectionInput {
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr?: string | null;
  descriptionEn?: string | null;
}

export async function createCollection(
  input: CollectionInput,
): Promise<AdminCollectionDTO> {
  try {
    const collection = await prisma.collection.create({
      data: {
        slug: input.slug,
        nameFr: input.nameFr,
        nameEn: input.nameEn,
        descriptionFr: input.descriptionFr ?? null,
        descriptionEn: input.descriptionEn ?? null,
      },
    });
    return toCollectionDTO(collection);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError(
        `Le slug "${input.slug}" est déjà utilisé par une autre collection.`,
      );
    }
    throw error;
  }
}

export async function updateCollection(
  collectionId: string,
  input: Partial<CollectionInput>,
): Promise<AdminCollectionDTO> {
  const existing = await prisma.collection.findUnique({
    where: { id: collectionId },
  });
  if (!existing)
    throw new NotFoundError(`Collection introuvable : ${collectionId}`);

  const collection = await prisma.collection.update({
    where: { id: collectionId },
    data: input,
  });
  return toCollectionDTO(collection);
}

export async function deleteCollection(collectionId: string): Promise<void> {
  const existing = await prisma.collection.findUnique({
    where: { id: collectionId },
  });
  if (!existing)
    throw new NotFoundError(`Collection introuvable : ${collectionId}`);

  await prisma.collection.delete({ where: { id: collectionId } });
}
