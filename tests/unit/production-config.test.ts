import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  paymentConfigProblems,
  productionPaymentReady,
} from "@/lib/production-config";
import { salesReady } from "@/lib/legal/config";

beforeEach(() => {
  const fixture = {
    VERCEL_ENV: "production",
    WOOKA_DEV_MODE: "false",
    LEGAL_LAUNCH_APPROVED: "true",
    STRIPE_SECRET_KEY: "sk_live_abcdefghijklmnopqrstuv",
    STRIPE_WEBHOOK_SECRET: "whsec_abcdefghijklmnopqrstuv",
    RESEND_API_KEY: "re_abcdefghijklmnopqrstuv",
    MAIL_FROM: "Wooka <orders@wooka.test>",
    LEGAL_SHIPPING_JSON: JSON.stringify({
      countries: ["FR"],
      feeCents: 500,
      minDays: 3,
      maxDays: 7,
    }),
    LEGAL_SELLER_NAME: "Société Exemple",
    LEGAL_SELLER_FORM: "SAS",
    LEGAL_REGISTRATION: "123 456 789 RCS Paris",
    LEGAL_ADDRESS: "1 rue de l'Exemple, 75001 Paris",
    LEGAL_PUBLICATION_DIRECTOR: "Jane Doe",
    LEGAL_TAX_NOTICE: "TVA intracommunautaire FR00123456789",
    LEGAL_RETURN_ADDRESS: "1 rue de l'Exemple, 75001 Paris",
    LEGAL_RETURN_COSTS: "À la charge du client, sauf défaut.",
    LEGAL_DELIVERY_POLICY:
      "France métropolitaine, 5 € TTC, 3 à 7 jours ouvrés.",
    LEGAL_MEDIATOR_NAME: "Médiateur Exemple",
    LEGAL_MEDIATOR_ADDRESS: "1 avenue Exemple, 75002 Paris",
    LEGAL_MEDIATOR_URL: "https://mediator.test",
  };
  for (const [key, value] of Object.entries(fixture)) vi.stubEnv(key, value);
});
afterEach(() => vi.unstubAllEnvs());

describe("production checkout release gate", () => {
  it("accepts a configured and explicitly approved live checkout", () => {
    expect(productionPaymentReady()).toBe(true);
    expect(salesReady()).toBe(true);
  });
  it.each([
    ["STRIPE_SECRET_KEY", "sk_test_abcdefghijklmnopqrstuv"],
    ["STRIPE_WEBHOOK_SECRET", "wrong"],
    ["RESEND_API_KEY", ""],
    ["MAIL_FROM", "Wooka <onboarding@resend.dev>"],
    ["MAIL_FROM", "orders@example.com"],
    ["MAIL_FROM", "invalid"],
  ])("blocks incomplete or test production configuration: %s", (key, value) => {
    vi.stubEnv(key, value);
    expect(productionPaymentReady()).toBe(false);
    expect(salesReady()).toBe(false);
  });
  it("accepts keys pasted with a stray space or line break", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", " sk_live_abcdefghijklmnopqrstuv\n");
    vi.stubEnv("RESEND_API_KEY", "re_abcdefghijklmnopqrstuv ");
    expect(productionPaymentReady()).toBe(true);
    expect(paymentConfigProblems()).toEqual([]);
  });
  it("accepts a restricted live Stripe key (rk_live_)", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "rk_live_abcdefghijklmnopqrstuv");
    expect(productionPaymentReady()).toBe(true);
  });
  it("names the failing key without printing it", () => {
    const secret = "sk_test_abcdefghijklmnopqrstuv";
    vi.stubEnv("STRIPE_SECRET_KEY", secret);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "we_abcdefghijklmnopqrstuv");
    const problems = paymentConfigProblems();
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^STRIPE_SECRET_KEY : .*TEST/);
    expect(problems[1]).toMatch(/^STRIPE_WEBHOOK_SECRET : .*we_/);
    expect(problems.join(" ")).not.toContain("abcdefghij");
  });
  it("opens sales without a consumer mediator (owner's decision)", () => {
    vi.stubEnv("LEGAL_MEDIATOR_NAME", "");
    vi.stubEnv("LEGAL_MEDIATOR_ADDRESS", "");
    vi.stubEnv("LEGAL_MEDIATOR_URL", "");
    expect(salesReady()).toBe(true);
  });
  it("requires every mediator detail once one is entered", () => {
    vi.stubEnv("LEGAL_MEDIATOR_ADDRESS", "");
    expect(salesReady()).toBe(false);
  });
  it("does not open sales just because the live keys exist", () => {
    vi.stubEnv("LEGAL_LAUNCH_APPROVED", "false");
    expect(salesReady()).toBe(false);
  });
  it("requires real shipping and seller details independently of payment keys", () => {
    vi.stubEnv("LEGAL_SHIPPING_JSON", "");
    expect(salesReady()).toBe(false);
    vi.stubEnv(
      "LEGAL_SHIPPING_JSON",
      JSON.stringify({
        countries: ["FR"],
        feeCents: 500,
        minDays: 3,
        maxDays: 7,
      }),
    );
    // Seller and return details have public defaults; a drafting value still blocks.
    vi.stubEnv("LEGAL_RETURN_ADDRESS", "À renseigner");
    expect(salesReady()).toBe(false);
  });
  it.each([
    ["LEGAL_SELLER_NAME", "Test"],
    ["LEGAL_MEDIATOR_NAME", "À renseigner"],
    ["LEGAL_MEDIATOR_URL", "not-a-url"],
  ])("does not accept a drafting value for %s", (key, value) => {
    vi.stubEnv(key, value);
    expect(salesReady()).toBe(false);
  });
});
