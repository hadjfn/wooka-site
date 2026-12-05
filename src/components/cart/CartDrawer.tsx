"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCart } from "@/lib/cart-context";
import { useFocusTrap } from "@/lib/use-focus-trap";
import { formatPriceCents } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LEGAL_VERSION } from "@/lib/legal/config";
import { CartLineItem } from "@/components/cart/CartLineItem";
import type { CartItemDTO } from "@/server/dto/cart";

type ShippingZone = {
  id: string;
  labelFr: string;
  labelEn: string;
  countries: string[];
  feeCents: number;
  minDays: number;
  maxDays: number;
};

/**
 * Panier drawer global — jamais de page /panier en navigation principale
 * (cf. docs/ux/04-panier-drawer.md). Monté une seule fois dans le layout
 * racine, piloté par CartContext (ouverture impérative depuis n'importe où :
 * Header, PDP après ajout, etc.).
 */
export function CartDrawer() {
  const t = useTranslations("Cart");
  const locale = useLocale();
  const {
    cart,
    isLoading,
    error,
    isOpen,
    closeCart,
    refresh,
    addItem,
    updateQuantity,
    removeItem,
    lastAddedItemId,
    triggerRef,
  } = useCart();
  const containerRef = useRef<HTMLDivElement>(null);
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);
  const mutationPending = useRef(false);
  const [itemError, setItemError] = useState<string | null>(null);
  const [removedItem, setRemovedItem] = useState<CartItemDTO | null>(null);
  const [checkoutState, setCheckoutState] = useState<
    "idle" | "loading" | "error"
  >("idle");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [ready, setReady] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [testMode, setTestMode] = useState(false);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [shippingCountry, setShippingCountry] = useState("");
  useEffect(() => {
    if (!isOpen) {
      setAcceptedTerms(false);
      setCheckoutState("idle");
      setCheckoutError(null);
      setShippingCountry("");
      return;
    }
    let active = true;
    setReady(false);
    setCheckingStatus(true);
    fetch("/api/legal/status", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("status_unavailable");
        return r.json();
      })
      .then((data) => {
        if (!active) return;
        setTestMode(data.mode === "test");
        setReady(data.salesReady === true);
        setShippingZones(
          Array.isArray(data.shippingZones) ? data.shippingZones : [],
        );
      })
      .catch(() => {
        if (active) {
          setReady(false);
          setShippingZones([]);
        }
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);
  useFocusTrap(containerRef, isOpen, closeCart, { returnFocusRef: triggerRef });
  const countryName = useMemo(() => {
    try {
      return new Intl.DisplayNames([locale], { type: "region" });
    } catch {
      return null;
    }
  }, [locale]);

  if (!isOpen) return null;

  const items = cart?.items ?? [];
  const unavailableCount = items.filter(
    (item) => item.quantity > item.availableStock,
  ).length;
  const selectedShippingZone = shippingZones.find((zone) =>
    zone.countries.includes(shippingCountry),
  );

  async function handleQuantityChange(itemId: string, quantity: number) {
    if (mutationPending.current || checkoutState === "loading") return;
    mutationPending.current = true;
    setPendingItemId(itemId);
    setItemError(null);
    try {
      const result = await updateQuantity(itemId, quantity);
      if (!result.ok) {
        setItemError(
          result.status === 409 ? t("quantityUpdateFailed") : t("updateFailed"),
        );
        if (result.status === 409) await refresh();
      }
    } finally {
      mutationPending.current = false;
      setPendingItemId(null);
    }
  }

  async function handleRemove(item: CartItemDTO) {
    if (mutationPending.current || checkoutState === "loading") return;
    mutationPending.current = true;
    setPendingItemId(item.id);
    setItemError(null);
    try {
      const result = await removeItem(item.id);
      if (result.ok) {
        setRemovedItem(item);
      } else {
        setItemError(t("removeFailed"));
      }
    } finally {
      mutationPending.current = false;
      setPendingItemId(null);
    }
  }

  async function restoreRemovedItem() {
    if (!removedItem || mutationPending.current || checkoutState === "loading")
      return;
    mutationPending.current = true;
    setPendingItemId(removedItem.id);
    setItemError(null);
    try {
      const result = await addItem(
        removedItem.variantId,
        removedItem.quantity,
        {
          flockName: removedItem.flockName,
          flockNumber: removedItem.flockNumber,
        },
      );
      if (result.ok) {
        setRemovedItem(null);
      } else {
        setItemError(
          result.status === 409 ? t("restoreStockFailed") : t("restoreFailed"),
        );
        if (result.status === 409) await refresh();
      }
    } finally {
      mutationPending.current = false;
      setPendingItemId(null);
    }
  }

  async function handleCheckout() {
    if (
      !acceptedTerms ||
      !ready ||
      mutationPending.current ||
      checkoutState === "loading" ||
      unavailableCount > 0 ||
      items.length === 0 ||
      !shippingCountry
    )
      return;
    setCheckoutState("loading");
    setCheckoutError(null);
    try {
      const response = await fetch(`/api/checkout/session?locale=${locale}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acceptedTerms: true,
          termsVersion: LEGAL_VERSION,
          shippingCountry,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.url) {
        setCheckoutState("error");
        setCheckoutError(
          response.status === 409
            ? t("checkoutError")
            : t("checkoutErrorGeneric"),
        );
        if (response.status === 409) {
          await refresh();
        }
        return;
      }
      window.location.href = data.url as string;
    } catch {
      setCheckoutState("error");
      setCheckoutError(t("checkoutErrorGeneric"));
    }
  }

  return (
    <div className="fixed inset-0 z-[90]">
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={closeCart}
        className="absolute inset-0 bg-black/50"
      />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className="bg-surface absolute inset-y-0 right-0 flex h-full w-full max-w-full flex-col shadow-xl sm:w-[420px] sm:max-w-[90vw]"
      >
        <header className="border-border flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <h2
            id="cart-drawer-title"
            className="font-heading text-lg font-semibold uppercase"
          >
            {t("title")}
          </h2>
          <button
            type="button"
            onClick={closeCart}
            aria-label={t("closeLabel")}
            className="focus-visible:ring-primary flex h-8 w-8 items-center justify-center text-xl focus-visible:ring-2 focus-visible:outline-none"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6">
          {removedItem && (
            <div className="bg-surface-alt mt-4 flex flex-wrap items-center justify-between gap-3 px-3 py-3 text-sm">
              <p role="status">
                {t("removedItem", { name: removedItem.productName })}
              </p>
              <button
                type="button"
                disabled={pendingItemId !== null || checkoutState === "loading"}
                onClick={() => void restoreRemovedItem()}
                className="font-semibold underline underline-offset-4 focus-visible:outline-2 disabled:opacity-50"
              >
                {t("undo")}
              </button>
            </div>
          )}
          {itemError && (
            <p role="alert" className="text-primary my-3 text-sm">
              {itemError}
            </p>
          )}
          {isLoading && (
            <div className="flex flex-col gap-4 py-6">
              {Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className="flex gap-3">
                  <Skeleton className="h-20 w-20 shrink-0" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isLoading && error && (
            <ErrorState
              title={t("loadingError")}
              onRetry={refresh}
              retryLabel={t("retry")}
            />
          )}

          {!isLoading && !error && items.length === 0 && (
            <EmptyState
              title={t("emptyTitle")}
              action={
                <Link
                  href="/boutique"
                  onClick={closeCart}
                  className="font-heading border-border hover:bg-surface-alt inline-flex items-center justify-center border px-6 py-3 text-sm font-semibold tracking-wide uppercase transition-colors"
                >
                  {t("emptyCta")}
                </Link>
              }
            />
          )}

          {!isLoading && !error && items.length > 0 && (
            <>
              {unavailableCount > 0 && (
                <p
                  role="alert"
                  className="bg-surface-alt mt-4 px-3 py-2 text-sm"
                >
                  {unavailableCount === 1
                    ? t("unavailableWarning")
                    : t("unavailableWarningPlural", {
                        count: unavailableCount,
                      })}
                </p>
              )}
              <ul>
                {items.map((item) => (
                  <CartLineItem
                    key={item.id}
                    item={item}
                    isPending={pendingItemId === item.id}
                    disabled={
                      pendingItemId !== null || checkoutState === "loading"
                    }
                    isHighlighted={item.id === lastAddedItemId}
                    onQuantityChange={(quantity) =>
                      handleQuantityChange(item.id, quantity)
                    }
                    onRemove={() => handleRemove(item)}
                  />
                ))}
              </ul>
            </>
          )}
        </div>

        {!isLoading && !error && items.length > 0 && (
          <footer className="border-border border-t px-4 py-4 sm:px-6">
            <div className="flex items-center justify-between text-sm">
              <span className="font-heading font-semibold uppercase">
                {t("subtotal")}
              </span>
              <span className="font-heading text-base font-semibold">
                {cart
                  ? formatPriceCents(cart.subtotalCents, cart.currency, locale)
                  : ""}
              </span>
            </div>
            <p className="text-foreground/70 mt-1 text-xs">
              {t("shippingNotice")}
            </p>
            {shippingZones.length > 0 && (
              <div className="mt-3">
                <label
                  htmlFor="shipping-country"
                  className="font-heading block text-xs font-semibold uppercase"
                >
                  {t("shippingDestination")}
                </label>
                <select
                  id="shipping-country"
                  value={shippingCountry}
                  onChange={(event) => {
                    setShippingCountry(event.target.value);
                    setCheckoutError(null);
                  }}
                  disabled={checkoutState === "loading"}
                  className="border-border mt-2 w-full border bg-white px-3 py-2 text-sm disabled:opacity-60"
                >
                  <option value="">
                    {t("shippingDestinationPlaceholder")}
                  </option>
                  {shippingZones.map((zone) => (
                    <optgroup
                      key={zone.id}
                      label={`${locale === "en" ? zone.labelEn : zone.labelFr} — ${formatPriceCents(zone.feeCents, "eur", locale)}`}
                    >
                      {zone.countries.map((country) => (
                        <option key={country} value={country}>
                          {countryName?.of(country) ?? country}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {selectedShippingZone && (
                  <p className="mt-2 text-xs text-neutral-700">
                    {t("shippingRate", {
                      zone:
                        locale === "en"
                          ? selectedShippingZone.labelEn
                          : selectedShippingZone.labelFr,
                      price: formatPriceCents(
                        selectedShippingZone.feeCents,
                        "eur",
                        locale,
                      ),
                    })}
                  </p>
                )}
              </div>
            )}
            <p className="mt-2 text-xs">
              <Link
                href="/livraison-retours"
                onClick={closeCart}
                className="underline"
              >
                {t("shippingLegal")}
              </Link>
            </p>
            {testMode && (
              <p
                role="status"
                className="mt-3 border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
              >
                {t("testMode")}
              </p>
            )}
            {!ready && (
              <p role="status" className="mt-3 bg-neutral-100 p-3 text-sm">
                {t(
                  checkingStatus
                    ? "checkingCheckout"
                    : testMode
                      ? "testSetupMissing"
                      : "salesClosed",
                )}
              </p>
            )}
            <label className="mt-3 flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0"
              />
              <span>
                {t("acceptTerms")}{" "}
                <Link href="/cgv" onClick={closeCart} className="underline">
                  {t("termsLink")}
                </Link>{" "}
                ({LEGAL_VERSION}).
              </span>
            </label>
            {checkoutState === "error" && checkoutError && (
              <p role="alert" className="text-primary mt-2 text-sm">
                {checkoutError}
              </p>
            )}
            <Button
              fullWidth
              className="mt-4"
              disabled={
                !ready ||
                !acceptedTerms ||
                checkoutState === "loading" ||
                pendingItemId !== null ||
                unavailableCount > 0 ||
                !shippingCountry
              }
              onClick={handleCheckout}
            >
              {checkoutState === "loading"
                ? t("checkoutLoading")
                : t("checkoutCta")}
            </Button>
            <button
              type="button"
              onClick={closeCart}
              className="font-heading mt-3 w-full text-center text-sm underline-offset-2 hover:underline"
            >
              {t("continueShopping")}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
