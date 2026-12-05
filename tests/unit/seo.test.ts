import { describe, expect, it } from "vitest";
import { buildAlternates, buildPageMetadata, SITE_URL, summarizeDescription } from "@/lib/seo";
import { buildOrganizationJsonLd, buildWebsiteJsonLd } from "@/lib/structured-data";

describe("public search metadata", () => {
  it("keeps French and English canonicals distinct and reciprocally linked", () => {
    const fr = buildAlternates("/le-club", "fr");
    const en = buildAlternates("/le-club", "en");
    expect(fr?.canonical).toBe(`${SITE_URL}/le-club`);
    expect(en?.canonical).toBe(`${SITE_URL}/en/le-club`);
    expect(fr?.languages).toEqual(en?.languages);
    expect(fr?.languages?.["x-default"]).toBe(fr?.canonical);
  });
  it("links the organization to real Wooka profiles rather than platform homepages", () => {
    const organization = buildOrganizationJsonLd();
    expect(organization.sameAs).toContain("https://x.com/WookaEsport");
    expect(organization.sameAs).toContain("https://www.instagram.com/wookaesports/");
    for (const url of organization.sameAs) expect(new URL(url).pathname).not.toBe("/");
    expect(buildWebsiteJsonLd().publisher["@id"]).toBe(organization["@id"]);
  });
  it("summarizes long formatted product copy without cutting words", () => {
    expect(summarizeDescription(" <p>Maillot  officiel</p>\n Wooka ")).toBe("Maillot officiel Wooka");
    const text = "Maillot officiel Wooka Esport avec badge et détails collector. ".repeat(8);
    const summary = summarizeDescription(text);
    expect(summary.length).toBeLessThanOrEqual(160);
    expect(summary.endsWith("…")).toBe(true);
    expect(text.startsWith(summary.slice(0, -1))).toBe(true);
  });
  it("retains explicit noindex for transactional metadata", () => {
    expect(buildPageMetadata({ title: "Compte", pathname: "/compte", locale: "fr", noindex: true }).robots).toEqual({ index: false, follow: false });
  });
});
