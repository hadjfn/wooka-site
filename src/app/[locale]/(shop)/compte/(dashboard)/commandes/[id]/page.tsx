import { FlockingSummary } from "@/components/product/FlockingSummary";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { redirect, Link } from "@/i18n/navigation";
import { getOrderForUser } from "@/server/services/customer-orders";
import { NotFoundError } from "@/server/errors";
import { formatPriceCents } from "@/lib/format";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { OrderStatusBadge } from "@/components/account/OrderStatusBadge";
import { ErrorState } from "@/components/ui/ErrorState";

export const metadata: Metadata = {
  title: "Détail de la commande — Wooka Esport",
  robots: { index: false, follow: false },
};

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "Account" });

  const session = await auth();
  if (!session || !session.user) {
    redirect({ href: { pathname: "/compte/connexion" }, locale });
    throw new Error("unreachable");
  }

  // Protection IDOR : `getOrderForUser` scope strictement par `userId` ET
  // `orderId` simultanément (voir customer-orders.ts) — une commande
  // appartenant à un autre compte renvoie `NotFoundError`, jamais une fuite
  // d'existence via un 403.
  let order;
  try {
    order = await getOrderForUser(session.user.id, id);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return (
        <div>
          <Link
            href="/compte/commandes"
            className="font-heading mb-6 inline-block text-sm font-semibold uppercase underline-offset-2 hover:underline"
          >
            ← {t("orderBackToList")}
          </Link>
          <ErrorState title={t("orderNotFoundTitle")} />
          <p className="text-foreground/70 mt-2 text-sm">
            {t("orderNotFoundText")}
          </p>
        </div>
      );
    }
    throw error;
  }

  return (
    <div>
      <Link
        href="/compte/commandes"
        className="font-heading mb-6 inline-block text-sm font-semibold uppercase underline-offset-2 hover:underline"
      >
        ← {t("orderBackToList")}
      </Link>

      <AutoFocusHeading className="font-heading text-3xl font-bold tracking-wide uppercase">
        {t("orderDetailTitle", { orderNumber: order.orderNumber })}
      </AutoFocusHeading>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <span className="font-heading text-sm font-semibold uppercase">
          {t("orderStatusLabel")} :
        </span>
        <OrderStatusBadge status={order.status} />
      </div>

      {order.trackingNumber && (
        <p className="mt-2 text-sm">
          <span className="font-heading font-semibold uppercase">
            {t("orderTrackingNumber")}
          </span>{" "}
          : <span className="font-mono">{order.trackingNumber}</span>
        </p>
      )}

      {order.timeline.length > 0 && (
        <section className="mt-8">
          <h2 className="font-heading mb-4 text-xl font-bold uppercase">
            {t("orderTimelineTitle")}
          </h2>
          <ol className="border-border flex flex-col gap-3 border-l pl-5">
            {order.timeline.map((entry, index) => (
              <li
                key={`${entry.status}-${entry.createdAt}`}
                className="relative text-sm"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-1.5 -left-[23px] block h-2.5 w-2.5 rounded-full ${
                    index === order.timeline.length - 1
                      ? "bg-primary"
                      : "bg-border"
                  }`}
                />
                <OrderStatusBadge status={entry.status} />
                <time
                  dateTime={entry.createdAt}
                  className="text-foreground/70 ml-3"
                >
                  {new Date(entry.createdAt).toLocaleString(
                    locale === "en" ? "en-GB" : "fr-FR",
                    {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  )}
                </time>
              </li>
            ))}
          </ol>
        </section>
      )}

      <h2 className="font-heading mt-10 mb-4 text-xl font-bold uppercase">
        {t("orderItemsTitle")}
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
                {formatPriceCents(item.lineTotalCents, item.currency, locale)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {order.address && (
        <>
          <h2 className="font-heading mt-10 mb-4 text-xl font-bold uppercase">
            {t("orderAddressTitle")}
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
            {order.address.phone && (
              <>
                <br />
                {order.address.phone}
              </>
            )}
          </address>
        </>
      )}

      <h2 className="font-heading mt-10 mb-4 text-xl font-bold uppercase">
        {t("orderSummaryTitle")}
      </h2>
      <p className="font-heading text-lg font-bold">
        {t("orderSummaryTotal")} :{" "}
        {formatPriceCents(order.totalCents, order.currency, locale)}
      </p>
    </div>
  );
}
