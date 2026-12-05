import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { routing } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/seo";

/**
 * Sitemap dynamique (convention Next.js `src/app/sitemap.ts`, servi sur
 * `/sitemap.xml`). Couvre uniquement le storefront public : pages
 * statiques + produits actifs + collections, dans les deux locales.
 *
 * Exclut explicitement `/admin/**`, `/compte/**` et `/checkout/**` (pages
 * privées/transactionnelles, jamais indexables — cf. `robots.ts` et les
 * `metadata.robots` dédiés sur ces pages).
 *
 * Accès direct à Prisma (Server Component / Route Handler côté serveur) :
 * pas de round-trip HTTP interne, cohérent avec `catalog.ts`.
 */

// Refresh catalog discovery without freezing entries until the next deployment.
export const revalidate = 3600;

const STATIC_PATHS = [
  "/",
  "/le-club",
  "/nos-partenaires",
  "/contact",
  "/cgv",
  "/retractation",
  "/cookies",
  "/livraison-retours",
  "/mentions-legales",
  "/politique-de-confidentialite",
];

function localizedEntries(
  pathname: string,
  lastModified: Date | undefined,
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"],
  priority: number,
): MetadataRoute.Sitemap {
  const languages: Record<string, string> = {};
  for (const locale of routing.locales) {
    languages[locale] = absoluteUrl(pathname, locale);
  }

  languages["x-default"] = absoluteUrl(pathname, routing.defaultLocale);

  return routing.locales.map((locale) => ({
    url: absoluteUrl(pathname, locale),
    ...(lastModified ? { lastModified } : {}),
    changeFrequency,
    priority,
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries = STATIC_PATHS.flatMap((path) =>
    localizedEntries(
      path,
      undefined,
      path === "/" ? "daily" : "monthly",
      path === "/" ? 1 : 0.5,
    ),
  );

  const [products, collections] = await Promise.all([
    prisma.product.findMany({
      where: { status: "ACTIVE" },
      select: { slug: true, updatedAt: true },
    }),
    prisma.collection.findMany({
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const productEntries = products.flatMap((product) =>
    localizedEntries(
      `/produits/${product.slug}`,
      product.updatedAt,
      "weekly",
      0.8,
    ),
  );

  const collectionEntries = collections.flatMap((collection) =>
    localizedEntries(
      `/collections/${collection.slug}`,
      collection.updatedAt,
      "weekly",
      0.6,
    ),
  );

  return [...staticEntries, ...productEntries, ...collectionEntries];
}
