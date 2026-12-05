import { isLocalDevMode } from "@/lib/dev-mode";
import { z } from "zod";

const country = z.string().regex(/^[A-Z]{2}$/);
const zone = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{2,40}$/),
  labelFr: z.string().trim().min(2).max(80),
  labelEn: z.string().trim().min(2).max(80),
  countries: z.array(country).min(1).max(250),
  feeCents: z.number().int().min(0).max(100000),
  minDays: z.number().int().min(1).max(365),
  maxDays: z.number().int().min(1).max(365),
});

const zonesSchema = z
  .object({ zones: z.array(zone).min(1).max(5) })
  .superRefine((value, context) => {
    const ids = new Set<string>();
    const countries = new Set<string>();
    for (const [index, shippingZone] of value.zones.entries()) {
      if (shippingZone.minDays > shippingZone.maxDays)
        context.addIssue({
          code: "custom",
          path: ["zones", index, "maxDays"],
          message: "Le délai maximal doit être supérieur au délai minimal.",
        });
      if (ids.has(shippingZone.id))
        context.addIssue({
          code: "custom",
          path: ["zones", index, "id"],
          message: "Chaque zone de livraison doit avoir un identifiant unique.",
        });
      ids.add(shippingZone.id);
      for (const destination of shippingZone.countries) {
        if (countries.has(destination))
          context.addIssue({
            code: "custom",
            path: ["zones", index, "countries"],
            message:
              "Un pays ne peut appartenir qu’à une seule zone de livraison.",
          });
        countries.add(destination);
      }
    }
  });

const legacySchema = z
  .object({
    countries: z.array(country).min(1),
    feeCents: z.number().int().min(0).max(100000),
    minDays: z.number().int().min(1).max(365),
    maxDays: z.number().int().min(1).max(365),
  })
  .refine((value) => value.minDays <= value.maxDays);

export type ShippingZone = z.infer<typeof zone>;
export type ShippingConfig = z.infer<typeof zonesSchema>;

const localFixture: ShippingConfig = {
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
      id: "united-kingdom",
      labelFr: "Royaume-Uni",
      labelEn: "United Kingdom",
      countries: ["GB"],
      feeCents: 1900,
      minDays: 5,
      maxDays: 10,
    },
    {
      id: "maghreb",
      labelFr: "Maghreb",
      labelEn: "Maghreb",
      countries: ["DZ", "MA", "TN"],
      feeCents: 2380,
      minDays: 7,
      maxDays: 14,
    },
    {
      id: "north-america",
      labelFr: "États-Unis et Canada",
      labelEn: "United States and Canada",
      countries: ["US", "CA"],
      feeCents: 3519,
      minDays: 7,
      maxDays: 15,
    },
  ],
};

/**
 * Delivery zones configured by the merchant. A country belongs to exactly one
 * zone, so the server can create a Checkout Session with one safe rate.
 */
export function shippingConfig(): ShippingConfig | null {
  // Explicit development fixture, never used by a hosted or live store. Its
  // delivery windows are test estimates only, not customer-facing promises.
  if (isLocalDevMode() && !process.env.LEGAL_SHIPPING_JSON) return localFixture;

  try {
    const raw = JSON.parse(process.env.LEGAL_SHIPPING_JSON || "null");
    const parsed = zonesSchema.safeParse(raw);
    if (parsed.success) return parsed.data;

    // Legacy one-zone configuration remains readable until the hosting value
    // is migrated. It is never emitted when writing the new configuration.
    const legacy = legacySchema.safeParse(raw);
    if (!legacy.success) return null;
    return {
      zones: [
        {
          id: "standard",
          labelFr: "Livraison standard",
          labelEn: "Standard delivery",
          ...legacy.data,
        },
      ],
    };
  } catch {
    return null;
  }
}

export function shippingZoneForCountry(
  countryCode: string | undefined,
  config = shippingConfig(),
): ShippingZone | null {
  if (!config) return null;
  const normalized = countryCode?.trim().toUpperCase();
  if (!normalized) return config.zones.length === 1 ? config.zones[0] : null;
  return (
    config.zones.find((shippingZone) =>
      shippingZone.countries.includes(normalized),
    ) ?? null
  );
}
