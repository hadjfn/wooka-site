import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { redirect, Link } from "@/i18n/navigation";
import { listOrdersForUser } from "@/server/services/customer-orders";
import { formatPriceCents } from "@/lib/format";
import { EmptyState } from "@/components/ui/EmptyState";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { OrderStatusBadge } from "@/components/account/OrderStatusBadge";

export const metadata: Metadata = {
  title: "Mes commandes — Wooka Esport",
  robots: { index: false, follow: false },
};

export default async function AccountOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Account" });

  const session = await auth();
  if (!session || !session.user) {
    redirect({ href: { pathname: "/compte/connexion" }, locale });
    throw new Error("unreachable");
  }

  const orders = await listOrdersForUser(session.user.id);

  return (
    <div>
      <AutoFocusHeading className="font-heading text-3xl font-bold tracking-wide uppercase">
        {t("ordersTitle")}
      </AutoFocusHeading>

      {orders.length === 0 && (
        <EmptyState
          title={t("ordersEmpty")}
          action={
            <Link
              href="/boutique"
              className="font-heading bg-primary hover:bg-primary-hover inline-flex px-6 py-3 text-sm font-semibold text-white uppercase focus-visible:outline-2"
            >
              {t("ordersEmptyCta")}
            </Link>
          }
        />
      )}

      {orders.length > 0 && (
        <ul className="mt-8 flex flex-col gap-4">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/compte/commandes/${order.id}`}
                className="border-border hover:bg-surface-alt flex flex-col gap-2 border p-5 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold">
                    {order.orderNumber}
                  </span>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="text-foreground/70 text-sm">
                  {t("orderPlacedOn", {
                    date: new Intl.DateTimeFormat(
                      locale === "en" ? "en-GB" : "fr-FR",
                    ).format(new Date(order.createdAt)),
                  })}
                </p>
                <p className="font-semibold">
                  {t("orderTotalLabel")} :{" "}
                  {formatPriceCents(order.totalCents, order.currency, locale)}
                </p>
                <span className="font-heading text-sm font-semibold uppercase underline-offset-2 hover:underline">
                  {t("orderSeeDetail")} →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
