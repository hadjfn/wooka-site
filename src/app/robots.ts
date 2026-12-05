import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { routing } from "@/i18n/routing";

/**
 * `robots.txt` dynamique (convention Next.js `src/app/robots.ts`). Autorise
 * le crawl du storefront public, bloque explicitement le back-office, le
 * compte client, le checkout et les routes API — en complément (jamais en
 * remplacement) des `metadata.robots = { index: false }` déjà posés sur ces
 * pages, qui restent nécessaires pour désindexer une page déjà découverte
 * par un moteur (`Disallow` empêche seulement le *crawl*, pas la
 * désindexation d'une URL déjà connue).
 */
const PRIVATE_SEGMENTS = ["admin", "compte", "checkout", "api"];

/**
 * Génère les préfixes `Disallow` pour chaque segment privé, dans les deux
 * formes d'URL possibles selon la stratégie de préfixe `as-needed` :
 * `fr` (défaut, non préfixée) et `en` (préfixée `/en`).
 */
function buildDisallowRules(): string[] {
  const nonDefaultLocales = routing.locales.filter((locale) => locale !== routing.defaultLocale);
  return PRIVATE_SEGMENTS.flatMap((segment) => [
    `/${segment}/`,
    ...nonDefaultLocales.map((locale) => `/${locale}/${segment}/`),
  ]);
}

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: buildDisallowRules(),
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
