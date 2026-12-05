import type { Locale } from "@/server/services/catalog";

/** Résout la locale à partir d'un `?locale=fr|en` de query string (défaut : "fr"). */
export function resolveLocaleFromSearchParams(searchParams: URLSearchParams): Locale {
  const raw = searchParams.get("locale");
  return raw === "en" ? "en" : "fr";
}
