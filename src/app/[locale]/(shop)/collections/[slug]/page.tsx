import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCollectionBySlug } from "@/server/services/catalog";
import type { Locale } from "@/server/services/catalog";
import { Link } from "@/i18n/navigation";
import {
  ProductListingSection,
  type ShopSearchParams,
} from "@/components/shop/ProductListingSection";
import { buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildBreadcrumbJsonLd } from "@/lib/structured-data";

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<ShopSearchParams>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const resolvedLocale: Locale = locale === "en" ? "en" : "fr";
  const collection = await getCollectionBySlug(resolvedLocale, slug);
  if (!collection) return { title: "Wooka Esport" };
  return buildPageMetadata({
    title: collection.name,
    description: collection.description ?? undefined,
    pathname: `/collections/${slug}`,
    locale,
  });
}

export default async function CollectionPage({
  params,
  searchParams,
}: PageProps) {
  const { locale, slug } = await params;
  const resolvedLocale: Locale = locale === "en" ? "en" : "fr";
  const resolvedSearchParams = await searchParams;
  const t = await getTranslations({ locale, namespace: "Shop" });

  const collection = await getCollectionBySlug(resolvedLocale, slug);
  if (!collection) {
    notFound();
  }

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd(
          [
            { name: t("breadcrumbHome"), pathname: "/" },
            { name: t("breadcrumbShop"), pathname: "/boutique" },
            { name: collection.name, pathname: `/collections/${slug}` },
          ],
          locale,
        )}
      />
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <nav
          aria-label={t("breadcrumbLabel")}
          className="text-foreground/70 mb-4 flex flex-wrap gap-2 text-sm"
        >
          <Link href="/" className="hover:underline">
            {t("breadcrumbHome")}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/boutique" className="hover:underline">
            {t("breadcrumbShop")}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground">
            {collection.name}
          </span>
        </nav>
        <h1 className="font-heading text-3xl font-bold tracking-wide uppercase">
          {collection.name}
        </h1>
        {collection.description && (
          <p className="text-foreground mt-2 max-w-2xl text-base">
            {collection.description}
          </p>
        )}
      </div>

      <ProductListingSection
        locale={resolvedLocale}
        pathname={`/collections/${slug}`}
        collectionSlug={slug}
        searchParams={resolvedSearchParams}
      />
    </>
  );
}
