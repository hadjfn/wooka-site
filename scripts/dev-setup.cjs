const { loadEnvConfig } = require("@next/env");
const { spawnSync } = require("node:child_process");
loadEnvConfig(process.cwd());
const local = (v) => {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(v).hostname);
  } catch {
    return false;
  }
};
if (
  process.env.WOOKA_DEV_MODE !== "true" ||
  process.env.VERCEL ||
  !local(process.env.DATABASE_URL) ||
  !local(process.env.NEXT_PUBLIC_SITE_URL) ||
  !local(process.env.NEXTAUTH_URL)
)
  throw Error(
    "Configuration locale explicite requise. Aucune base distante ne sera modifiée.",
  );
for (const [cmd, args] of [
  ["docker", ["compose", "up", "-d", "--wait"]],
  ["npx", ["prisma", "generate"]],
  ["npx", ["prisma", "migrate", "deploy"]],
  ["npx", ["tsx", "prisma/seed.ts"]],
]) {
  const p = spawnSync(cmd, args, { stdio: "inherit", env: process.env });
  if (p.status !== 0) process.exit(p.status || 1);
}
console.log(
  "Développement prêt. Lancez npm run dev puis ouvrez http://localhost:3000/dev.",
);
