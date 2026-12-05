// Explicit one-off release step. Credentials remain inside Vercel.
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const migrationName = "20260930120000_checkout_attempts_and_fulfillment";
// Public production addresses. The Vercel address stays accepted while the
// custom domain is being connected, so publication never stops in between.
const PRODUCTION_SITE_URLS = [
  "https://www.wookaesport.fr",
  "https://wookaesport.fr",
  "https://wooka-shop.vercel.app",
];

async function main() {
  if (process.env.VERCEL_ENV !== "production") {
    console.log("Preview/local build: no production migration.");
    return;
  }
  if (
    process.env.VERCEL !== "1" ||
    process.env.VERCEL_ENV !== "production" ||
    !PRODUCTION_SITE_URLS.includes(process.env.NEXT_PUBLIC_SITE_URL ?? "") ||
    process.env.WOOKA_DEV_MODE === "true"
  ) {
    throw new Error(
      "This release step requires the Wooka Vercel production environment with local test mode disabled.",
    );
  }
  const preflight = spawnSync(
    process.execPath,
    [
      require.resolve("tsx/cli"),
      "scripts/release-preflight.ts",
      ...(process.env.LEGAL_LAUNCH_APPROVED === "true" ? ["--launch"] : []),
    ],
    { env: process.env, stdio: "inherit", timeout: 30000 },
  );
  if (preflight.status !== 0)
    throw new Error("Production configuration preflight failed.");
  const { PrismaClient } = require("@prisma/client");
  const db = new PrismaClient();
  try {
    const applied =
      await db.$queryRaw`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    const names = new Set(applied.map((row) => row.migration_name));
    const pending = fs
      .readdirSync("prisma/migrations", { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !names.has(entry.name))
      .map((entry) => entry.name);
    if (!pending.length) {
      console.log("Release check: database migrations already up to date.");
      return;
    }
    if (process.env.WOOKA_RELEASE_MIGRATION !== migrationName)
      throw new Error("Pending migration requires an explicit release flag.");
    if (pending.length !== 1 || pending[0] !== migrationName)
      throw new Error(
        "Unexpected pending migrations; manual review is required.",
      );
    if (
      process.env.STRIPE_SECRET_KEY ||
      process.env.STRIPE_WEBHOOK_SECRET ||
      process.env.LEGAL_LAUNCH_APPROVED === "true"
    )
      throw new Error(
        "Payments may be active; this migration requires a separate release review.",
      );
    const [counts] =
      await db.$queryRaw`SELECT (SELECT count(*)::int FROM orders) AS orders, (SELECT count(*)::int FROM checkout_agreements) AS attempts`;
    if (counts.orders !== 0 || counts.attempts !== 0)
      throw new Error(
        "Existing orders or checkout attempts require a separate migration review.",
      );
    console.log(
      "Release check: payments disabled, no orders or checkout attempts; reviewed migration is safe to apply.",
    );
    await db.$disconnect();
    const result = spawnSync(
      process.execPath,
      [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
      { encoding: "utf8", env: process.env, timeout: 120000 },
    );
    // Never print the process environment or database connection strings.
    if (result.status !== 0)
      throw new Error(
        "Prisma migration failed. Publication has been stopped; inspect migration status securely.",
      );
    console.log("Reviewed database migration applied successfully.");
  } finally {
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "Wooka release preflight failed; no domain promotion should be performed. Review the deployment configuration and database state.",
  );
  process.exitCode = 1;
});
