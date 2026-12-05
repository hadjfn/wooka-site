/** Query prices are cents; price fields are euros. Keep both conversions explicit. */
export function parsePriceCents(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return undefined;
  const cents = Number(value);
  return Number.isSafeInteger(cents) && cents <= 100_000_000
    ? cents
    : undefined;
}

export function priceCentsToInput(value: string | null): string {
  const cents = parsePriceCents(value);
  return cents === undefined ? "" : String(cents / 100);
}

export function priceInputToCents(value: string): number | undefined {
  const euros = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(euros)) return undefined;
  const cents = Math.round(Number(euros) * 100);
  return Number.isSafeInteger(cents) && cents <= 100_000_000
    ? cents
    : undefined;
}

const SIZE_ORDER = [
  "XXS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "2XL",
  "XXXL",
  "3XL",
  "4XL",
  "5XL",
  "Unique",
];
export function compareSizes(a: string, b: string): number {
  const rank = (size: string) => {
    const index = SIZE_ORDER.indexOf(size);
    return index < 0 ? SIZE_ORDER.length : index;
  };
  return rank(a) - rank(b) || a.localeCompare(b, "fr", { numeric: true });
}
