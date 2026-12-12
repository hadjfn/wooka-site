const assert = require("node:assert/strict");
const base = new URL(process.argv[2] || "http://localhost:3001").origin;
// Public address the deployment is configured with (custom domain by default).
const expectedSite = process.env.EXPECTED_SITE_URL || "https://www.wookaesport.fr";
const salesOpen = process.argv.includes("--sales-open");
let checks = 0;
async function request(path, status = 200) {
  const r = await fetch(base + path, {
    redirect: "manual",
    headers: { "accept-language": "fr" },
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(
    r.status,
    status,
    `${path}: HTTP ${r.status}, attendu ${status}`,
  );
  checks++;
  console.log(`OK — ${path} (${status})`);
  return r;
}
async function main() {
  for (const path of [
    "/",
    "/en",
    "/le-club",
    "/contact",
    "/nos-partenaires",
    "/produits/maillot-collector-2027",
    "/compte/connexion",
    "/retractation",
    "/cgv",
    "/mentions-legales",
    "/politique-de-confidentialite",
  ]) {
    const html = await (await request(path)).text();
    assert(!html.includes("Mode test ·"), `${path}: bandeau de test inattendu`);
    if (["/", "/en", "/contact"].includes(path)) {
      const canonical = html.match(/<link rel="canonical" href="([^"]+)/)?.[1];
      assert.equal(
        canonical?.replace(/\/$/, ""),
        (expectedSite + path).replace(/\/$/, ""),
      );
    }
  }
  for (const locale of ["", "/en"]) {
    const response = await request(`${locale}/boutique`, 307);
    assert.equal(new URL(response.headers.get("location"), base).pathname, `${locale}/produits/maillot-collector-2027`);
    const legacy = await request(`${locale}/produits/maillot-collector-2026`, 307);
    assert.equal(new URL(legacy.headers.get("location"), base).pathname, `${locale}/produits/maillot-collector-2027`);
  }
  for (const path of ["/dev", "/en/dev"]) await request(path, 404);
  for (const path of ["/admin", "/compte/commandes"]) await request(path, 307);
  for (const path of [
    "/api/admin/orders",
    "/api/admin/products",
    "/api/orders",
  ])
    await request(path, 401);
  const status = await (await request("/api/legal/status")).json();
  assert.equal(status.salesReady, salesOpen, "Ouverture des ventes inattendue");
  assert.equal(status.testCheckoutAvailable, false);
  const sitemap = await (await request("/sitemap.xml")).text();
  assert(sitemap.includes(expectedSite));
  assert(!sitemap.includes("localhost") && !sitemap.includes("/admin"));
  await request("/robots.txt");
  const manifest = await (await request("/manifest.webmanifest")).json();
  for (const icon of manifest.icons) {
    const response = await request(icon.src);
    assert(response.headers.get("content-type")?.startsWith("image/"));
  }
  for (const path of [
    "/opengraph-image.jpg",
    "/_next/image?url=%2Fbrand%2Flogo-wooka-carre.png&w=256&q=75",
  ]) {
    const response = await request(path);
    assert(response.headers.get("content-type")?.startsWith("image/"));
    assert((await response.arrayBuffer()).byteLength > 0);
  }
  console.log(
    `SUCCÈS — ${checks} contrôles HTTP de version compilée. Aucune donnée modifiée.`,
  );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
