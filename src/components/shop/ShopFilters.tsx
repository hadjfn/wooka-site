"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useFocusTrap } from "@/lib/use-focus-trap";
import { priceCentsToInput, priceInputToCents } from "@/lib/catalog-filters";

interface ShopFiltersProps {
  resultCount: number;
  sizes: string[];
  colors: string[];
}

export function ShopFilters({ resultCount, sizes, colors }: ShopFiltersProps) {
  const t = useTranslations("Shop");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const baseId = useId();
  const currentSize = searchParams.get("size");
  const currentColor = searchParams.get("color");
  const currentMin = searchParams.get("minPrice");
  const currentMax = searchParams.get("maxPrice");
  const [minPrice, setMinPrice] = useState(() => priceCentsToInput(currentMin));
  const [maxPrice, setMaxPrice] = useState(() => priceCentsToInput(currentMax));
  const [priceError, setPriceError] = useState(false);

  useEffect(() => {
    setMinPrice(priceCentsToInput(currentMin));
    setMaxPrice(priceCentsToInput(currentMax));
    setPriceError(false);
  }, [currentMin, currentMax]);

  useFocusTrap(sheetRef, isSheetOpen, () => setIsSheetOpen(false), {
    returnFocusRef: triggerRef,
  });

  function navigate(params: URLSearchParams) {
    params.delete("page");
    router.push(params.size ? `${pathname}?${params.toString()}` : pathname, {
      scroll: false,
    });
  }

  function toggleValue(key: "size" | "color", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (params.get(key) === value) params.delete(key);
    else params.set(key, value);
    navigate(params);
  }

  function applyPrices() {
    const min = priceInputToCents(minPrice);
    const max = priceInputToCents(maxPrice);
    if (
      (minPrice.trim() && min === undefined) ||
      (maxPrice.trim() && max === undefined) ||
      (min !== undefined && max !== undefined && min > max)
    ) {
      setPriceError(true);
      return;
    }
    setPriceError(false);
    const params = new URLSearchParams(searchParams.toString());
    if (min === undefined) params.delete("minPrice");
    else params.set("minPrice", String(min));
    if (max === undefined) params.delete("maxPrice");
    else params.set("maxPrice", String(max));
    navigate(params);
  }

  const hasActiveFilters = Boolean(
    currentSize ||
    currentColor ||
    currentMin ||
    currentMax ||
    searchParams.get("q"),
  );

  function clearFilters() {
    setMinPrice("");
    setMaxPrice("");
    setPriceError(false);
    const params = new URLSearchParams();
    const sort = searchParams.get("sort");
    if (sort) params.set("sort", sort);
    navigate(params);
  }

  const content = (surface: string) => (
    <>
      {sizes.length > 0 && (
        <fieldset className="border-border border-b pb-4">
          <legend className="font-heading mb-3 text-sm font-semibold uppercase">
            {t("filterSize")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={currentSize === size}
                onClick={() => toggleValue("size", size)}
                className={`min-h-10 min-w-10 border px-3 py-2 text-sm focus-visible:outline-2 ${currentSize === size ? "border-primary bg-primary text-white" : "border-border"}`}
              >
                {size}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {colors.length > 0 && (
        <fieldset className="border-border border-b py-4">
          <legend className="font-heading mb-3 text-sm font-semibold uppercase">
            {t("filterColor")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => (
              <button
                key={color}
                type="button"
                aria-pressed={currentColor === color}
                onClick={() => toggleValue("color", color)}
                className={`min-h-10 border px-3 py-2 text-sm focus-visible:outline-2 ${currentColor === color ? "border-primary bg-primary text-white" : "border-border"}`}
              >
                {color}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          applyPrices();
        }}
        className="border-border border-b py-4"
      >
        <fieldset>
          <legend className="font-heading mb-3 text-sm font-semibold uppercase">
            {t("filterPrice")} (€)
          </legend>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`${baseId}-${surface}-min`}>
              {t("priceMin")}
            </label>
            <input
              id={`${baseId}-${surface}-min`}
              type="number"
              min={0}
              max={1000000}
              step="0.01"
              inputMode="decimal"
              placeholder={t("priceMin")}
              value={minPrice}
              onChange={(event) => {
                setMinPrice(event.target.value);
                setPriceError(false);
              }}
              aria-invalid={priceError}
              aria-describedby={
                priceError ? `${baseId}-${surface}-error` : undefined
              }
              className="border-border h-10 w-full min-w-0 border px-2 text-base"
            />
            <span aria-hidden="true">–</span>
            <label className="sr-only" htmlFor={`${baseId}-${surface}-max`}>
              {t("priceMax")}
            </label>
            <input
              id={`${baseId}-${surface}-max`}
              type="number"
              min={0}
              max={1000000}
              step="0.01"
              inputMode="decimal"
              placeholder={t("priceMax")}
              value={maxPrice}
              onChange={(event) => {
                setMaxPrice(event.target.value);
                setPriceError(false);
              }}
              aria-invalid={priceError}
              aria-describedby={
                priceError ? `${baseId}-${surface}-error` : undefined
              }
              className="border-border h-10 w-full min-w-0 border px-2 text-base"
            />
          </div>
          {priceError && (
            <p
              id={`${baseId}-${surface}-error`}
              role="alert"
              className="text-primary mt-2 text-sm"
            >
              {t("priceInvalid")}
            </p>
          )}
          <button
            type="submit"
            className="font-heading border-border mt-3 w-full border px-3 py-2 text-sm font-semibold focus-visible:outline-2"
          >
            {t("priceApply")}
          </button>
        </fieldset>
      </form>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="font-heading mt-4 text-sm font-semibold underline underline-offset-2 focus-visible:outline-2"
        >
          {t("filtersClear")}
        </button>
      )}
    </>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="lg:sticky lg:top-24">
          <h2 className="font-heading mb-4 text-sm font-semibold uppercase">
            {t("filtersTitle")}
          </h2>
          {content("desktop")}
        </div>
      </aside>
      <div className="lg:hidden">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsSheetOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={isSheetOpen}
          className="border-border w-full border px-4 py-3 text-sm font-semibold uppercase focus-visible:outline-2"
        >
          {t("filtersOpenMobile")}
        </button>
        {isSheetOpen && (
          <div className="fixed inset-0 z-[95]">
            <button
              type="button"
              aria-hidden="true"
              tabIndex={-1}
              onClick={() => setIsSheetOpen(false)}
              className="absolute inset-0 bg-black/50"
            />
            <div
              ref={sheetRef}
              role="dialog"
              aria-modal="true"
              aria-label={t("filtersTitle")}
              className="bg-surface absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col overflow-y-auto px-4 pt-4 pb-24"
            >
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-heading text-sm font-semibold uppercase">
                  {t("filtersTitle")}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsSheetOpen(false)}
                  aria-label={t("filtersClose")}
                  className="flex h-11 w-11 items-center justify-center focus-visible:outline-2"
                >
                  ✕
                </button>
              </div>
              {content("mobile")}
              <div className="bg-surface border-border fixed inset-x-0 bottom-0 border-t p-4">
                <button
                  type="button"
                  onClick={() => setIsSheetOpen(false)}
                  className="font-heading bg-primary hover:bg-primary-hover w-full px-6 py-3 text-sm font-semibold text-white uppercase"
                >
                  {t("filtersApplyMobile")} ({resultCount})
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
