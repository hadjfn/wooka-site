import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

/**
 * Fondations SEO partagées (URLs absolues, hreflang, Open Graph/Twitter par
 * défaut). Centralisé ici pour que chaque page publique compose sa
 * `Metadata` de façon cohérente sans dupliquer la logique de résolution
 * d'URL locale (routing next-intl, préfixe "as-needed" : `fr` sans préfixe,
 * `en` préfixé `/en`).
 *
 * `NEXT_PUBLIC_SITE_URL` (voir `.env.example`) est la source de vérité pour
 * toute URL absolue générée côté serveur (canonical, hreflang, OG, sitemap,
 * robots.txt). Fallback `http://localhost:3000` en dev si non défini.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export const SITE_NAME = "Wooka Esport";

export const TITLE_TEMPLATE = `%s — ${SITE_NAME}`;

const OG_LOCALE_MAP: Record<string, string> = { fr: "fr_FR", en: "en_US" };

/**
 * Image OG par défaut (couverture du maillot), servie par la convention
 * Next.js `src/app/opengraph-image.jpg` et utilisée pour toute page qui ne
 * fournit pas son propre visuel. Le bas gauche reste libre : X y pose le titre.
 */
export const DEFAULT_OG_IMAGE = {
  url: `${SITE_URL}/opengraph-image.jpg`,
  width: 1200,
  height: 630,
  alt: `Maillot collector ${SITE_NAME} 2027`,
};

/**
 * Reconstruit le chemin localisé d'une route "logique" (ex: `/boutique`,
 * `/produits/mon-slug`, `/` pour la home) selon la stratégie de préfixe
 * `as-needed` de `routing.ts` : la locale par défaut n'a jamais de préfixe,
 * les autres locales sont préfixées `/{locale}`.
 */
export function localizedPath(pathname: string, locale: string): string {
  const normalized = pathname === "/" ? "" : pathname;
  if (locale === routing.defaultLocale) {
    return normalized === "" ? "/" : normalized;
  }
  return `/${locale}${normalized}`;
}

/** URL absolue (avec domaine) d'une route logique pour une locale donnée. */
export function absoluteUrl(pathname: string, locale: string): string {
  return `${SITE_URL}${localizedPath(pathname, locale)}`;
}

/**
 * `alternates` (canonical + hreflang) pour une route logique donnée dans la
 * locale courante. `x-default` pointe vers la locale par défaut (fr), en
 * ligne avec les recommandations Google pour un site sans redirection
 * automatique basée sur la géolocalisation.
 */
export function buildAlternates(pathname: string, locale: string): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const loc of routing.locales) {
    languages[loc] = absoluteUrl(pathname, loc);
  }
  languages["x-default"] = absoluteUrl(pathname, routing.defaultLocale);

  return {
    canonical: absoluteUrl(pathname, locale),
    languages,
  };
}

export interface SeoImage {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

export interface PageMetadataInput {
  /**
   * Titre "court", spécifique à la page (ex: `"Boutique"`, nom du produit).
   * Utilisé tel quel pour `<title>` (le layout racine applique le template
   * `%s — Wooka Esport` automatiquement) et enrichi du nom de marque pour
   * l'aperçu Open Graph/Twitter, qui n'hérite d'aucun template.
   */
  title: string;
  description?: string;
  pathname: string;
  locale: string;
  type?: "website" | "article";
  images?: SeoImage[];
  /** Empêche l'indexation ET le partage riche (pages transactionnelles). */
  noindex?: boolean;
}

/**
 * Construit une `Metadata` Next.js complète (title/description, canonical,
 * hreflang, Open Graph, Twitter Card) pour une page publique. À composer
 * avec les champs spécifiques de la page (`generateMetadata` peut toujours
 * étendre l'objet retourné si besoin).
 */
export function buildPageMetadata({
  title,
  description,
  pathname,
  locale,
  type = "website",
  images,
  noindex = false,
}: PageMetadataInput): Metadata {
  const url = absoluteUrl(pathname, locale);
  const ogImages = images && images.length > 0 ? images : [DEFAULT_OG_IMAGE];
  const socialTitle = `${title} — ${SITE_NAME}`;

  const metadata: Metadata = {
    title,
    description,
    alternates: buildAlternates(pathname, locale),
    openGraph: {
      title: socialTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: OG_LOCALE_MAP[locale] ?? locale,
      type,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: ogImages.map((image) => image.url),
    },
  };

  if (noindex) {
    metadata.robots = { index: false, follow: false };
  }

  return metadata;
}

/** Keep search snippets readable without changing the full product copy. */
export function summarizeDescription(text: string, maxLength = 160): string {
  const plain = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (plain.length <= maxLength) return plain;
  const shortened = plain.slice(0, maxLength - 1);
  const boundary = shortened.lastIndexOf(" ");
  return `${shortened.slice(0, boundary > maxLength / 2 ? boundary : shortened.length).trimEnd()}…`;
}
