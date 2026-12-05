const { loadEnvConfig } = require("@next/env");
const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const readline = require("node:readline");
loadEnvConfig(process.cwd());

const local = (value) => {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(value).hostname,
    );
  } catch {
    return false;
  }
};
if (
  process.env.WOOKA_DEV_MODE !== "true" ||
  process.env.VERCEL ||
  !local(process.env.DATABASE_URL) ||
  !local(process.env.NEXT_PUBLIC_SITE_URL) ||
  !local(process.env.NEXTAUTH_URL) ||
  !/^sk_test_[A-Za-z0-9]{16,}$/.test(process.env.STRIPE_SECRET_KEY || "")
) {
  console.error(
    "Relais réservé au développement local avec une clé Stripe de test.",
  );
  process.exit(1);
}
const env = { ...process.env, STRIPE_API_KEY: process.env.STRIPE_SECRET_KEY };
let secret;
try {
  secret = execFileSync(
    "stripe",
    ["listen", "--print-secret", "--skip-update"],
    {
      env,
      encoding: "utf8",
      timeout: 30000,
      stdio: ["ignore", "pipe", "pipe"],
    },
  ).trim();
  if (!/^whsec_[A-Za-z0-9]+$/.test(secret)) throw new Error("Invalid secret");
} catch {
  console.error(
    "Connexion impossible : vérifiez la clé de test et l’installation de la CLI officielle Stripe.",
  );
  process.exit(1);
}
const envPath = ".env";
let text = fs.readFileSync(envPath, "utf8");
const entry = `STRIPE_WEBHOOK_SECRET="${secret}"`;
text = /^STRIPE_WEBHOOK_SECRET=.*$/m.test(text)
  ? text.replace(/^STRIPE_WEBHOOK_SECRET=.*$/m, entry)
  : `${text.trimEnd()}\n${entry}\n`;
fs.writeFileSync(envPath, text, { mode: 0o600 });
fs.chmodSync(envPath, 0o600);
console.log(
  "Signature webhook enregistrée dans .env. Gardez ce relais ouvert pendant les paiements de test.",
);
const child = spawn(
  "stripe",
  [
    "listen",
    "--skip-update",
    "--events-from",
    "@self",
    "--events",
    "checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired",
    "--forward-to",
    new URL("/api/webhooks/stripe", process.env.NEXT_PUBLIC_SITE_URL).href,
  ],
  { env, stdio: ["ignore", "pipe", "pipe"] },
);
for (const stream of [child.stdout, child.stderr]) {
  readline.createInterface({ input: stream }).on("line", (line) => {
    console.log(
      line.replace(
        /(?:whsec_|(?:sk|rk|pk)_(?:test|live)_)[A-Za-z0-9]+/g,
        "[secret masqué]",
      ),
    );
  });
}
child.on("error", () => {
  console.error("Le relais Stripe n’a pas pu démarrer.");
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 0;
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
