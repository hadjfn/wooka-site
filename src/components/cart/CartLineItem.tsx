"use client";

import { FlockingSummary } from "@/components/product/FlockingSummary";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useCart } from "@/lib/cart-context";
import { useTranslations, useLocale } from "next-intl";
import type { CartItemDTO } from "@/server/dto/cart";
import { formatPriceCents } from "@/lib/format";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { Badge } from "@/components/ui/Badge";

export function CartLineItem({
  item,
  isPending,
  disabled = false,
  isHighlighted,
  onQuantityChange,
  onRemove,
}: {
  item: CartItemDTO;
  isPending: boolean;
  disabled?: boolean;
  isHighlighted: boolean;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("Cart");
  const locale = useLocale();
  const { closeCart } = useCart();
  const isUnavailable = item.availableStock <= 0;
  const isStockShort = item.quantity > item.availableStock;

  return (
    <li
      aria-busy={isPending}
      className={[
        "border-border flex gap-3 border-b py-4 transition-opacity",
        isPending ? "opacity-50" : "",
        isHighlighted ? "bg-surface-alt" : "",
      ].join(" ")}
    >
      <div className="bg-surface-alt relative h-20 w-20 shrink-0">
        {item.thumbnail ? (
          <Image
            src={item.thumbnail}
            alt=""
            fill
            sizes="80px"
            className="object-cover"
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-heading text-sm font-semibold uppercase">
          <Link
            href={`/produits/${item.productSlug}`}
            onClick={closeCart}
            className="hover:underline focus-visible:outline-2"
          >
            {item.productName}
          </Link>
        </p>
        <p className="text-foreground/70 text-sm">
          {item.color} — {item.size}
        </p>
        <FlockingSummary {...item} />
        {isStockShort && (
          <Badge tone="primary">
            {isUnavailable
              ? t("outOfStockBadge")
              : t("availableQuantity", { count: item.availableStock })}
          </Badge>
        )}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <QuantityStepper
            value={item.quantity}
            max={Math.min(99, Math.max(1, item.availableStock))}
            disabled={disabled || isPending || isUnavailable}
            onChange={onQuantityChange}
            quantityLabel={t("quantityLabel", {
              name: item.productName,
              size: item.size,
            })}
            decreaseLabel={t("quantityDecrease", {
              name: item.productName,
              size: item.size,
            })}
            increaseLabel={t("quantityIncrease", {
              name: item.productName,
              size: item.size,
            })}
          />
          <p className="font-heading text-sm font-semibold">
            {formatPriceCents(item.lineTotalCents, item.currency, locale)}
          </p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled || isPending}
          aria-label={t("removeLabel", { name: item.productName })}
          className="text-foreground/70 focus-visible:ring-primary mt-1 self-start text-sm underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          {t("remove")}
        </button>
      </div>
    </li>
  );
}
