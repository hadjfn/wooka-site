/**
 * Public season identifier for the single collector jersey.
 *
 * Images and the hero video retain their original 2026 filenames so existing
 * static asset URLs stay valid; those implementation paths are never shown to
 * visitors.
 */
export const COLLECTOR_JERSEY_SLUG = "maillot-collector-2027";
export const LEGACY_COLLECTOR_JERSEY_SLUG = "maillot-collector-2026";
export const COLLECTOR_JERSEY_ASSET_PATH = "/products/maillot-collector-2026";
export const COLLECTOR_HERO_VIDEO = "/media/hero-collector-2026.mp4";

export function isCollectorJerseySlug(slug: string): boolean {
  return (
    slug === COLLECTOR_JERSEY_SLUG || slug === LEGACY_COLLECTOR_JERSEY_SLUG
  );
}
