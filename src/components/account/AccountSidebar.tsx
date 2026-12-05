"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LogoutButton } from "@/components/account/LogoutButton";

/** Navigation "Mon compte" — vraie liste de liens, lien actif marqué `aria-current="page"`. */
export function AccountSidebar({ isAdmin = false }: { isAdmin?: boolean }) {
  const t = useTranslations("Account");
  const pathname = usePathname();

  const items = [
    { href: "/compte", label: t("navDashboard") },
    { href: "/compte/commandes", label: t("navOrders") },
    ...(isAdmin ? [{ href: "/admin", label: t("navAdmin") }] : []),
  ];

  return (
    <nav
      aria-label={t("navDashboard")}
      className="border-border border-b pb-6 md:border-r md:border-b-0 md:pr-6 md:pb-0"
    >
      <ul className="flex flex-row flex-wrap gap-x-4 gap-y-1 md:flex-col md:gap-2">
        {items.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/compte" && pathname.startsWith(`${item.href}/`));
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
