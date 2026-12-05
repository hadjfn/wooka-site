import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { ProductListItemDTO } from "@/server/dto/catalog";
import { formatPriceRange } from "@/lib/format";

/**
 * Card produit transverse (Home "vous aimerez aussi", PLP). Server Component
 * pur — le quick-add nécessitera un bouton client isolé si besoin plus tard,
 * volontairement absent ici pour garder le rendu de la grille en SSR pur et
 * rapide (le CTA principal reste la navigation vers la PDP).
 */
export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductListItemDTO;
  /** LCP : à activer uniquement pour les cartes visibles au premier écran (voir `ProductListingSection`). */
  priority?: boolean;
}) {
  const t = useTranslations("Shop");
  const locale = useLocale();
  const isOutOfStock = !product.inStock;

  return (
    <Link
      href={`/produits/${product.slug}`}
      className="group focus-visible:ring-primary focus-visible:ring-2 focus-visible:outline-none"
    >
      <div className="bg-surface-alt relative aspect-4/5 overflow-hidden">
        {product.thumbnail ? (
          <Image
            src={product.thumbnail.url}
            alt={product.thumbnail.alt ?? product.name}
            fill
            sizes="(min-width: 1024px) 25vw, 50vw"
            priority={priority}
            loading={priority ? undefined : "lazy"}
            className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
          />
        ) : null}
        {isOutOfStock && (
          <span className="bg-primary absolute top-2 left-2 px-2 py-1 text-xs font-semibold text-white uppercase">
            {t("badgeOutOfStock")}
          </span>
        )}
      </div>
      <p className="font-heading mt-3 text-sm font-semibold tracking-wide uppercase">
        {product.name}
      </p>
      <p className="text-foreground mt-1 text-sm">
        {formatPriceRange(
          product.priceRangeCents.min,
          product.priceRangeCents.max,
          product.currency,
          locale,
        )}
      </p>
    </Link>
  );
}
