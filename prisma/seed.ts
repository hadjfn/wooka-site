/**
 * Seed de données factices réalistes pour Wooka Esport.
 * Idempotent : basé sur des `upsert` (slug/sku/email uniques), peut être
 * relancé sans dupliquer les données.
 *
 * Usage : npx tsx prisma/seed.ts
 *
 * ── Comptes de test (démo locale UNIQUEMENT — jamais en production) ──
 *   Admin  : admin@wooka.local  / admin123   (rôle ADMIN)
 *   Client : client@wooka.local / client123  (rôle CUSTOMER)
 * Ces identifiants sont documentés aussi dans le README.md (section
 * "Comptes de test"). Les mots de passe sont hashés via `hashPassword`
 * (bcryptjs, voir src/lib/password.ts) — jamais stockés en clair.
 */
import { loadEnvConfig } from "@next/env";
import { isLocalDevMode } from "../src/lib/dev-mode";
loadEnvConfig(process.cwd());
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

interface TestUserSeed {
  email: string;
  plainPassword: string;
  name: string;
  role: "ADMIN" | "CUSTOMER";
}

const testUsers: TestUserSeed[] = [
  {
    email: "admin@wooka.local",
    plainPassword: "admin123",
    name: "Admin Wooka",
    role: "ADMIN",
  },
  {
    email: "client@wooka.local",
    plainPassword: "client123",
    name: "Client Test",
    role: "CUSTOMER",
  },
];

function placeholderImage(label: string, index: number): string {
  const encoded = encodeURIComponent(label);
  return `https://placehold.co/800x800/1a1a1a/ffffff?text=${encoded}+${index}`;
}

interface VariantSeed {
  size: string;
  color: string;
  sku: string;
  priceCents: number;
  stock: number;
}

interface ProductSeed {
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  collections: string[];
  variants: VariantSeed[];
  /** Visuels réels servis depuis /public. À défaut, des placeholders sont générés. */
  images?: string[];
}

const products: ProductSeed[] = [
  {
    slug: "maillot-collector-2027",
    nameFr: "Maillot Collector Wooka Esport 2027",
    nameEn: "Wooka Esport 2027 Collector Jersey",
    descriptionFr:
      "Le tout premier maillot rouge de l'histoire de Wooka Esport, conçu avec Kappa France pour la saison 2027. Pièce exclusive développée pour répondre aux exigences du haut niveau, incluant un badge siliconé dédié à notre blason.",
    descriptionEn:
      "The very first red jersey in Wooka Esport's history, designed with Kappa France for the 2027 season. An exclusive piece built to meet the demands of high-level competition, featuring a silicone badge dedicated to our crest.",
    collections: ["maillots-collector"],
    variants: [
      { size: "XS", color: "Rouge", sku: "WK-JER27-XS-RG", priceCents: 4499, stock: 5 },
      { size: "S", color: "Rouge", sku: "WK-JER27-S-RG", priceCents: 4499, stock: 9 },
      { size: "M", color: "Rouge", sku: "WK-JER27-M-RG", priceCents: 4499, stock: 9 },
      { size: "L", color: "Rouge", sku: "WK-JER27-L-RG", priceCents: 4499, stock: 8 },
      { size: "XL", color: "Rouge", sku: "WK-JER27-XL-RG", priceCents: 4499, stock: 7 },
      { size: "2XL", color: "Rouge", sku: "WK-JER27-2XL-RG", priceCents: 4499, stock: 2 },
    ],
    images: [
      "/products/maillot-collector-2026/frontside.png",
      "/products/maillot-collector-2026/back.png",
      "/products/maillot-collector-2026/side.png",
      "/products/maillot-collector-2026/detail1.png",
      "/products/maillot-collector-2026/detail2.png",
      "/products/maillot-collector-2026/detail3.png",
      "/products/maillot-collector-2026/detail4.png",
    ],
  },
];

