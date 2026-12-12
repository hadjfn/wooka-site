"use client";

import Image from "next/image";
import { shopifyFont } from "@/lib/shopify-font";
import reference from "./ReferenceHeader.module.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useCart } from "@/lib/cart-context";
import { COLLECTOR_JERSEY_SLUG } from "@/lib/collector-jersey";
import { MobileMenu } from "@/components/layout/MobileMenu";

const NAV_ITEMS = [
  { href: "/", key: "home" as const },
  { href: `/produits/${COLLECTOR_JERSEY_SLUG}`, key: "shop" as const },
  { href: "/le-club", key: "club" as const },
  { href: "/nos-partenaires", key: "partners" as const },
  { href: "/contact", key: "contact" as const },
];

export function Header() {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { itemCount, openCart } = useCart();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const cartButtonRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const isReferencePage =
    pathname === "/contact" || pathname === "/nos-partenaires";
  const navItems = isReferencePage
    ? [NAV_ITEMS[0], NAV_ITEMS[2], NAV_ITEMS[1], NAV_ITEMS[3], NAV_ITEMS[4]]
    : NAV_ITEMS;
  const isHome = pathname === "/";
  const transparent = isHome && !isScrolled && !isSearchOpen;

  useEffect(() => {
    const onScroll = () => {
      const hero = document.querySelector("[data-video-hero]");
      setIsScrolled(
        isHome && hero
          ? hero.getBoundingClientRect().bottom <=
              (window.innerWidth >= 750 ? 100 : 80)
          : window.scrollY > 32,
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isHome]);

  const cartLabel =
    itemCount === 0
      ? t("cart")
      : itemCount === 1
        ? t("cartWithCount", { count: itemCount })
        : t("cartWithCountPlural", { count: itemCount });
  const iconClass =
    "flex h-11 w-11 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2";
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(
      new FormData(event.currentTarget).get("q") ?? "",
    ).trim();
    router.push(
      query ? `/boutique?q=${encodeURIComponent(query)}` : "/boutique",
    );
    setIsSearchOpen(false);
  }

  return (
    <>
      <a
        href="#main-content"
        className="focus:bg-primary sr-only px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-0 focus:left-0 focus:z-[200]"
      >
        {t("skipToContent")}
      </a>
      <header
        className={`${isReferencePage ? `${shopifyFont.className} ${reference.header}` : ""} sticky top-0 z-50 w-full transition-colors duration-300 ${isHome ? "-mb-20 min-[750px]:-mb-[100px]" : ""} ${transparent ? "bg-gradient-to-b from-black/45 to-transparent text-white" : "bg-white text-black shadow-[0_1px_0_#e6e6e6]"}`}
      >
        <div className="grid h-20 grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 min-[750px]:h-[100px] min-[750px]:px-[4%]">
          <Link
            href="/"
            aria-label="Wooka Esport"
            className="w-fit focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Image
              src={
                transparent
                  ? "/brand/logo-wooka-blanc.png"
                  : "/brand/logo-wooka-rouge.png"
              }
              alt="Wooka Esport"
              width={80}
              height={80}
              priority
              className="h-[50px] w-[50px] object-contain min-[750px]:h-20 min-[750px]:w-20"
            />
          </Link>
          <nav
            aria-label={t("mainNavigation")}
            className="hidden items-center gap-4 lg:flex xl:gap-8"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                // Prepare the jersey page before the click: it opens at once.
                prefetch={item.key === "shop" ? true : undefined}
                aria-current={pathname === item.href ? "page" : undefined}
                className={`font-heading text-[20px] font-semibold tracking-[0.04em] uppercase underline-offset-8 hover:underline ${pathname === item.href ? "underline" : ""}`}
              >
                {isReferencePage && item.key === "partners"
                  ? locale === "fr"
                    ? "Nos partenaires"
                    : "Our partners"
                  : t(item.key)}
              </Link>
            ))}
          </nav>
          <div className="col-start-3 flex items-center justify-end gap-0 sm:gap-1">
            <Link
              href={pathname}
              locale={locale === "fr" ? "en" : "fr"}
              aria-label={t("switchLanguage")}
              className="shrink-0 px-2 py-3 text-sm font-semibold whitespace-nowrap uppercase"
            >
              {isReferencePage && "EUR / "}
              {locale} <span aria-hidden="true">⌄</span>
            </Link>
            <button
              ref={searchButtonRef}
              type="button"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              aria-label={t("search")}
              aria-expanded={isSearchOpen}
              aria-controls="site-search"
              className={iconClass}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="10.5"
                  cy="10.5"
                  r="6.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path d="m16 16 5 5" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
            <Link
              href="/compte"
              aria-label={t("account")}
              className={`${iconClass} hidden sm:flex`}
            >
              <AccountIcon />
            </Link>
            <button
              ref={cartButtonRef}
              type="button"
              onClick={() => openCart(cartButtonRef.current)}
              aria-label={cartLabel}
              className={`${iconClass} relative`}
            >
              {isReferencePage ? <BagIcon /> : <CartIcon />}
              {itemCount > 0 && (
                <span
                  aria-hidden="true"
                  className="bg-primary absolute top-0 right-0 flex h-5 w-5 items-center justify-center text-xs text-white"
                >
                  {itemCount > 9 ? "9+" : itemCount}
                </span>
              )}
            </button>
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-label={t("openMenu")}
              aria-expanded={isMenuOpen}
              className={`${iconClass} lg:hidden`}
            >
              <MenuIcon />
            </button>
          </div>
        </div>
        {isSearchOpen && (
          <form
            id="site-search"
            onSubmit={search}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setIsSearchOpen(false);
                searchButtonRef.current?.focus();
              }
            }}
            role="search"
            className="border-border flex gap-2 border-t bg-white px-[4%] py-5 text-black"
          >
            <input
              autoFocus
              name="q"
              maxLength={200}
              aria-label={t("searchPlaceholder")}
              placeholder={t("searchPlaceholder")}
              className="border-border focus-visible:outline-primary min-w-0 flex-1 border px-4 py-3"
            />
            <button className="bg-primary px-4 py-3 text-sm font-bold text-white">
              {t("search")}
            </button>
            <button
              type="button"
              aria-label={t("closeSearch")}
              onClick={() => {
                setIsSearchOpen(false);
                searchButtonRef.current?.focus();
              }}
              className={iconClass}
            >
              ✕
            </button>
          </form>
        )}
      </header>
      <MobileMenu
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        navItems={navItems}
        triggerRef={menuButtonRef}
      />
    </>
  );
}

function CartIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 3h2l.4 2M7 13h10l3-8H5.4M7 13L5.4 5M7 13l-1.5 4h11M9 21a1 1 0 100-2 1 1 0 000 2zM18 21a1 1 0 100-2 1 1 0 000 2z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M4.5 20c1.5-4 5-5.5 7.5-5.5S18.5 16 20 20"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 6h16M4 12h16M4 18h16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 8h14v12H5zM9 8V5a3 3 0 016 0v3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
