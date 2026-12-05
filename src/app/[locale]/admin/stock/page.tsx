import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireAdminPage } from "@/server/http/page-guards";
import { getInventory } from "@/server/services/inventory";
import { StockAdjustmentForm } from "@/components/admin/StockAdjustmentForm";
import { LOW_STOCK_THRESHOLD } from "@/server/dto/catalog";

export const metadata: Metadata = {
  title: "Stock — Admin Wooka",
  robots: { index: false, follow: false },
};

export default async function StockPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; filter?: string; page?: string }>;
}) {
  await requireAdminPage();
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations({ locale, namespace: "Inventory" });
  const search = typeof query.q === "string" ? query.q.slice(0, 200) : "";
  const filter = ["low", "out"].includes(query.filter ?? "")
    ? query.filter!
    : "all";
  const inventory = await getInventory(search, filter, Number(query.page ?? 1));
  const pageHref = (page: number) =>
    `/admin/stock?${new URLSearchParams({ q: search, filter, page: String(page) })}`;
  return (
    <div className="min-w-0">
      <h1 className="font-heading text-3xl font-bold uppercase">
        {t("title")}
      </h1>
      <p className="text-foreground/70 mt-2 text-sm">{t("description")}</p>
      <div className="my-6 grid gap-4 sm:grid-cols-3">
        {(
          [
            ["units", inventory.units, "all"],
            ["low", inventory.low, "low"],
            ["out", inventory.out, "out"],
          ] as const
        ).map(([label, count, target]) => (
          <Link
            key={label}
            href={`/admin/stock?filter=${target}`}
            className="border-border hover:bg-surface-alt border p-5"
          >
            <span className="block text-sm">{t(label)}</span>
            <strong className="font-heading mt-2 block text-3xl">
              {count}
            </strong>
          </Link>
        ))}
      </div>
      <form key={`${search}-${filter}`} className="mb-6 flex flex-wrap gap-3">
        <input
          name="q"
          aria-label={t("search")}
          placeholder={t("search")}
          defaultValue={search}
          className="border-border min-w-0 flex-1 border p-3"
        />
        <select
          name="filter"
          aria-label={t("filter")}
          defaultValue={filter}
          className="border-border border p-3"
        >
          <option value="all">{t("all")}</option>
          <option value="low">{t("low")}</option>
          <option value="out">{t("out")}</option>
        </select>
        <button className="bg-primary px-5 py-3 text-white">
          {t("apply")}
        </button>
      </form>
      <p className="mb-3 text-sm">{t("results", { count: inventory.total })}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead>
            <tr className="border-border border-b">
              {["product", "variant", "available", "adjust"].map((key) => (
                <th key={key} scope="col" className="p-3">
                  {t(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {inventory.rows.map((row) => (
              <tr key={row.id} className="border-border border-b">
                <td className="p-3">
                  <Link
                    href={`/admin/produits/${row.productId}`}
                    className="font-semibold hover:underline"
                  >
                    {locale === "en" ? row.product.nameEn : row.product.nameFr}
                  </Link>
                  <span className="text-foreground/60 mt-1 block font-mono text-xs">
                    {row.sku}
                  </span>
                </td>
                <td className="p-3">
                  {row.size} / {row.color}
                </td>
                <td className="p-3">
                  <strong>{row.stock}</strong>
                  <span className="text-primary mt-1 block text-xs">
                    {row.stock === 0
                      ? t("out")
                      : row.stock <= LOW_STOCK_THRESHOLD
                        ? t("low")
                        : ""}
                  </span>
                </td>
                <td className="p-3">
                  <StockAdjustmentForm
                    key={`${row.id}-${row.stock}`}
                    id={row.id}
                    stock={row.stock}
                    sku={row.sku}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {inventory.rows.length === 0 && (
        <p className="border-border border p-8 text-center">{t("empty")}</p>
      )}
      <nav
        aria-label={t("pagination")}
        className="mt-5 flex items-center justify-between gap-3"
      >
        {inventory.page > 1 ? (
          <Link href={pageHref(inventory.page - 1)} className="underline">
            {t("previous")}
          </Link>
        ) : (
          <span />
        )}
        <span className="text-sm">
          {t("page", { page: inventory.page, pages: inventory.pages })}
        </span>
        {inventory.page < inventory.pages ? (
          <Link href={pageHref(inventory.page + 1)} className="underline">
            {t("next")}
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
