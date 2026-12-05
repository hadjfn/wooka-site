import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shippingConfig, shippingZoneForCountry } from "@/lib/legal/shipping";

beforeEach(() => {
  vi.stubEnv("WOOKA_DEV_MODE", "false");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("LEGAL_SHIPPING_JSON", "");
});

afterEach(() => vi.unstubAllEnvs());

const zones = {
  zones: [
    {
      id: "france",
      labelFr: "France",
      labelEn: "France",
      countries: ["FR"],
      feeCents: 759,
      minDays: 3,
      maxDays: 7,
    },
    {
      id: "uk",
      labelFr: "Royaume-Uni",
      labelEn: "United Kingdom",
      countries: ["GB"],
      feeCents: 1900,
      minDays: 5,
      maxDays: 10,
    },
  ],
};

describe("delivery zones", () => {
  it("maps each country to its exact configured zone", () => {
    vi.stubEnv("LEGAL_SHIPPING_JSON", JSON.stringify(zones));
    expect(shippingZoneForCountry("fr")?.feeCents).toBe(759);
    expect(shippingZoneForCountry("GB")?.feeCents).toBe(1900);
    expect(shippingZoneForCountry("US")).toBeNull();
  });

  it("rejects overlapping countries and invalid ranges", () => {
    vi.stubEnv(
      "LEGAL_SHIPPING_JSON",
      JSON.stringify({
        zones: [
          zones.zones[0],
          {
            ...zones.zones[1],
            countries: ["FR"],
            minDays: 10,
            maxDays: 5,
          },
        ],
      }),
    );
    expect(shippingConfig()).toBeNull();
  });

  it("keeps an existing single-zone configuration readable", () => {
    vi.stubEnv(
      "LEGAL_SHIPPING_JSON",
      JSON.stringify({
        countries: ["FR"],
        feeCents: 500,
        minDays: 3,
        maxDays: 7,
      }),
    );
    expect(shippingZoneForCountry("FR")?.id).toBe("standard");
  });
});
