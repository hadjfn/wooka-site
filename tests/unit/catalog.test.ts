import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tests du service catalogue (listing produits/collections, détail par
 * slug, pagination/tri/filtres, gestion stock/rupture). Aucun appel réseau
 * réel : `$queryRaw`/`findMany`/`findUnique` sont mockés en mémoire.
 */

interface FakeVariant {
  id: string;
  productId: string;
  size: string;
  color: string;
  sku: string;
  priceCents: number;
  currency: string;
  stock: number;
}

interface FakeProduct {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  status: "ACTIVE" | "ARCHIVED" | "DRAFT";
  createdAt: Date;
}

let products: FakeProduct[];
let variants: FakeVariant[];
let collections: {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  createdAt: Date;
}[];
let productCollections: { productId: string; collectionId: string }[];

function productWithRelations(product: FakeProduct) {
  const pcs = productCollections.filter((pc) => pc.productId === product.id);
  return {
    ...product,
    variants: variants.filter((v) => v.productId === product.id),
    images: [],
    collections: pcs.map((pc) => ({
      collection: collections.find((c) => c.id === pc.collectionId)!,
    })),
  };
}

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
      // On simule uniquement les deux requêtes brutes utilisées par listProducts :
      // la sélection paginée d'ids, et le count total. On détecte laquelle via
      // le texte du template (présence de "COUNT").
      const rawText = strings.join("");
      const isCount = rawText.includes("COUNT(DISTINCT");

      // Filtrage naïf répliquant les conditions possibles passées par le service
      // (on reçoit les valeurs interpolées dans l'ordre, mais il est plus simple
      // de re-dériver les filtres depuis l'état de test global `lastFilters`).
      let filtered = products.filter(
        (p) =>
          p.status === "ACTIVE" && variants.some((v) => v.productId === p.id),
      );

      if (lastFilters.collectionSlug) {
        const col = collections.find(
          (c) => c.slug === lastFilters.collectionSlug,
        );
        const ids = col
          ? productCollections
              .filter((pc) => pc.collectionId === col.id)
              .map((pc) => pc.productId)
          : [];
        filtered = filtered.filter((p) => ids.includes(p.id));
      }
      if (lastFilters.size) {
        filtered = filtered.filter((p) =>
          variants.some(
            (v) => v.productId === p.id && v.size === lastFilters.size,
          ),
        );
      }
      if (lastFilters.color) {
        filtered = filtered.filter((p) =>
          variants.some(
            (v) => v.productId === p.id && v.color === lastFilters.color,
          ),
        );
      }
      if (lastFilters.minPriceCents !== undefined) {
        filtered = filtered.filter((p) =>
          variants.some(
            (v) =>
              v.productId === p.id &&
              v.priceCents >= lastFilters.minPriceCents!,
          ),
        );
      }
      if (lastFilters.maxPriceCents !== undefined) {
        filtered = filtered.filter((p) =>
          variants.some(
            (v) =>
              v.productId === p.id &&
              v.priceCents <= lastFilters.maxPriceCents!,
          ),
        );
      }

      if (isCount) {
        return [{ count: BigInt(filtered.length) }];
      }

      // Tri
      const sort = lastFilters.sort;
      const minPrice = (p: FakeProduct) =>
        Math.min(
          ...variants
            .filter((v) => v.productId === p.id)
            .map((v) => v.priceCents),
        );
      if (sort === "price_asc")
        filtered = [...filtered].sort((a, b) => minPrice(a) - minPrice(b));
      else if (sort === "price_desc")
        filtered = [...filtered].sort((a, b) => minPrice(b) - minPrice(a));
      else if (sort === "name_asc")
        filtered = [...filtered].sort((a, b) =>
          a.nameFr.localeCompare(b.nameFr),
        );
      else if (sort === "name_desc")
        filtered = [...filtered].sort((a, b) =>
          b.nameFr.localeCompare(a.nameFr),
        );
      else
        filtered = [...filtered].sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
        );

      const page = lastFilters.page ?? 1;
      const pageSize = lastFilters.pageSize ?? 12;
      const offset = (page - 1) * pageSize;
      const pageItems = filtered.slice(offset, offset + pageSize);
      return pageItems.map((p) => ({ id: p.id }));
    }),
    productVariant: {
      findMany: vi.fn(async () =>
        variants.map(({ size, color }) => ({ size, color })),
      ),
    },
    product: {
      findMany: vi.fn(
        async ({ where }: { where: { id: { in: string[] } } }) => {
          return where.id.in
            .map((id) =>
              productWithRelations(products.find((p) => p.id === id)!),
            )
            .filter(Boolean);
        },
      ),
      findUnique: vi.fn(async ({ where }: { where: { slug: string } }) => {
        const product = products.find((p) => p.slug === where.slug);
        return product ? productWithRelations(product) : null;
      }),
    },
    collection: {
      findMany: vi.fn(async () => collections),
      findUnique: vi.fn(async ({ where }: { where: { slug: string } }) => {
        const collection = collections.find((c) => c.slug === where.slug);
        if (!collection) return null;
        const pcs = productCollections.filter(
          (pc) => pc.collectionId === collection.id,
        );
        return {
          ...collection,
          products: pcs.map((pc) => ({
            product: productWithRelations(
              products.find((p) => p.id === pc.productId)!,
            ),
          })),
        };
      }),
    },
  },
}));

