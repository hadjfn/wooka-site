"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LogoutButton } from "@/components/account/LogoutButton";

/** Navigation back-office — Produits, Collections, Commandes (cf. docs/ux/07-back-office-admin.md). */
export function AdminSidebar() {
  const t = useTranslations("Admin");
  const pathname = usePathname();

  const items = [
    { href: "/admin/juridique", label: t("navLegal") },
    { href: "/admin", label: t("navDashboard") },
    { href: "/admin/produits", label: t("navProducts") },
    { href: "/admin/stock", label: t("navStock") },
    { href: "/admin/collections", label: t("navCollections") },
    { href: "/admin/expeditions", label: t("navShipping") },
    { href: "/admin/commandes", label: t("navOrders") },
  ];

  return (
    <nav
      aria-label={t("sidebarTitle")}
      className="border-border border-b pb-6 md:border-r md:border-b-0 md:pr-6 md:pb-0"
    >
      <ul className="flex flex-row flex-wrap gap-4 md:flex-col md:gap-2">
        {items.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === item.href
              : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "font-heading block py-2 text-sm font-semibold uppercase underline-offset-4 hover:underline",
                  isActive ? "text-primary" : "text-foreground",
                ].join(" ")}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <LogoutButton className="font-heading focus-visible:ring-primary block py-2 text-sm font-semibold uppercase underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none" />
        </li>
      </ul>
    </nav>
  );
}
