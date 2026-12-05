import { requireAdminPage } from "@/server/http/page-guards";
import { ResolveStockForm } from "@/components/admin/ResolveStockForm";
import { FlockingSummary } from "@/components/product/FlockingSummary";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { listOrdersAdmin, getOrderAdmin } from "@/server/services/admin-orders";
import { formatPriceCents } from "@/lib/format";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { EmptyState } from "@/components/ui/EmptyState";
import { ShipOrderForm } from "@/components/admin/ShipOrderForm";

export const metadata: Metadata = {
  title: "À expédier — Admin Wooka",
  robots: { index: false, follow: false },
};

/**
 * File d'expédition — commandes payées restant à expédier (statut PAID),
 * de la plus ancienne à la plus récente pour traiter dans l'ordre d'arrivée.
 *
 * Chaque carte regroupe tout ce qui est nécessaire pour préparer et envoyer
 * le colis : articles et tailles, adresse de livraison complète, coordonnées
 * du client, et saisie du numéro de suivi. Aucun document n'est généré : la
 * mise sous pli et l'affranchissement sont gérés hors du site.
 */
export default async function AdminShippingQueuePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAdminPage(locale);
  const t = await getTranslations({ locale, namespace: "Admin" });

  const result = await listOrdersAdmin({ toShip: true, pageSize: 50 });
  // Les plus anciennes d'abord : on expédie dans l'ordre d'arrivée.
  const summaries = result.items;
  const orders = await Promise.all(
    summaries.map((summary) => getOrderAdmin(summary.id)),
  );

  return (
    <div>
      <AutoFocusHeading className="font-heading text-3xl font-bold tracking-wide uppercase">
        {t("shipQueueTitle")}
      </AutoFocusHeading>
      <p className="text-foreground/70 mt-2 text-sm">
        {t("shipQueueCount", { count: result.totalItems })}
      </p>

      {orders.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={t("shipQueueEmptyTitle")}
            description={t("shipQueueEmptyText")}
          />
        </div>
      ) : (
        <ul className="mt-8 flex flex-col gap-6">
          {orders.map((order) => (
            <li key={order.id} className="border-border border">
              <div className="border-border flex flex-wrap items-baseline justify-between gap-3 border-b px-5 py-4">
                <Link
                  href={`/admin/commandes/${order.id}`}
                  className="font-heading text-lg font-bold underline-offset-4 hover:underline"
                >
                  {order.orderNumber}
                </Link>
                <span className="text-foreground/70 text-sm">
                  {new Date(order.createdAt).toLocaleDateString(
                    locale === "en" ? "en-GB" : "fr-FR",
                    {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    },
                  )}
                  {" — "}
                  {formatPriceCents(order.totalCents, order.currency, locale)}
                </span>
              </div>

              {order.needsStockReview && (
                <p
                  role="alert"
                  className="border-border border-b px-5 py-3 text-sm font-semibold"
                >
                  {t("shipQueueStockWarning")}
                </p>
              )}

              <div className="grid gap-6 px-5 py-5 md:grid-cols-2">
                <div>
                  <h2 className="font-heading mb-2 text-xs font-semibold uppercase">
                    {t("shipQueueItemsTitle")}
                  </h2>
                  <ul className="flex flex-col gap-1 text-sm">
                    {order.items.map((item) => (
                      <li key={item.id}>
                        <span className="font-semibold">{item.quantity} ×</span>{" "}
                        {item.productName}
                        <span className="text-foreground/70">
                          {" "}
                          — {item.size} / {item.color}
                        </span>
                        <FlockingSummary {...item} />
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h2 className="font-heading mb-2 text-xs font-semibold uppercase">
                    {t("shipQueueAddressTitle")}
                  </h2>
                  {order.address ? (
                    <address className="text-sm not-italic">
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
                      {order.address.phone && (
                        <>
                          <br />
                          {order.address.phone}
                        </>
                      )}
                    </address>
                  ) : (
                    <p className="text-sm font-semibold">
                      {t("shipQueueNoAddress")}
                    </p>
                  )}
                  {order.customerEmail && (
                    <p className="text-foreground/70 mt-2 text-sm">
                      {order.customerEmail}
                    </p>
                  )}
                </div>
              </div>

              <div className="border-border border-t px-5 py-4">
                {order.needsStockReview ? (
                  <ResolveStockForm orderId={order.id} />
                ) : (
                  <ShipOrderForm orderId={order.id} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
