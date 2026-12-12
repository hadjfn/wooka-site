"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useFocusTrap } from "@/lib/use-focus-trap";

interface NavItem {
  href: string;
  key: "home" | "shop" | "club" | "partners" | "contact";
}

/** Menu mobile en drawer (hamburger), focus trap complet, Escape + overlay ferment. */
export function MobileMenu({
  isOpen,
  onClose,
  navItems,
  triggerRef,
}: {
  isOpen: boolean;
  onClose: () => void;
  navItems: NavItem[];
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement>(null);

  useFocusTrap(containerRef, isOpen, onClose, { returnFocusRef: triggerRef });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[95] lg:hidden">
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("openMenu")}
        className="bg-surface absolute inset-y-0 right-0 flex h-full w-full max-w-xs flex-col shadow-xl"
      >
        <div className="border-border flex items-center justify-end border-b px-4 py-4">
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeMenu")}
            className="flex h-9 w-9 items-center justify-center text-xl focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            ✕
          </button>
        </div>
        <nav aria-label="Navigation mobile" className="flex flex-col gap-1 px-4 py-4">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.key === "shop" ? true : undefined}
              onClick={onClose}
              aria-current={pathname === item.href ? "page" : undefined}
              className="font-heading border-border border-b py-3 text-base font-semibold uppercase"
            >
              {t(item.key)}
            </Link>
          ))}
          <Link href="/compte" onClick={onClose} className="font-heading py-3 text-base font-semibold uppercase">
            {t("account")}
          </Link>
        </nav>
      </div>
    </div>
  );
}
