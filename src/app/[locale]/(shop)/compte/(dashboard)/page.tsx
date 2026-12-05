import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { redirect, Link } from "@/i18n/navigation";
import { listOrdersForUser } from "@/server/services/customer-orders";
import { formatPriceCents } from "@/lib/format";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { OrderStatusBadge } from "@/components/account/OrderStatusBadge";

export const metadata: Metadata = {
  title: "Mon compte — Wooka Esport",
  robots: { index: false, follow: false },
};

const RECENT_ORDERS_COUNT = 3;

export default async function AccountDashboardPage({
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
  const recentOrders = orders.slice(0, RECENT_ORDERS_COUNT);

  return (
    <div>
      <AutoFocusHeading className="font-heading text-3xl font-bold tracking-wide break-words uppercase">
        {t("dashboardTitle", {
          name: session.user.name ?? session.user.email ?? "",
        })}
      </AutoFocusHeading>

      {session.user.role === "ADMIN" && (
        <section aria-labelledby="admin-access-title" className="border-primary/20 bg-primary/5 mt-6 border p-5 sm:p-6">
          <h2 id="admin-access-title" className="font-heading text-2xl font-bold uppercase">
            {t("adminAccessTitle")}
          </h2>
          <p className="text-foreground/70 mt-2 text-sm leading-relaxed">
            {t("adminAccessDescription")}
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/admin" className="font-heading bg-primary inline-flex min-h-11 items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white uppercase focus-visible:outline-2 focus-visible:outline-offset-2">
              {t("adminAccessCta")} <span aria-hidden="true">→</span>
            </Link>
            <Link href="/admin/commandes" className="font-heading border-primary text-primary inline-flex min-h-11 items-center justify-center border px-5 py-3 text-sm font-semibold uppercase hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">
              {t("adminOrdersCta")}
            </Link>
          </div>
        </section>
      )}

      <dl className="border-border mt-6 flex flex-col gap-2 border p-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="font-heading font-semibold uppercase">
            {t("dashboardEmailLabel")}
          </dt>
          <dd className="min-w-0 text-right break-words">
            {session.user.email}
          </dd>
        </div>
      </dl>

      <h2 className="font-heading mt-10 mb-4 text-xl font-bold uppercase">
        {t("dashboardOrdersTitle")}
      </h2>

      {recentOrders.length === 0 && (
        <p className="text-foreground/70">{t("dashboardOrdersEmpty")}</p>
      )}

      {recentOrders.length > 0 && (
        <ul className="flex flex-col gap-3">
          {recentOrders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/compte/commandes/${order.id}`}
                className="border-border hover:bg-surface-alt flex flex-col gap-1 border p-4 transition-colors"
              >
                <span className="font-mono text-sm font-semibold">
                  {order.orderNumber}
                </span>
                <span className="flex items-center justify-between gap-4">
                  <OrderStatusBadge status={order.status} />
                  <span className="font-semibold">
                    {formatPriceCents(order.totalCents, order.currency, locale)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {orders.length > 0 && (
        <Link
          href="/compte/commandes"
          className="font-heading mt-6 inline-block text-sm font-semibold uppercase underline-offset-2 hover:underline"
        >
          {t("dashboardOrdersSeeAll")}
        </Link>
      )}
    </div>
  );
}
