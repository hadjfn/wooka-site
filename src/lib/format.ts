/**
 * Formatage monétaire partagé — toutes les valeurs applicatives sont en
 * centimes (Int), jamais en float, pour éviter les erreurs d'arrondi
 * (cf. schéma Prisma `priceCents`). Ce helper est le seul endroit qui
 * convertit centimes → affichage localisé.
 */
export function formatPriceCents(
  cents: number,
  currency: string,
  locale: string,
): string {
  return new Intl.NumberFormat(locale === "en" ? "en-GB" : "fr-FR", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

export function formatPriceRange(
  minCents: number,
  maxCents: number,
  currency: string,
  locale: string,
): string {
  if (minCents === maxCents) {
    return formatPriceCents(minCents, currency, locale);
  }
  return `${formatPriceCents(minCents, currency, locale)} – ${formatPriceCents(maxCents, currency, locale)}`;
}
