import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/seo";

/**
 * Image Open Graph par défaut (convention Next.js `opengraph-image.tsx`,
 * servie sur `/opengraph-image`). Sert de fallback pour toute page publique
 * qui ne fournit pas son propre visuel (ex : produit sans image), afin
 * qu'aucun partage sur les réseaux sociaux n'affiche une carte sans image.
 */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#111111",
          color: "#ffffff",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <div
          style={{
            fontSize: 88,
            fontWeight: 700,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#ffffff",
          }}
        >
          {SITE_NAME}
        </div>
        <div style={{ marginTop: 24, fontSize: 32, color: "#a42325", fontWeight: 700, textTransform: "uppercase" }}>
          Boutique officielle
        </div>
      </div>
    ),
    { ...size },
  );
}