async function seedTestUsers(): Promise<void> {
  console.info("[seed] Création des comptes de test (admin + client)...");
  for (const testUser of testUsers) {
    const passwordHash = await hashPassword(testUser.plainPassword);
    await prisma.user.upsert({
      where: { email: testUser.email },
      create: {
        email: testUser.email,
        passwordHash,
        name: testUser.name,
        role: testUser.role,
      },
      update: {},
    });
  }
}

async function main() {
  if (!isLocalDevMode())
    throw new Error("Seed réservé à une base locale en WOOKA_DEV_MODE=true.");
  await seedTestUsers();

  console.info("[seed] Création des collections...");
  const collectionSeeds = [
    {
      slug: "maillots-collector",
      nameFr: "Maillots Collector",
      nameEn: "Collector Jerseys",
      descriptionFr:
        "Les maillots officiels et éditions collector de Wooka Esport.",
      descriptionEn:
        "Official jerseys and collector editions from Wooka Esport.",
    },
  ];

  const collectionsBySlug = new Map<string, { id: string }>();
  for (const seed of collectionSeeds) {
    const collection = await prisma.collection.upsert({
      where: { slug: seed.slug },
      create: seed,
      update: {},
    });
    collectionsBySlug.set(seed.slug, collection);
  }

  console.info("[seed] Création des produits et variantes...");
  for (const productSeed of products) {
    if (productSeed.slug === "maillot-collector-2027") {
      const legacyProduct = await prisma.product.findUnique({
        where: { slug: "maillot-collector-2026" },
        select: { id: true },
      });
      const currentProduct = await prisma.product.findUnique({
        where: { slug: productSeed.slug },
        select: { id: true },
      });
      if (legacyProduct && !currentProduct) {
        await prisma.product.update({
          where: { id: legacyProduct.id },
          data: { slug: productSeed.slug },
        });
      }
    }

    const product = await prisma.product.upsert({
      where: { slug: productSeed.slug },
      update: {
        nameFr: productSeed.nameFr,
        nameEn: productSeed.nameEn,
        descriptionFr: productSeed.descriptionFr,
        descriptionEn: productSeed.descriptionEn,
      },
      create: {
        slug: productSeed.slug,
        nameFr: productSeed.nameFr,
        nameEn: productSeed.nameEn,
        descriptionFr: productSeed.descriptionFr,
        descriptionEn: productSeed.descriptionEn,
        status: "ACTIVE",
        variants: { create: productSeed.variants },
        images: {
          create: (
            productSeed.images ??
            [0, 1].map((i) => placeholderImage(productSeed.nameFr, i + 1))
          ).map((url, index) => ({
            url,
            alt: productSeed.nameFr,
            position: index,
          })),
        },
      },
    });

    for (const variant of productSeed.variants) {
      await prisma.productVariant.upsert({
        where: {
          productId_size_color: {
            productId: product.id,
            size: variant.size,
            color: variant.color,
          },
        },
        update: {
          sku: variant.sku,
          priceCents: variant.priceCents,
          stock: variant.stock,
        },
        create: {
          productId: product.id,
          ...variant,
        },
      });
    }

    for (const collectionSlug of productSeed.collections) {
      const collection = collectionsBySlug.get(collectionSlug);
      if (!collection) continue;
      await prisma.productCollection.upsert({
        where: {
          productId_collectionId: {
            productId: product.id,
            collectionId: collection.id,
          },
        },
        update: {},
        create: { productId: product.id, collectionId: collection.id },
      });
    }

    await prisma.productImage.updateMany({
      where: { productId: product.id },
      data: { alt: productSeed.nameFr },
    });
  }

  console.info(
    `[seed] Terminé : ${products.length} produits, ${collectionSeeds.length} collections, ${testUsers.length} comptes de test.`,
  );
}

main()
  .catch((error) => {
    console.error("[seed] Échec du seed :", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
