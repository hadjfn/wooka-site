import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isLocalDevMode, missingTestConfig } from "@/lib/dev-mode";
import { salesReady } from "@/lib/legal/config";
import { shippingConfig } from "@/lib/legal/shipping";
beforeEach(() => {
  vi.stubEnv("WOOKA_DEV_MODE", "true");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5433/test");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abcdefghijklmnopqrstuv");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
  vi.stubEnv("LEGAL_SHIPPING_JSON", "");
  vi.stubEnv("LEGAL_LAUNCH_APPROVED", "false");
});
afterEach(() => vi.unstubAllEnvs());
describe("isolated development checkout", () => {
  it("allows local Stripe test without approving a commercial launch", () => {
    expect(isLocalDevMode()).toBe(true);
    expect(salesReady()).toBe(true);
    expect(shippingConfig()?.zones[0]?.feeCents).toBe(759);
    expect(shippingConfig()?.zones.map((zone) => zone.id)).toEqual([
      "france",
      "united-kingdom",
      "maghreb",
      "north-america",
    ]);
  });
  it.each([
    ["VERCEL", "1"],
    ["DATABASE_URL", "postgresql://x:x@production.example/db"],
    ["NEXT_PUBLIC_SITE_URL", "https://wooka-shop.vercel.app"],
    ["NEXTAUTH_URL", "https://wooka-shop.vercel.app"],
  ])("fails closed with non-local %s", (key, value) => {
    vi.stubEnv(key, value);
    expect(isLocalDevMode()).toBe(false);
    expect(salesReady()).toBe(false);
    expect(shippingConfig()).toBeNull();
  });
  it.each(["sk_live_abcdefghijklmnopqrstuv", "", "sk_test_not_configured"])(
    "never enables checkout with %s",
    (key) => {
      vi.stubEnv("STRIPE_SECRET_KEY", key);
      expect(salesReady()).toBe(false);
      expect(missingTestConfig()).toContain("STRIPE_SECRET_KEY");
    },
  );
  it("requires a webhook secret even in test mode", () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect(salesReady()).toBe(false);
  });
});
