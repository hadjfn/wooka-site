import { getTranslations } from "next-intl/server";
import { listCachedProducts } from "@/server/services/catalog-cache";
import type { Locale } from "@/server/services/catalog";
import { ProductCard } from "@/components/product/ProductCard";

/**
 * Produits recommandés — heuristique simple : autres produits actifs de la
 * première collection du produit courant (pas de moteur de recommandation
 * dédié livré par le backend en Phase 3 — point à valider TL si un calcul
 * plus fin est attendu).
 */
export async function RecommendedProducts({
  locale,
  collectionSlug,
  excludeSlug,
}: {
  locale: Locale;
  collectionSlug: string | undefined;
  excludeSlug: string;
}) {
  const t = await getTranslations({ locale, namespace: "Product" });

  if (!collectionSlug) return null;

  const result = await listCachedProducts(locale, { collectionSlug, pageSize: 5 });
  const recommended = result.items.filter((item) => item.slug !== excludeSlug).slice(0, 4);

  if (recommended.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <h2 className="font-heading mb-8 text-2xl font-bold tracking-wide uppercase">{t("recommendedTitle")}</h2>
      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {recommended.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
