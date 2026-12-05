import { requireAdminPage } from "@/server/http/page-guards";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { OrderStatus } from "@prisma/client";
import { Link } from "@/i18n/navigation";
import { listOrdersAdmin } from "@/server/services/admin-orders";
import { formatPriceCents } from "@/lib/format";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { OrderStatusBadge } from "@/components/account/OrderStatusBadge";

export const metadata: Metadata = {
  title: "Commandes — Admin Wooka",
  robots: { index: false, follow: false },
};

const VALID_STATUSES: OrderStatus[] = [
  "PENDING",
  "PAID",
  "FAILED",
  "CANCELLED",
  "SHIPPED",
  "DELIVERED",
  "REFUNDED",
];

function parseStatus(value: string | undefined): OrderStatus | undefined {
  return VALID_STATUSES.includes(value as OrderStatus)
    ? (value as OrderStatus)
    : undefined;
}

export default async function AdminOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    search?: string;
    status?: string;
    needsStockReview?: string;
    page?: string;
  }>;
}) {
  const { locale } = await params;
  await requireAdminPage(locale);
  const { search, status, needsStockReview, page } = await searchParams;
  const t = await getTranslations({ locale, namespace: "Admin" });

  const pageNumber = page ? Number.parseInt(page, 10) : 1;
  const result = await listOrdersAdmin({
    search,
    status: parseStatus(status),
    needsStockReview: needsStockReview === "true" ? true : undefined,
    page: Number.isFinite(pageNumber) ? pageNumber : 1,
  });

  return (
    <div>
      <AutoFocusHeading className="font-heading text-3xl font-bold tracking-wide uppercase">
        {t("ordersTitle")}
      </AutoFocusHeading>

      <form method="get" className="mt-6 flex flex-wrap items-end gap-4">
        <div>
          <label
            htmlFor="orders-search"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("ordersSearchLabel")}
          </label>
          <input
            id="orders-search"
            name="search"
            defaultValue={search ?? ""}
            placeholder={t("ordersSearchPlaceholder")}
            className="border-border focus-visible:ring-primary h-10 border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="orders-status"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("ordersStatusLabel")}
          </label>
          <select
            id="orders-status"
            name="status"
            defaultValue={status ?? ""}
            className="border-border focus-visible:ring-primary h-10 border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="">{t("ordersStatusAll")}</option>
            {VALID_STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`status${value.charAt(0)}${value.slice(1).toLowerCase()}`)}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="needsStockReview"
            value="true"
            defaultChecked={needsStockReview === "true"}
          />
          {t("ordersNeedsStockReviewLabel")}
        </label>
        <Button type="submit" variant="secondary">
          {t("ordersFilter")}
        </Button>
      </form>

      <div className="mt-8">
        {result.items.length === 0 && (
          <EmptyState title={t("ordersEmptyTitle")} />
        )}

        {result.items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="border-border border-b text-left">
                  <th scope="col" className="py-2 font-semibold">
                    {t("ordersColNumber")}
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    {t("ordersColCustomer")}
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    {t("ordersColDate")}
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    {t("ordersColTotal")}
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    {t("ordersColStatus")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((order) => (
                  <tr key={order.id} className="border-border border-b">
                    <td className="py-3">
                      <Link
                        href={`/admin/commandes/${order.id}`}
                        className="font-mono text-sm hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3">
                      {order.customerName ?? order.customerEmail ?? "—"}
                    </td>
                    <td className="py-3">
                      {new Intl.DateTimeFormat(
                        locale === "en" ? "en-GB" : "fr-FR",
                      ).format(new Date(order.createdAt))}
                    </td>
                    <td className="py-3">
                      {formatPriceCents(
                        order.totalCents,
                        order.currency,
                        locale,
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <OrderStatusBadge status={order.status} />
                        {order.needsStockReview && (
                          <span className="bg-primary px-2 py-1 text-xs font-semibold text-white uppercase">
                            {t("ordersNeedsStockReviewBadge")}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result.totalPages > 1 && (
          <nav
            aria-label={t("ordersTitle")}
            className="mt-6 flex items-center justify-between text-sm"
          >
            <Link
              aria-disabled={result.page <= 1}
              href={{
                pathname: "/admin/commandes",
                query: {
                  search,
                  status,
                  needsStockReview,
                  page: String(result.page - 1),
                },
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
                pathname: "/admin/commandes",
                query: {
                  search,
                  status,
                  needsStockReview,
                  page: String(result.page + 1),
                },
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
