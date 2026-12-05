import { SOCIALS } from "@/lib/socials";
import type { ProductDetailDTO, ProductListItemDTO } from "@/server/dto/catalog";
import { absoluteUrl, SITE_NAME, SITE_URL } from "@/lib/seo";

/**
 * Générateurs de données structurées Schema.org (JSON-LD). Purement des
 * objets sérialisables — le rendu (`<script type="application/ld+json">`)
 * est fait par `<JsonLd />` (voir `src/components/seo/JsonLd.tsx`).
 *
 * Aucune dépendance à des données de démo : tout est dérivé des DTOs
 * catalogue existants, donc reste correct quel que soit le contenu réel du
 * catalogue en production.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JsonLdObject = Record<string, any>;

/** `Organization` — identité de la marque, à injecter une fois (layout racine ou Home). */
export function buildOrganizationJsonLd(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/brand/logo-wooka.png`,
    sameAs: SOCIALS.map((social) => social.href),
  };
}

/** `WebSite` — identité du site et lien vers son éditeur. */
export function buildWebsiteJsonLd(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    inLanguage: ["fr", "en"],
    publisher: { "@id": `${SITE_URL}/#organization` },
    name: SITE_NAME,
    url: SITE_URL,
  };
}

export interface BreadcrumbItem {
  name: string;
  pathname: string;
}

/** `BreadcrumbList` — fil d'ariane, `pathname` = route logique (ex: `/boutique`). */
export function buildBreadcrumbJsonLd(items: BreadcrumbItem[], locale: string): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.pathname, locale),
    })),
  };
}

/** `ItemList` — liste de produits d'une PLP/collection (page courante uniquement). */
export function buildItemListJsonLd(products: ProductListItemDTO[], locale: string): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(`/produits/${product.slug}`, locale),
      name: product.name,
    })),
  };
}

/** `Product` + `Offer[]` — une offre par variante (taille/couleur), prix et disponibilité réels. */
export function buildProductJsonLd(product: ProductDetailDTO, locale: string): JsonLdObject {
  const url = absoluteUrl(`/produits/${product.slug}`, locale);
  const images = product.images.map((image) => image.url);

  const offers = product.variants.map((variant) => ({
    "@type": "Offer",
    url,
    priceCurrency: variant.currency.toUpperCase(),
    price: (variant.priceCents / 100).toFixed(2),
    availability: variant.inStock
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    sku: variant.sku,
  }));

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    image: images.length > 0 ? images : undefined,
    sku: product.variants[0]?.sku,
    brand: { "@type": "Brand", name: SITE_NAME },
    url,
    offers: offers.length > 0 ? offers : undefined,
  };
}
