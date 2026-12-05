import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

/**
 * Tests du service catalogue admin (`admin-catalog.ts`) : CRUD produit,
 * variante, collection — création, édition, archivage — et validations
 * métier (prix positif, stock non négatif, slug/SKU uniques).
 */

interface FakeProduct {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  status: "ACTIVE" | "ARCHIVED";
}

interface FakeVariant {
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
}

interface FakeCollection {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
}

let products: FakeProduct[];
let variants: FakeVariant[];
let collections: FakeCollection[];
let productCollections: { productId: string; collectionId: string }[];
let idSeq = 0;

function uniqueError() {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
  });
}

function productWithRelations(product: FakeProduct) {
  return {
    ...product,
    variants: variants.filter((v) => v.productId === product.id),
    images: [] as unknown[],
    collections: productCollections
      .filter((pc) => pc.productId === product.id)
      .map((pc) => ({
        collection: collections.find((c) => c.id === pc.collectionId)!,
      })),
  };
}

vi.mock("@/lib/prisma", () => ({
  prisma: {
    product: {
      findMany: vi.fn(async () => products.map(productWithRelations)),
      count: vi.fn(async () => products.length),
      findUnique: vi.fn(
        async ({ where }: { where: { id?: string; slug?: string } }) => {
          const product = products.find((p) =>
            where.id ? p.id === where.id : p.slug === where.slug,
          );
          return product ? productWithRelations(product) : null;
        },
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        if (products.some((p) => p.slug === data.slug)) throw uniqueError();
        const product: FakeProduct = {
          id: `prod_${++idSeq}`,
          slug: data.slug as string,
          nameFr: data.nameFr as string,
          nameEn: data.nameEn as string,
          descriptionFr: (data.descriptionFr as string | null) ?? null,
          descriptionEn: (data.descriptionEn as string | null) ?? null,
          status: (data.status as "ACTIVE" | "ARCHIVED") ?? "ACTIVE",
        };
        products.push(product);
        return productWithRelations(product);
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const product = products.find((p) => p.id === where.id)!;
          if (data.nameFr !== undefined) product.nameFr = data.nameFr as string;
          if (data.nameEn !== undefined) product.nameEn = data.nameEn as string;
          if (data.status !== undefined)
            product.status = data.status as "ACTIVE" | "ARCHIVED";
          return product;
        },
      ),
    },
    productCollection: {
      deleteMany: vi.fn(async ({ where }: { where: { productId: string } }) => {
        productCollections = productCollections.filter(
          (pc) => pc.productId !== where.productId,
        );
      }),
      createMany: vi.fn(
        async ({
          data,
        }: {
          data: { productId: string; collectionId: string }[];
        }) => {
          productCollections.push(...data);
        },
      ),
    },
    productImage: {
      deleteMany: vi.fn(async () => {}),
      createMany: vi.fn(async () => {}),
    },
    productVariant: {
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; stock: number };
          data: { stock: number };
        }) => {
          const variant = variants.find(
            (v) => v.id === where.id && v.stock === where.stock,
          );
          if (!variant) return { count: 0 };
          variant.stock = data.stock;
          return { count: 1 };
        },
      ),
      findUnique: vi.fn(
        async ({ where }: { where: { id: string } }) =>
          variants.find((v) => v.id === where.id) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const key = `${data.productId}-${data.size}-${data.color}`;
        const skuTaken = variants.some((v) => v.sku === data.sku);
        const comboTaken = variants.some(
          (v) =>
            v.productId === data.productId &&
            v.size === data.size &&
            v.color === data.color,
        );
        if (skuTaken || comboTaken) throw uniqueError();
        void key;
        const variant: FakeVariant = {
          id: `var_${++idSeq}`,
          productId: data.productId as string,
          size: data.size as string,
          color: data.color as string,
          sku: data.sku as string,
          priceCents: data.priceCents as number,
          currency: (data.currency as string) ?? "eur",
          stock: (data.stock as number) ?? 0,
          stripeProductId: null,
          stripePriceId: null,
        };
        variants.push(variant);
        return variant;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const variant = variants.find((v) => v.id === where.id)!;
          const skuConflict =
            data.sku &&
            variants.some((v) => v.id !== where.id && v.sku === data.sku);
          if (skuConflict) throw uniqueError();
          if (data.size !== undefined) variant.size = data.size as string;
          if (data.color !== undefined) variant.color = data.color as string;
          if (data.sku !== undefined) variant.sku = data.sku as string;
          if (data.priceCents !== undefined)
            variant.priceCents = data.priceCents as number;
          if (data.currency !== undefined)
            variant.currency = data.currency as string;
          if (data.stock !== undefined) variant.stock = data.stock as number;
          return variant;
        },
      ),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const variant = variants.find((v) => v.id === where.id);
        if (!variant) throw new Error("not found");
        return variant;
      }),
    },
    collection: {
      findMany: vi.fn(
        async ({ where }: { where?: { slug?: { in: string[] } } } = {}) => {
          if (where?.slug)
            return collections.filter((c) => where.slug!.in.includes(c.slug));
          return collections;
        },
      ),
      findUnique: vi.fn(
        async ({ where }: { where: { id: string } }) =>
          collections.find((c) => c.id === where.id) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        if (collections.some((c) => c.slug === data.slug)) throw uniqueError();
        const collection: FakeCollection = {
          id: `col_${++idSeq}`,
          slug: data.slug as string,
          nameFr: data.nameFr as string,
          nameEn: data.nameEn as string,
          descriptionFr: (data.descriptionFr as string | null) ?? null,
          descriptionEn: (data.descriptionEn as string | null) ?? null,
        };
        collections.push(collection);
        return collection;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const collection = collections.find((c) => c.id === where.id)!;
          Object.assign(collection, data);
          return collection;
        },
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        collections = collections.filter((c) => c.id !== where.id);
      }),
    },
    $transaction: vi.fn(async (callback: (tx: unknown) => Promise<void>) => {
      const { prisma } = await import("@/lib/prisma");
      await callback(prisma);
    }),
  },
}));