// Les filtres/tri/pagination demandés au dernier appel de listProducts (pour
// piloter le mock $queryRaw ci-dessus, qui n'a pas directement accès aux
// paramètres de haut niveau du service).
let lastFilters: {
  collectionSlug?: string;
  size?: string;
  color?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  sort?: string;
  page?: number;
  pageSize?: number;
} = {};

const {
  listProducts,
  getProductBySlug,
  listCollections,
  getCollectionBySlug,
  toVariantDTO,
  listProductFacets,
} = await import("@/server/services/catalog");

function makeProduct(
  overrides: Partial<FakeProduct> & { id: string; slug: string },
): FakeProduct {
  return {
    nameFr: "Produit FR",
    nameEn: "Product EN",
    descriptionFr: "Description FR",
    descriptionEn: "Description EN",
    status: "ACTIVE",
    createdAt: new Date("2026-01-01"),
    ...overrides,
  };
}

function makeVariant(
  overrides: Partial<FakeVariant> & { id: string; productId: string },
): FakeVariant {
  return {
    size: "M",
    color: "Noir",
    sku: `SKU-${overrides.id}`,
    priceCents: 3900,
    currency: "eur",
    stock: 10,
    ...overrides,
  };
}

beforeEach(() => {
  products = [];
  variants = [];
  collections = [];
  productCollections = [];
  lastFilters = {};
});

