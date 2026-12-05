import { requireAdminPage } from "@/server/http/page-guards";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { listOrdersAdmin } from "@/server/services/admin-orders";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";

export const metadata: Metadata = {
  title: "Tableau de bord — Admin Wooka",
  robots: { index: false, follow: false },
};

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAdminPage(locale);
  const t = await getTranslations({ locale, namespace: "Admin" });

  const needsStockReview = await listOrdersAdmin({
    needsStockReview: true,
    pageSize: 1,
  });

  const cards = [
    { href: "/admin/produits", label: t("dashboardProductsCta") },
    { href: "/admin/stock", label: t("navStock") },
    { href: "/admin/expeditions", label: t("navShipping") },
    { href: "/admin/collections", label: t("dashboardCollectionsCta") },
    { href: "/admin/commandes", label: t("dashboardOrdersCta") },
  ];

  return (
    <div>
      <AutoFocusHeading className="font-heading text-3xl font-bold tracking-wide uppercase">
        {t("dashboardTitle")}
      </AutoFocusHeading>

      {needsStockReview.totalItems > 0 && (
        <Link
          href="/admin/commandes?needsStockReview=true"
          className="border-primary bg-surface-alt mt-6 flex items-center justify-between border p-4 text-sm font-semibold hover:underline"
        >
          <span>{t("dashboardNeedsStockReview")}</span>
          <span className="bg-primary px-2 py-1 text-white">
            {needsStockReview.totalItems}
          </span>
        </Link>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="border-border hover:bg-surface-alt font-heading border p-6 text-center text-sm font-semibold uppercase transition-colors"
          >
            {card.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