vi.mock("@/server/services/stripe-sync", () => ({
  syncVariantToStripe: vi.fn(async () => {
    throw new Error("STRIPE_SECRET_KEY n'est pas configurée.");
  }),
}));

const {
  createProduct,
  updateProduct,
  archiveProduct,
  createVariant,
  updateVariant,
  adjustVariantStock,
  createCollection,
  updateCollection,
  deleteCollection,
} = await import("@/server/services/admin-catalog");
const { ConflictError, NotFoundError, ValidationError } =
  await import("@/server/errors");

beforeEach(() => {
  products = [];
  variants = [];
  collections = [];
  productCollections = [];
  idSeq = 0;
});

describe("createProduct", () => {
  it("crée un produit ACTIVE par défaut", async () => {
    const product = await createProduct({
      slug: "maillot-home",
      nameFr: "Maillot",
      nameEn: "Jersey",
    });
    expect(product.status).toBe("ACTIVE");
    expect(product.slug).toBe("maillot-home");
  });

  it("rejette un slug déjà utilisé (ConflictError → 409)", async () => {
    await createProduct({ slug: "dup", nameFr: "A", nameEn: "A" });
    await expect(
      createProduct({ slug: "dup", nameFr: "B", nameEn: "B" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("rejette si une collection indiquée est introuvable", async () => {
    await expect(
      createProduct({
        slug: "x",
        nameFr: "X",
        nameEn: "X",
        collectionSlugs: ["inexistante"],
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("updateProduct / archiveProduct", () => {
  it("édite le nom d'un produit existant", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "Ancien",
      nameEn: "Old",
    });
    const updated = await updateProduct(product.id, { nameFr: "Nouveau" });
    expect(updated.nameFr).toBe("Nouveau");
  });

  it("rejette la mise à jour d'un produit introuvable (404)", async () => {
    await expect(
      updateProduct("inexistant", { nameFr: "X" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("archive un produit (passage à ARCHIVED, soft-delete)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const archived = await archiveProduct(product.id);
    expect(archived.status).toBe("ARCHIVED");
  });

  it("rejette l'archivage d'un produit introuvable (404)", async () => {
    await expect(archiveProduct("inexistant")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("createVariant", () => {
  it("crée une variante avec les valeurs par défaut (currency=eur, stock=0)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const variant = await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
    });
    expect(variant.currency).toBe("eur");
    expect(variant.stock).toBe(0);
  });

  it("rejette un prix négatif ou nul (ValidationError)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    await expect(
      createVariant({
        productId: product.id,
        size: "M",
        color: "Noir",
        sku: "SKU-1",
        priceCents: 0,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejette la création sur un produit introuvable (404)", async () => {
    await expect(
      createVariant({
        productId: "inexistant",
        size: "M",
        color: "Noir",
        sku: "SKU-1",
        priceCents: 100,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejette un SKU déjà utilisé (ConflictError → 409)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-DUP",
      priceCents: 100,
    });
    await expect(
      createVariant({
        productId: product.id,
        size: "L",
        color: "Blanc",
        sku: "SKU-DUP",
        priceCents: 100,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("rejette une combinaison taille/couleur déjà existante pour le même produit (ConflictError)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 100,
    });
    await expect(
      createVariant({
        productId: product.id,
        size: "M",
        color: "Noir",
        sku: "SKU-2",
        priceCents: 100,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("updateVariant", () => {
  it("modifie le prix d'une variante non encore synchronisée avec Stripe (pas de tentative de sync)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const variant = await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
    });

    const updated = await updateVariant(variant.id, { priceCents: 4500 });

    expect(updated.priceCents).toBe(4500);
    expect(updated.stripeSyncPending).toBe(false);
  });

  it("marque stripeSyncPending=true si le prix change sur une variante déjà synchronisée et que Stripe échoue (best-effort, prix local quand même mis à jour)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const variant = await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
    });
    variants.find((v) => v.id === variant.id)!.stripePriceId = "price_existing";

    const updated = await updateVariant(variant.id, { priceCents: 5000 });

    expect(updated.priceCents).toBe(5000); // prix local mis à jour malgré l'échec Stripe
    expect(updated.stripeSyncPending).toBe(true);
  });

  it("rejette un prix négatif ou nul", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const variant = await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
    });
    await expect(
      updateVariant(variant.id, { priceCents: -1 }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejette la modification d'une variante introuvable (404)", async () => {
    await expect(
      updateVariant("inexistante", { priceCents: 100 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("adjustVariantStock", () => {
  it("refuse un inventaire périmé sans écraser une vente", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const variant = await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
      stock: 10,
    });
    variants.find((v) => v.id === variant.id)!.stock = 9;
    await expect(
      adjustVariantStock(variant.id, { stock: 20, expectedStock: 10 }),
    ).rejects.toThrow("Le stock a changé");
    expect(variants.find((v) => v.id === variant.id)!.stock).toBe(9);
  });

  it.each([1.5, NaN, Infinity, 2147483648])(
    "rejette une quantité invalide : %s",
    async (stock) => {
      await expect(
        adjustVariantStock("variant", { stock }),
      ).rejects.toBeInstanceOf(ValidationError);
    },
  );

  it("met à jour le stock d'une variante", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const variant = await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
      stock: 10,
    });

    const updated = await adjustVariantStock(variant.id, {
      stock: 25,
      reason: "Réassort",
    });

    expect(updated.stock).toBe(25);
  });

  it("rejette un stock négatif (ValidationError)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const variant = await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
    });
    await expect(
      adjustVariantStock(variant.id, { stock: -5 }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("permet de mettre le stock à 0 (rupture volontaire)", async () => {
    const product = await createProduct({
      slug: "p",
      nameFr: "A",
      nameEn: "A",
    });
    const variant = await createVariant({
      productId: product.id,
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
      stock: 5,
    });
    const updated = await adjustVariantStock(variant.id, { stock: 0 });
    expect(updated.stock).toBe(0);
  });

  it("rejette l'ajustement sur une variante introuvable (404)", async () => {
    await expect(
      adjustVariantStock("inexistante", { stock: 10 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("Collections — createCollection / updateCollection / deleteCollection", () => {
  it("crée une collection", async () => {
    const collection = await createCollection({
      slug: "maillots",
      nameFr: "Maillots",
      nameEn: "Jerseys",
    });
    expect(collection.slug).toBe("maillots");
  });

  it("rejette un slug de collection déjà utilisé (409)", async () => {
    await createCollection({ slug: "dup", nameFr: "A", nameEn: "A" });
    await expect(
      createCollection({ slug: "dup", nameFr: "B", nameEn: "B" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("édite une collection existante", async () => {
    const collection = await createCollection({
      slug: "c",
      nameFr: "Ancien",
      nameEn: "Old",
    });
    const updated = await updateCollection(collection.id, {
      nameFr: "Nouveau",
    });
    expect(updated.nameFr).toBe("Nouveau");
  });

  it("rejette l'édition d'une collection introuvable (404)", async () => {
    await expect(
      updateCollection("inexistante", { nameFr: "X" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("supprime une collection existante", async () => {
    const collection = await createCollection({
      slug: "c",
      nameFr: "A",
      nameEn: "A",
    });
    await deleteCollection(collection.id);
    expect(collections.find((c) => c.id === collection.id)).toBeUndefined();
  });

  it("rejette la suppression d'une collection introuvable (404)", async () => {
    await expect(deleteCollection("inexistante")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
