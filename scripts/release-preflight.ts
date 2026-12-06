import { loadEnvConfig } from "@next/env";
import { isLoopbackUrl } from "../src/lib/dev-mode";
import { missingLegalDetails } from "../src/lib/legal/config";
import { shippingConfig } from "../src/lib/legal/shipping";
import {
  paymentConfigProblems,
  productionPaymentReady,
} from "../src/lib/production-config";

loadEnvConfig(process.cwd());
const env = process.env;
const launch = process.argv.includes("--launch");
function publicHttps(value?: string) {
  try {
    const url = new URL(value || "");
    return (
      url.protocol === "https:" &&
      !isLoopbackUrl(value) &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}
function remoteDatabase(value?: string) {
  try {
    const url = new URL(value || "");
    return (
      ["postgres:", "postgresql:"].includes(url.protocol) &&
      !isLoopbackUrl(value) &&
      ["require", "verify-ca", "verify-full"].includes(
        url.searchParams.get("sslmode") || "",
      )
    );
  } catch {
    return false;
  }
}
const checks: [string, boolean][] = [
  ["Mode de développement désactivé", env.WOOKA_DEV_MODE !== "true"],
  ["URL publique HTTPS", publicHttps(env.NEXT_PUBLIC_SITE_URL)],
  [
    "URL Auth identique à l’URL publique",
    publicHttps(env.NEXTAUTH_URL) &&
      env.NEXTAUTH_URL?.replace(/\/$/, "") ===
        env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, ""),
  ],
  ["Base PostgreSQL distante avec TLS", remoteDatabase(env.DATABASE_URL)],
  [
    "Secret de session dédié (32 caractères minimum)",
    (env.NEXTAUTH_SECRET?.length ?? 0) >= 32,
  ],
  [
    "Secret panier dédié et distinct",
    (env.CART_COOKIE_SECRET?.length ?? 0) >= 32 &&
      env.CART_COOKIE_SECRET !== env.NEXTAUTH_SECRET,
  ],
];
if (launch) {
  checks.push(
    [
      "Validation explicite de l’ouverture",
      env.LEGAL_LAUNCH_APPROVED === "true",
    ],
    [
      "Clés Stripe live, webhook et expéditeur de production",
      productionPaymentReady(),
    ],
    [
      "Tarif et zone de livraison explicites",
      !!env.LEGAL_SHIPPING_JSON && !!shippingConfig(),
    ],
    ...missingLegalDetails().map((label): [string, boolean] => [label, false]),
  );
} else {
  checks.push([
    "Ventes fermées pendant la préparation",
    env.LEGAL_LAUNCH_APPROVED !== "true",
  ]);
}
for (const [label, ok] of checks)
  console.log(`${ok ? "OK" : "BLOQUANT"} — ${label}`);
if (launch && !productionPaymentReady())
  for (const problem of paymentConfigProblems())
    console.log(`   → ${problem}`);
console.log(
  "Contrôle de configuration uniquement : aucune écriture, aucun déploiement et aucune valeur de secret affichée.",
);
console.log(
  "L’état du webhook, le domaine e-mail, les sauvegardes et le compte administrateur doivent aussi être vérifiés chez les prestataires.",
);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
