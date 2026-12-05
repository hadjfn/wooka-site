const { loadEnvConfig } = require("@next/env");
loadEnvConfig(process.cwd());
const isLocal = (value) => {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(value).hostname,
    );
  } catch {
    return false;
  }
};
const env = process.env;
const checks = {
  "Mode développement explicite": env.WOOKA_DEV_MODE === "true",
  "Application locale":
    isLocal(env.NEXT_PUBLIC_SITE_URL) && isLocal(env.NEXTAUTH_URL),
  "Base PostgreSQL locale": isLocal(env.DATABASE_URL),
  "Aucun environnement Vercel": !env.VERCEL,
  "Secret de session": !!env.NEXTAUTH_SECRET,
  "Secret panier": !!env.CART_COOKIE_SECRET,
  "Clé Stripe de test":
    /^sk_test_[A-Za-z0-9]{16,}$/.test(env.STRIPE_SECRET_KEY || "") &&
    !/not_configured|placeholder|example|replace/i.test(
      env.STRIPE_SECRET_KEY || "",
    ),
  "Signature webhook Stripe": /^whsec_/.test(env.STRIPE_WEBHOOK_SECRET || ""),
};
for (const [label, ok] of Object.entries(checks))
  console.log(`${ok ? "OK" : "À CONFIGURER"} — ${label}`);
console.log(
  "Boîte locale : http://localhost:3000/dev (aucun e-mail réellement envoyé).",
);
if (env.STRIPE_SECRET_KEY?.startsWith("sk_live_")) {
  console.error("Clé live refusée : utilisez une clé de test.");
  process.exitCode = 1;
} else if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
