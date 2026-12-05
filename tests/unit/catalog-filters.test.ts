import { describe, expect, it } from "vitest";
import {
  parsePriceCents,
  priceCentsToInput,
  priceInputToCents,
} from "@/lib/catalog-filters";

describe("catalogue : euros saisis et centimes dans l’URL", () => {
  it.each(["3950", "29", "0", "100000000"])(
    "conserve le prix après affichage et nouvelle application (%s centimes)",
    (value) => {
      expect(priceInputToCents(priceCentsToInput(value))).toBe(Number(value));
    },
  );
  it("affiche 39,50 € et n’applique jamais un second facteur 100", () => {
    expect(priceCentsToInput("3950")).toBe("39.5");
    expect(priceInputToCents("39,50")).toBe(3950);
    expect(priceInputToCents("0.29")).toBe(29);
  });
  it.each([
    "",
    "-1",
    "Infinity",
    "NaN",
    "12abc",
    "1.5",
    "999999999999999999999",
    ["12", "34"],
  ])("ignore un paramètre prix invalide %j", (value) => {
    expect(parsePriceCents(value)).toBeUndefined();
  });
  it.each(["", "-0.5", "1.005", "Infinity", "1e6", "1 000", "1000000.01"])(
    "refuse une saisie non monétaire %s",
    (value) => {
      expect(priceInputToCents(value)).toBeUndefined();
    },
  );
});