describe("listProducts — listing, filtres, tri, pagination", () => {
  it("liste uniquement les produits ACTIVE, jamais les ARCHIVED/DRAFT", async () => {
    products.push(makeProduct({ id: "p1", slug: "actif", status: "ACTIVE" }));
    products.push(
      makeProduct({ id: "p2", slug: "archive", status: "ARCHIVED" }),
    );
    variants.push(makeVariant({ id: "v1", productId: "p1" }));
    variants.push(makeVariant({ id: "v2", productId: "p2" }));

    const result = await listProducts("fr", {});

    expect(result.items).toHaveLength(1);
    expect(result.items[0].slug).toBe("actif");
  });

  it("applique le filtre collection", async () => {
    products.push(makeProduct({ id: "p1", slug: "a" }));
    products.push(makeProduct({ id: "p2", slug: "b" }));
    variants.push(makeVariant({ id: "v1", productId: "p1" }));
    variants.push(makeVariant({ id: "v2", productId: "p2" }));
    collections.push({
      id: "c1",
      slug: "maillots",
      nameFr: "Maillots",
      nameEn: "Jerseys",
      descriptionFr: null,
      descriptionEn: null,
      createdAt: new Date(),
    });
    productCollections.push({ productId: "p1", collectionId: "c1" });

    lastFilters = { collectionSlug: "maillots" };
    const result = await listProducts("fr", { collectionSlug: "maillots" });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].slug).toBe("a");
  });

  it("applique le filtre taille et couleur", async () => {
    products.push(makeProduct({ id: "p1", slug: "a" }));
    products.push(makeProduct({ id: "p2", slug: "b" }));
    variants.push(
      makeVariant({ id: "v1", productId: "p1", size: "L", color: "Rouge" }),
    );
    variants.push(
      makeVariant({ id: "v2", productId: "p2", size: "S", color: "Bleu" }),
    );

    lastFilters = { size: "L" };
    const bySizeResult = await listProducts("fr", { size: "L" });
    expect(bySizeResult.items.map((i) => i.slug)).toEqual(["a"]);

    lastFilters = { color: "Bleu" };
    const byColorResult = await listProducts("fr", { color: "Bleu" });
    expect(byColorResult.items.map((i) => i.slug)).toEqual(["b"]);
  });

  it("applique le filtre de prix min/max", async () => {
    products.push(makeProduct({ id: "p1", slug: "cheap" }));
    products.push(makeProduct({ id: "p2", slug: "expensive" }));
    variants.push(makeVariant({ id: "v1", productId: "p1", priceCents: 1000 }));
    variants.push(makeVariant({ id: "v2", productId: "p2", priceCents: 9000 }));

    lastFilters = { minPriceCents: 5000 };
    const result = await listProducts("fr", { minPriceCents: 5000 });
    expect(result.items.map((i) => i.slug)).toEqual(["expensive"]);
  });

  it("trie par prix croissant (price_asc)", async () => {
    products.push(makeProduct({ id: "p1", slug: "expensive" }));
    products.push(makeProduct({ id: "p2", slug: "cheap" }));
    variants.push(makeVariant({ id: "v1", productId: "p1", priceCents: 9000 }));
    variants.push(makeVariant({ id: "v2", productId: "p2", priceCents: 1000 }));

    lastFilters = { sort: "price_asc" };
    const result = await listProducts("fr", { sort: "price_asc" });
    expect(result.items.map((i) => i.slug)).toEqual(["cheap", "expensive"]);
  });

  it("pagine correctement (page 2, pageSize 1)", async () => {
    products.push(
      makeProduct({ id: "p1", slug: "a", createdAt: new Date("2026-01-03") }),
    );
    products.push(
      makeProduct({ id: "p2", slug: "b", createdAt: new Date("2026-01-02") }),
    );
    products.push(
      makeProduct({ id: "p3", slug: "c", createdAt: new Date("2026-01-01") }),
    );
    variants.push(makeVariant({ id: "v1", productId: "p1" }));
    variants.push(makeVariant({ id: "v2", productId: "p2" }));
    variants.push(makeVariant({ id: "v3", productId: "p3" }));

    lastFilters = { page: 2, pageSize: 1 };
    const result = await listProducts("fr", { page: 2, pageSize: 1 });

    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(1);
    expect(result.totalItems).toBe(3);
    expect(result.totalPages).toBe(3);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].slug).toBe("b"); // tri "newest" par défaut
  });

  it("retourne une liste vide (sans erreur) si aucun produit ne correspond", async () => {
    lastFilters = { collectionSlug: "inexistante" };
    const result = await listProducts("fr", { collectionSlug: "inexistante" });

    expect(result.items).toEqual([]);
    expect(result.totalItems).toBe(0);
    expect(result.totalPages).toBe(0);
  });

  it("résout le nom localisé selon la locale demandée (en)", async () => {
    products.push(
      makeProduct({
        id: "p1",
        slug: "a",
        nameFr: "Maillot Domicile",
        nameEn: "Home Jersey",
      }),
    );
    variants.push(makeVariant({ id: "v1", productId: "p1" }));

    const result = await listProducts("en", {});
    expect(result.items[0].name).toBe("Home Jersey");
  });
});

describe("getProductBySlug", () => {
  it("retourne le produit trouvé (statut ACTIVE)", async () => {
    products.push(makeProduct({ id: "p1", slug: "maillot-home" }));
    variants.push(makeVariant({ id: "v1", productId: "p1" }));

    const result = await getProductBySlug("fr", "maillot-home");

    expect(result).not.toBeNull();
    expect(result?.slug).toBe("maillot-home");
  });

  it("retourne null si le produit n'existe pas (404 côté route)", async () => {
    const result = await getProductBySlug("fr", "inexistant");
    expect(result).toBeNull();
  });

  it("retourne null si le produit existe mais est archivé (jamais exposé publiquement)", async () => {
    products.push(
      makeProduct({ id: "p1", slug: "archive", status: "ARCHIVED" }),
    );
    variants.push(makeVariant({ id: "v1", productId: "p1" }));

    const result = await getProductBySlug("fr", "archive");
    expect(result).toBeNull();
  });
});

