/*
 * One-off, idempotent catalogue update for the public 2027 collector jersey.
 * Run only through `vercel env run --environment production` so the database
 * connection remains in Vercel and is never printed locally.
 */
const { PrismaClient } = require("@prisma/client");

const legacySlug = "maillot-collector-2026";
const currentSlug = "maillot-collector-2027";
const desiredVariants = [
  { size: "XS", stock: 5 },
  { size: "S", stock: 9 },
  { size: "M", stock: 9 },
  { size: "L", stock: 8 },
  { size: "XL", stock: 7 },
  { size: "2XL", stock: 2 },
];
const priceCents = 4499;
const color = "Rouge";
const productData = {
  slug: currentSlug,
  nameFr: "Maillot Collector Wooka Esport 2027",
  nameEn: "Wooka Esport 2027 Collector Jersey",
  descriptionFr:
    "Le tout premier maillot rouge de l'histoire de Wooka Esport, conçu avec Kappa France pour la saison 2027. Pièce exclusive développée pour répondre aux exigences du haut niveau, incluant un badge siliconé dédié à notre blason.",
  descriptionEn:
    "The very first red jersey in Wooka Esport's history, designed with Kappa France for the 2027 season. An exclusive piece built to meet the demands of high-level competition, featuring a silicone badge dedicated to our crest.",
};

async function main() {
  const apply = process.argv.includes("--apply");
  const prisma = new PrismaClient();
  try {
    const products = await prisma.product.findMany({
      where: { slug: { in: [legacySlug, currentSlug] } },
      select: { id: true, slug: true },
    });

    if (products.length !== 1) {
      throw new Error(
        "Expected exactly one current or legacy collector jersey before the season update.",
      );
    }

    const product = products[0];
    const variants = await prisma.productVariant.findMany({
      where: { productId: product.id },
      select: { id: true, size: true, color: true, priceCents: true, stock: true },
      orderBy: { size: "asc" },
    });
    const expectedKeys = new Set(desiredVariants.map((variant) => `${variant.size}:${color}`));
    const unexpected = variants.filter(
      (variant) => !expectedKeys.has(`${variant.size}:${variant.color}`),
    );
    if (unexpected.length) {
      throw new Error("Unexpected collector variants found; no catalogue data was changed.");
    }

    const currentSummary = variants
      .map((variant) => `${variant.size} ${variant.priceCents}c / ${variant.stock}`)
      .join(", ");
    console.log(`Current collector variants: ${currentSummary || "none"}.`);
    console.log(
      `Planned 2027 catalogue: €${(priceCents / 100).toFixed(2)} — ${desiredVariants.map((variant) => `${variant.size} ${variant.stock}`).join(", ")}.`,
    );
    if (!apply) {
      console.log("Dry run complete. Re-run with --apply to update the production catalogue.");
      return;
    }

    const imageCount = await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: product.id },
        data: productData,
      });
      for (const variant of desiredVariants) {
        const existing = variants.find(
          (current) => current.size === variant.size && current.color === color,
        );
        if (existing) {
          await tx.productVariant.update({
            where: { id: existing.id },
            data: { priceCents, stock: variant.stock },
          });
        } else {
          await tx.productVariant.create({
            data: {
              productId: product.id,
              size: variant.size,
              color,
              sku: `WK-JER27-${variant.size}-RG`,
              priceCents,
              stock: variant.stock,
            },
          });
        }
      }
      const images = await tx.productImage.updateMany({
        where: { productId: product.id },
        data: { alt: productData.nameFr },
      });
      return images.count;
    });

    console.log(`Collector 2027 updated (${imageCount} image alt texts refreshed).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
