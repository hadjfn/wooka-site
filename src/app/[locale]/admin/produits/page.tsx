import { requireAdminPage } from "@/server/http/page-guards";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ProductStatus } from "@prisma/client";
import { Link } from "@/i18n/navigation";
import { listProductsAdmin } from "@/server/services/admin-catalog";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { ProductsTable } from "@/components/admin/ProductsTable";

export const metadata: Metadata = {
  title: "Produits — Admin Wooka",
  robots: { index: false, follow: false },
};

function parseStatus(value: string | undefined): ProductStatus | undefined {
  return value === "ACTIVE" || value === "ARCHIVED" ? value : undefined;
}

export default async function AdminProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ search?: string; status?: string; page?: string }>;
}) {
  const { locale } = await params;
  await requireAdminPage(locale);
  const { search, status, page } = await searchParams;
  const t = await getTranslations({ locale, namespace: "Admin" });

  const pageNumber = page ? Number.parseInt(page, 10) : 1;
  const result = await listProductsAdmin({
    search,
    status: parseStatus(status),
    page: Number.isFinite(pageNumber) ? pageNumber : 1,
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <AutoFocusHeading className="font-heading text-3xl font-bold tracking-wide uppercase">
          {t("productsTitle")}
        </AutoFocusHeading>
        <Link href="/admin/produits/nouveau">
          <Button variant="primary">{t("productsNew")}</Button>
        </Link>
      </div>

      <form method="get" className="mt-6 flex flex-wrap items-end gap-4">
        <div>
          <label
            htmlFor="products-search"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("productsSearchLabel")}
          </label>
          <input
            id="products-search"
            name="search"
            defaultValue={search ?? ""}
            placeholder={t("productsSearchPlaceholder")}
            className="border-border focus-visible:ring-primary h-10 border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="products-status"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("productsStatusLabel")}
          </label>
          <select
            id="products-status"
            name="status"
            defaultValue={status ?? ""}
            className="border-border focus-visible:ring-primary h-10 border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="">{t("productsStatusAll")}</option>
            <option value="ACTIVE">{t("productsStatusActive")}</option>
            <option value="ARCHIVED">{t("productsStatusArchived")}</option>
          </select>
        </div>
        <Button type="submit" variant="secondary">
          {t("productsFilter")}
        </Button>
      </form>

      <div className="mt-8">
        {result.items.length === 0 && (
          <EmptyState
            title={t("productsEmptyTitle")}
            action={
              <Link href="/admin/produits/nouveau">
                <Button variant="primary">{t("productsEmptyCta")}</Button>
              </Link>
            }
          />
        )}

        {result.items.length > 0 && <ProductsTable items={result.items} />}

        {result.totalPages > 1 && (
          <nav
            aria-label={t("productsTitle")}
            className="mt-6 flex items-center justify-between text-sm"
          >
            <Link
              aria-disabled={result.page <= 1}
              href={{
                pathname: "/admin/produits",
                query: { search, status, page: String(result.page - 1) },
              }}
              className={
                result.page <= 1
                  ? "pointer-events-none opacity-40"
                  : "underline-offset-2 hover:underline"
              }
            >
              {t("paginationPrev")}
            </Link>
            <span>
              {t("paginationPage", {
                page: result.page,
                totalPages: result.totalPages,
              })}
            </span>
            <Link
              aria-disabled={result.page >= result.totalPages}
              href={{
                pathname: "/admin/produits",
                query: { search, status, page: String(result.page + 1) },
              }}
              className={
                result.page >= result.totalPages
                  ? "pointer-events-none opacity-40"
                  : "underline-offset-2 hover:underline"
              }
            >
              {t("paginationNext")}
            </Link>
          </nav>
        )}
      </div>
    </div>
  );
}
