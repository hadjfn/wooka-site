import { FlockingProvider } from "@/components/product/FlockingContext";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCachedProductBySlug } from "@/server/services/catalog-cache";
import type { Locale } from "@/server/services/catalog";
import { Link } from "@/i18n/navigation";
import { JerseyGallery } from "@/components/product/JerseyGallery";
import { MediaGallery } from "@/components/product/MediaGallery";
import { ProductVariantForm } from "@/components/product/ProductVariantForm";
import { AccordionInfo } from "@/components/product/AccordionInfo";
import { RecommendedProducts } from "@/components/product/RecommendedProducts";
import {
  buildPageMetadata,
  DEFAULT_OG_IMAGE,
  summarizeDescription,
} from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
} from "@/lib/structured-data";
import {
  COLLECTOR_JERSEY_SLUG,
  LEGACY_COLLECTOR_JERSEY_SLUG,
  isCollectorJerseySlug,
} from "@/lib/collector-jersey";
import { redirect } from "@/i18n/navigation";

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const resolvedLocale: Locale = locale === "en" ? "en" : "fr";

  const product = await getCachedProductBySlug(resolvedLocale, slug);
  if (!product) return { title: "Wooka Esport" };
  return buildPageMetadata({
    title: product.name,
    description: product.description
      ? summarizeDescription(product.description)
      : undefined,
    pathname: `/produits/${slug}`,
    locale,
    type: "website",
    images: [
      // Les réseaux recadrent les photos carrées : le maillot a sa couverture.
      ...(isCollectorJerseySlug(slug) ? [DEFAULT_OG_IMAGE] : []),
      ...product.images.map((image) => ({
        url: image.url,
        alt: image.alt ?? product.name,
        width: 1200,
        height: 1200,
      })),
    ],
  });
}

export default async function ProductPage({ params }: PageProps) {
  const { locale, slug } = await params;
  const resolvedLocale: Locale = locale === "en" ? "en" : "fr";
  const product = await getCachedProductBySlug(resolvedLocale, slug);
  const t = await getTranslations({ locale, namespace: "Product" });

  // During the data transition, the new URL routes to the legacy product.
  // Once its slug is updated, the legacy URL routes back to the 2027 URL.
  if (slug === COLLECTOR_JERSEY_SLUG && !product) {
    redirect({
      href: `/produits/${LEGACY_COLLECTOR_JERSEY_SLUG}`,
      locale: resolvedLocale,
    });
  }

  if (slug === LEGACY_COLLECTOR_JERSEY_SLUG && !product) {
    redirect({
      href: `/produits/${COLLECTOR_JERSEY_SLUG}`,
      locale: resolvedLocale,
    });
  }

  if (!product) {
    notFound();
  }

  return (
    <>
      <JsonLd data={buildProductJsonLd(product, resolvedLocale)} />
      <JsonLd
        data={buildBreadcrumbJsonLd(
          [
            { name: "Wooka Esport", pathname: "/" },
            { name: product.name, pathname: `/produits/${slug}` },
          ],
          locale,
        )}
      />
      <nav
        aria-label={t("breadcrumbLabel")}
        className="mx-auto max-w-7xl px-4 pt-6 text-sm sm:px-6 lg:px-8"
      >
        <ol className="text-foreground/70 flex flex-wrap gap-2">
          <li>
            <Link href="/" className="hover:underline">
              Wooka Esport
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            {product.name}
          </li>
        </ol>
      </nav>

      <FlockingProvider key={slug}>
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
          {isCollectorJerseySlug(slug) ? (
            <JerseyGallery images={product.images} productName={product.name} />
          ) : (
            <MediaGallery images={product.images} productName={product.name} />
          )}

          <div>
            <h1 className="font-heading text-3xl font-bold tracking-wide uppercase">
              {product.name}
            </h1>
            <div className="mt-6">
              <ProductVariantForm product={product} />
            </div>

            <AccordionInfo
              sections={[
                {
                  title: t("descriptionTitle"),
                  content: product.description ?? "",
                },
                {
                  title: t("materialTitle"),
                  content: isCollectorJerseySlug(slug) ? (
                    <>
                      <p>{t("jerseyMaterialText")}</p>
                      <p className="mt-2">{t("jerseyCareText")}</p>
                    </>
                  ) : (
                    t("materialText")
                  ),
                },
                {
                  title: t("shippingTitle"),
                  content: (
                    <>
                      <p>{t("shippingText")}</p>
                      <Link
                        href="/livraison-retours"
                        className="mt-3 inline-block underline"
                      >
                        {t("shippingTitle")}
                      </Link>
                    </>
                  ),
                },
              ]}
            />
          </div>
        </div>
      </FlockingProvider>
      <RecommendedProducts
        locale={resolvedLocale}
        collectionSlug={product.collections[0]?.slug}
        excludeSlug={product.slug}
      />
    </>
  );
}
