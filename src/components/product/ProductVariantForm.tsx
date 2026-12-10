"use client";

import { focusFlockingForm, useFlocking } from "./FlockingContext";
import { flockingSchema } from "@/lib/flocking";
import { useId, useMemo, useRef, useState, type MouseEvent } from "react";
import { useTranslations, useLocale } from "next-intl";
import type { ProductDetailDTO, ProductVariantDTO } from "@/server/dto/catalog";
import { formatPriceCents } from "@/lib/format";
import { useCart } from "@/lib/cart-context";
import { isCollectorJerseySlug } from "@/lib/collector-jersey";
import { Button } from "@/components/ui/Button";
import { QuantityStepper } from "@/components/ui/QuantityStepper";

function uniqueInOrder(values: string[]): string[] {
  return Array.from(new Set(values));
}

/**
 * Formulaire de sélection de variante + ajout au panier. Sélecteurs
 * implémentés en vrais `radiogroup`/`radio` (cf. docs/ux/03-pdp-produit.md) :
 * options indisponibles visibles mais désactivées, jamais masquées.
 */
export function ProductVariantForm({ product }: { product: ProductDetailDTO }) {
  const t = useTranslations("Product");
  const locale = useLocale();
  const flocking = useFlocking();
  const tp = useTranslations("Personalization");
  const { addItem, openCart } = useCart();
  const formId = useId();
  const sizeFieldsetRef = useRef<HTMLFieldSetElement>(null);

  const colors = useMemo(
    () => uniqueInOrder(product.variants.map((v) => v.color)),
    [product.variants],
  );
  const sizes = useMemo(
    () => uniqueInOrder(product.variants.map((v) => v.size)),
    [product.variants],
  );

  const [selectedColor, setSelectedColor] = useState<string | null>(
    colors[0] ?? null,
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const flockingChosen = Boolean(flocking.name.trim() || flocking.number);

  function openFlockingForm() {
    flocking.setPreview(true);
    focusFlockingForm();
  }

  function variantFor(
    color: string | null,
    size: string,
  ): ProductVariantDTO | undefined {
    return product.variants.find((v) => v.color === color && v.size === size);
  }

  const selectedVariant =
    selectedColor && selectedSize
      ? variantFor(selectedColor, selectedSize)
      : undefined;

  const minPrice = product.variants.length
    ? Math.min(...product.variants.map((v) => v.priceCents))
    : 0;
  const maxPrice = product.variants.length
    ? Math.max(...product.variants.map((v) => v.priceCents))
    : 0;
  const hasStock = product.variants.some((variant) => variant.inStock);
  const currency = product.variants[0]?.currency ?? "eur";

  function handleSizeSelect(size: string) {
    setSelectedSize(size);
    setSizeError(null);
    setQuantity((current) =>
      Math.min(
        current,
        Math.max(1, variantFor(selectedColor, size)?.stock ?? 1),
      ),
    );
  }

  async function handleAddToCart(event: MouseEvent<HTMLButtonElement>) {
    if (isAdding) return;
    const trigger = event.currentTarget;
    if (!selectedSize) {
      setSizeError(t("selectSize"));
      sizeFieldsetRef.current
        ?.querySelector<HTMLInputElement>("input:not(:disabled)")
        ?.focus();
      sizeFieldsetRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }
    const variant = variantFor(selectedColor, selectedSize);
    if (!variant || !variant.inStock) {
      setSizeError(t("selectSize"));
      sizeFieldsetRef.current
        ?.querySelector<HTMLInputElement>("input:not(:disabled)")
        ?.focus();
      sizeFieldsetRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }

    const parsed = flockingSchema.safeParse(
      isCollectorJerseySlug(product.slug)
        ? { flockName: flocking.name, flockNumber: flocking.number }
        : {},
    );
    if (!parsed.success) {
      setAddError(tp("inputHelp"));
      return;
    }
    setIsAdding(true);
    setAddError(null);
    const result = await addItem(variant.id, quantity, parsed.data);
    setIsAdding(false);

    if (result.ok) {
      setAnnouncement(t("addedAnnouncement"));
      openCart(trigger);
    } else {
      setAddError(
        result.error === "insufficient_stock"
          ? t("outOfStock")
          : tp("addError"),
      );
    }
  }

  const isOutOfStockSelection = Boolean(
    selectedSize && selectedVariant && !selectedVariant.inStock,
  );
  const canAddToCart = Boolean(selectedVariant?.inStock) && !isAdding;

  return (
    <div className="flex flex-col gap-6">
      <p className="font-heading text-2xl font-semibold">
        {selectedVariant
          ? formatPriceCents(
              selectedVariant.priceCents,
              selectedVariant.currency,
              locale,
            )
          : minPrice === maxPrice
            ? formatPriceCents(minPrice, currency, locale)
            : `${formatPriceCents(minPrice, currency, locale)} – ${formatPriceCents(maxPrice, currency, locale)}`}
      </p>

      {isCollectorJerseySlug(product.slug) && (
        <>
          <div className="border border-neutral-200 bg-[#faf8f7] p-4">
            <p className="text-primary text-sm font-semibold">
              {tp("freeFlocking")}
            </p>
            {flockingChosen ? (
              <p className="mt-2 text-sm">
                {tp("chosenFlocking")}{" "}
                <strong>
                  {[flocking.name.trim(), flocking.number]
                    .filter(Boolean)
                    .join(" · ")}
                </strong>{" "}
                <button
                  type="button"
                  onClick={openFlockingForm}
                  className="ml-1 underline underline-offset-4 focus-visible:outline-2"
                >
                  {tp("editFlocking")}
                </button>
              </p>
            ) : (
              <button
                type="button"
                onClick={openFlockingForm}
                className="border-primary text-primary hover:bg-primary mt-3 w-full border px-4 py-3 text-sm font-semibold uppercase transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {tp("customizeCta")}
              </button>
            )}
            <p className="mt-3 text-xs leading-5 text-neutral-600">
              {tp("noReturnNotice")}
            </p>
          </div>
          <p className="-mt-3 flex items-start gap-2 text-sm leading-5 text-neutral-600">
            <span aria-hidden="true" className="mt-px text-xs">
              ⓘ
            </span>
            {tp("sponsorLogoNotice")}
          </p>
        </>
      )}

      {colors.length > 1 && (
        <fieldset>
          <legend className="font-heading mb-2 text-sm font-semibold uppercase">
            {t("colorLabel")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => (
              <label key={color} className="relative">
                <input
                  type="radio"
                  name={`${formId}-color`}
                  value={color}
                  checked={selectedColor === color}
                  disabled={isAdding}
                  onChange={() => {
                    setSelectedColor(color);
                    setSelectedSize(null);
                    setQuantity(1);
                    setSizeError(null);
                  }}
                  className="peer sr-only"
                />
                <span className="font-heading border-border hover:bg-surface-alt peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-primary block cursor-pointer border px-4 py-2 text-sm font-semibold uppercase peer-checked:text-white peer-focus-visible:ring-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
                  {color}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset
        ref={sizeFieldsetRef}
        aria-describedby={sizeError ? `${formId}-size-error` : undefined}
      >
        <legend className="font-heading mb-2 text-sm font-semibold uppercase">
          {t("sizeLabel")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {sizes.map((size) => {
            const variant = variantFor(selectedColor, size);
            const isAvailable = Boolean(variant?.inStock);
            return (
              <label key={size} className="relative">
                <input
                  type="radio"
                  name={`${formId}-size`}
                  value={size}
                  checked={selectedSize === size}
                  disabled={!isAvailable || isAdding}
                  aria-label={
                    !isAvailable ? t("sizeUnavailable", { size }) : size
                  }
                  onChange={() => handleSizeSelect(size)}
                  className="peer sr-only"
                />
                <span
                  className={`font-heading border-border peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-primary block border px-4 py-2 text-sm font-semibold uppercase peer-checked:text-white peer-focus-visible:ring-2 ${isAvailable ? "hover:bg-surface-alt cursor-pointer" : "text-foreground/40 cursor-not-allowed line-through"}`}
                >
                  {size}
                </span>
              </label>
            );
          })}
        </div>
        {sizeError && (
          <p
            id={`${formId}-size-error`}
            role="alert"
            className="text-primary mt-2 text-sm"
          >
            {sizeError}
          </p>
        )}
      </fieldset>

      <div aria-live="polite">
        {selectedVariant &&
          selectedVariant.inStock &&
          !selectedVariant.lowStock && (
            <p className="text-sm font-medium">{t("inStock")}</p>
          )}
        {selectedVariant && selectedVariant.lowStock && (
          <p className="text-sm font-medium">
            ⚠ {t("lowStock", { count: selectedVariant.stock })}
          </p>
        )}
        {(isOutOfStockSelection || !hasStock) && (
          <p className="text-sm font-medium">{t("outOfStock")}</p>
        )}
      </div>

      <div>
        <p className="font-heading mb-2 text-sm font-semibold uppercase">
          {t("quantityLabel")}
        </p>
        <QuantityStepper
          value={quantity}
          max={Math.min(99, Math.max(1, selectedVariant?.stock ?? 1))}
          disabled={isAdding || !selectedVariant?.inStock}
          quantityLabel={t("quantityLabel")}
          onChange={setQuantity}
          decreaseLabel={t("quantityDecrease")}
          increaseLabel={t("quantityIncrease")}
        />
      </div>

      {addError && (
        <p role="alert" className="text-primary text-sm">
          {addError}
        </p>
      )}

      {!selectedSize && hasStock && (
        <p className="text-sm text-neutral-500">{t("selectSize")}</p>
      )}

      <div className="hidden sm:block">
        <Button
          fullWidth
          disabled={!canAddToCart}
          aria-disabled={!canAddToCart}
          onClick={handleAddToCart}
        >
          {isAdding ? t("adding") : t("addToCart")}
        </Button>
      </div>

      {/* Barre CTA sticky mobile — CTA toujours accessible sans remonter en haut. */}
      <div className="bg-surface border-border fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t px-4 py-3 sm:hidden">
        <p className="font-heading text-lg font-semibold">
          {selectedVariant
            ? formatPriceCents(
                selectedVariant.priceCents,
                selectedVariant.currency,
                locale,
              )
            : formatPriceCents(minPrice, currency, locale)}
        </p>
        <Button
          disabled={!canAddToCart}
          aria-disabled={!canAddToCart}
          onClick={handleAddToCart}
          className="flex-1"
        >
          {isAdding ? t("adding") : t("addToCart")}
        </Button>
      </div>
      <div className="h-16 sm:hidden" aria-hidden="true" />

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
