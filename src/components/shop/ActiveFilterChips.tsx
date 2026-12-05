"use client";

import { useTranslations, useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";

import { formatPriceCents } from "@/lib/format";
import { parsePriceCents } from "@/lib/catalog-filters";

const FILTER_KEYS = ["q", "size", "color", "minPrice", "maxPrice"] as const;

/** Chips des filtres actifs — suppression individuelle rapide (reconnaissance plutôt que rappel). */
export function ActiveFilterChips() {
  const t = useTranslations("Shop");
  const locale = useLocale();
  function formatLabel(key: string, value: string): string {
    if (key === "minPrice" || key === "maxPrice") {
      const cents = parsePriceCents(value);
      return `${t(key === "minPrice" ? "priceMinShort" : "priceMaxShort")}: ${cents === undefined ? value : formatPriceCents(cents, "eur", locale)}`;
    }
    return value;
  }
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const active: { key: string; value: string }[] = [];
  for (const key of FILTER_KEYS) {
    const value = searchParams.get(key);
    if (value) active.push({ key, value });
  }

  if (active.length === 0) return null;

  function removeFilter(key: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete(key);
    params.delete("page");
    router.push(
      params.toString() ? `${pathname}?${params.toString()}` : pathname,
    );
  }

  return (
    <ul className="mb-4 flex flex-wrap gap-2" aria-label={t("filtersTitle")}>
      {active.map(({ key, value }) => (
        <li key={key}>
          <button
            type="button"
            onClick={() => removeFilter(key)}
            aria-label={t("activeFilterRemove", {
              label: formatLabel(key, value),
            })}
            className="border-border bg-surface flex items-center gap-2 border px-3 py-1 text-sm"
          >
            {formatLabel(key, value)}
            <span aria-hidden="true">✕</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
