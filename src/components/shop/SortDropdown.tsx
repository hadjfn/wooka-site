"use client";

import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import type { ProductSort } from "@/server/dto/catalog";

const SORT_OPTIONS: ProductSort[] = [
  "newest",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
];

/**
 * Menu de tri — modifie l'URL (query param `sort`) pour permettre le partage
 * de lien et le bouton retour (cf. docs/ux/02-plp-collection.md). Un
 * `<select>` natif reste accessible et utilisable au clavier comme au
 * tactile sans nécessiter un composant listbox custom.
 */
export function SortDropdown({ currentSort }: { currentSort: ProductSort }) {
  const t = useTranslations("Shop");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function handleChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", value);
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="sort-select"
        className="font-heading text-sm font-semibold uppercase"
      >
        {t("sortLabel")}
      </label>
      <select
        id="sort-select"
        value={currentSort}
        onChange={(event) => handleChange(event.target.value)}
        className="border-border bg-surface focus-visible:ring-primary h-10 border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {t(`sort${toKey(option)}`)}
          </option>
        ))}
      </select>
    </div>
  );
}

function toKey(sort: ProductSort): string {
  switch (sort) {
    case "price_asc":
      return "PriceAsc";
    case "price_desc":
      return "PriceDesc";
    case "name_asc":
      return "NameAsc";
    case "name_desc":
      return "NameDesc";
    case "newest":
    default:
      return "Newest";
  }
}