describe("listCollections / getCollectionBySlug", () => {
  it("liste toutes les collections", async () => {
    collections.push({
      id: "c1",
      slug: "maillots",
      nameFr: "Maillots",
      nameEn: "Jerseys",
      descriptionFr: null,
      descriptionEn: null,
      createdAt: new Date(),
    });
    collections.push({
      id: "c2",
      slug: "hoodies",
      nameFr: "Hoodies",
      nameEn: "Hoodies",
      descriptionFr: null,
      descriptionEn: null,
      createdAt: new Date(),
    });

    const result = await listCollections("fr");
    expect(result).toHaveLength(2);
  });

  it("getCollectionBySlug retourne null si la collection n'existe pas", async () => {
    const result = await getCollectionBySlug("fr", "inexistante");
    expect(result).toBeNull();
  });

  it("getCollectionBySlug ne retourne que les produits ACTIVE de la collection", async () => {
    collections.push({
      id: "c1",
      slug: "maillots",
      nameFr: "Maillots",
      nameEn: "Jerseys",
      descriptionFr: null,
      descriptionEn: null,
      createdAt: new Date(),
    });
    products.push(makeProduct({ id: "p1", slug: "actif", status: "ACTIVE" }));
    products.push(
      makeProduct({ id: "p2", slug: "archive", status: "ARCHIVED" }),
    );
    variants.push(makeVariant({ id: "v1", productId: "p1" }));
    variants.push(makeVariant({ id: "v2", productId: "p2" }));
    productCollections.push({ productId: "p1", collectionId: "c1" });
    productCollections.push({ productId: "p2", collectionId: "c1" });

    const result = await getCollectionBySlug("fr", "maillots");
    expect(result?.products).toHaveLength(1);
    expect(result?.products[0].slug).toBe("actif");
  });
});

describe("toVariantDTO — statut de stock exposé au client", () => {
  it("inStock=false et lowStock=false quand stock=0 (rupture)", () => {
    const dto = toVariantDTO({
      id: "v1",
      productId: "p1",
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
      currency: "eur",
      stock: 0,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    expect(dto.inStock).toBe(false);
    expect(dto.lowStock).toBe(false);
  });

  it("inStock=true et lowStock=true quand le stock est faible (<=5, >0)", () => {
    const dto = toVariantDTO({
      id: "v1",
      productId: "p1",
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
      currency: "eur",
      stock: 3,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    expect(dto.inStock).toBe(true);
    expect(dto.lowStock).toBe(true);
  });

  it("inStock=true et lowStock=false quand le stock est confortable (>5)", () => {
    const dto = toVariantDTO({
      id: "v1",
      productId: "p1",
      size: "M",
      color: "Noir",
      sku: "SKU-1",
      priceCents: 3900,
      currency: "eur",
      stock: 25,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    expect(dto.inStock).toBe(true);
    expect(dto.lowStock).toBe(false);
  });
});

describe("catalogue : détails visibles et filtres réels", () => {
  it("annonce la rupture à partir du stock, même si le prix reste renseigné", async () => {
    products.push(
      makeProduct({ id: "p1", slug: "epuise" }),
      makeProduct({ id: "p2", slug: "disponible" }),
    );
    variants.push(
      makeVariant({ id: "v1", productId: "p1", stock: 0, priceCents: 5000 }),
      makeVariant({ id: "v2", productId: "p2", stock: 1, priceCents: 5000 }),
    );
    const result = await listProducts("fr");
    expect(result.items.find((item) => item.slug === "epuise")?.inStock).toBe(
      false,
    );
    expect(
      result.items.find((item) => item.slug === "disponible")?.inStock,
    ).toBe(true);
  });
  it("présente les tailles dans l’ordre vestimentaire", async () => {
    products.push(makeProduct({ id: "p1", slug: "maillot" }));
    for (const size of ["XL", "L", "XXL", "M", "XS", "S"])
      variants.push(makeVariant({ id: size, productId: "p1", size }));
    const product = await getProductBySlug("fr", "maillot");
    expect(product?.variants.map((variant) => variant.size)).toEqual([
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "XXL",
    ]);
  });
  it("crée les facettes à partir des variantes du catalogue actif et de la collection", async () => {
    variants.push(
      makeVariant({ id: "a", productId: "p1", size: "XXL", color: "Bordeaux" }),
      makeVariant({ id: "b", productId: "p1", size: "S", color: "Bordeaux" }),
    );
    const facets = await listProductFacets("maillots");
    expect(facets).toEqual({ sizes: ["S", "XXL"], colors: ["Bordeaux"] });
    const { prisma } = await import("@/lib/prisma");
    expect(prisma.productVariant.findMany).toHaveBeenLastCalledWith({
      where: {
        product: {
          status: "ACTIVE",
          collections: { some: { collection: { slug: "maillots" } } },
        },
      },
      select: { size: true, color: true },
      distinct: ["size", "color"],
    });
  });
});
