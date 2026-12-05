import { requireAdminPage } from "@/server/http/page-guards";
import { ResolveStockForm } from "@/components/admin/ResolveStockForm";
import { FlockingSummary } from "@/components/product/FlockingSummary";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { getOrderAdmin } from "@/server/services/admin-orders";
import { NotFoundError } from "@/server/errors";
import { formatPriceCents } from "@/lib/format";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { OrderStatusBadge } from "@/components/account/OrderStatusBadge";
import { StatusChangeForm } from "@/components/admin/StatusChangeForm";

export const metadata: Metadata = {
  title: "Détail commande — Admin Wooka",
  robots: { index: false, follow: false },
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  await requireAdminPage(locale);
  const t = await getTranslations({ locale, namespace: "Admin" });

  const order = await getOrderAdmin(id).catch((error) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });

  if (!order) {
    notFound();
  }

  return (
    <div>
      <Link
        href="/admin/commandes"
        className="font-heading mb-6 inline-block text-sm font-semibold uppercase underline-offset-2 hover:underline"
      >
        ← {t("orderDetailBackToList")}
      </Link>

      <AutoFocusHeading className="font-heading text-3xl font-bold tracking-wide uppercase">
        {t("orderDetailTitle", { orderNumber: order.orderNumber })}
      </AutoFocusHeading>

      <div className="mt-4 flex items-center gap-4">
        <OrderStatusBadge status={order.status} />
      </div>

      <p className="mt-4 text-sm">
        <span className="font-heading font-semibold uppercase">
          {t("orderDetailCustomer")}
        </span>{" "}
        : {order.customerName ?? "—"} — {order.customerEmail ?? "—"}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="font-heading mb-4 text-xl font-bold uppercase">
            {t("orderDetailItemsTitle")}
          </h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-border border-b text-left">
                <th scope="col" className="py-2 font-semibold">
                  Produit
                </th>
                <th scope="col" className="py-2 font-semibold">
                  Qté
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-border border-b">
                  <td className="py-3">
                    {item.productName} — {item.color} / {item.size}
                    <FlockingSummary {...item} />
                  </td>
                  <td className="py-3">{item.quantity}</td>
                  <td className="py-3 text-right">
                    {formatPriceCents(
                      item.lineTotalCents,
                      item.currency,
                      locale,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {order.address && (
            <>
              <h2 className="font-heading mt-8 mb-4 text-xl font-bold uppercase">
                {t("orderDetailAddressTitle")}
              </h2>
              <address className="border-border border p-4 text-sm not-italic">
                {order.address.firstName} {order.address.lastName}
                <br />
                {order.address.line1}
                {order.address.line2 && (
                  <>
                    <br />
                    {order.address.line2}
                  </>
                )}
                <br />
                {order.address.postalCode} {order.address.city}
                <br />
                {order.address.country}
              </address>
            </>
          )}

          <h2 className="font-heading mt-8 mb-4 text-xl font-bold uppercase">
            {t("orderDetailSummaryTitle")}
          </h2>
          <p className="font-heading text-lg font-bold">
            {t("orderDetailTotal")} :{" "}
            {formatPriceCents(order.totalCents, order.currency, locale)}
          </p>
          <p className="text-foreground/70 mt-1 text-xs">
            {t("orderDetailStripeSession")} :{" "}
            <span className="font-mono">{order.stripeCheckoutSessionId}</span>
          </p>
        </div>

        <div className="flex flex-col gap-8">
          {order.needsStockReview && order.status === "PAID" ? (
            <ResolveStockForm orderId={order.id} />
          ) : (
            <StatusChangeForm order={order} />
          )}

          <div>
            <h2 className="font-heading mb-4 text-xl font-bold uppercase">
              {t("orderDetailStatusHistoryTitle")}
            </h2>
            {order.statusHistory.length === 0 && (
              <p className="text-foreground/70 text-sm">
                {t("orderDetailStatusHistoryEmpty")}
              </p>
            )}
            {order.statusHistory.length > 0 && (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-border border-b text-left">
                    <th scope="col" className="py-2 font-semibold">
                      Date
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      Statut
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      Suivi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {order.statusHistory.map((entry, index) => (
                    <tr key={index} className="border-border border-b">
                      <td className="py-2">
                        {new Intl.DateTimeFormat(
                          locale === "en" ? "en-GB" : "fr-FR",
                          {
                            dateStyle: "short",
                            timeStyle: "short",
                          },
                        ).format(new Date(entry.createdAt))}
                      </td>
                      <td className="py-2">{entry.status}</td>
                      <td className="py-2 font-mono text-xs">
                        {entry.trackingNumber ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
