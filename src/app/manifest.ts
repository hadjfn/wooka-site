import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/seo";

/**
 * Web App Manifest minimal (convention Next.js `src/app/manifest.ts`, servi
 * sur `/manifest.webmanifest`). Pas d'installation PWA prévue pour ce MVP —
 * couvre juste les métadonnées de base attendues par les navigateurs
 * mobiles (icône d'accueil, couleur de thème cohérente avec le design
 * system `--color-primary: #a42325`).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — Boutique officielle`,
    short_name: SITE_NAME,
    description: "Maillots collector et merchandising officiels de Wooka Esport.",
    start_url: "/",
    display: "standalone",
    background_color: "#111111",
    theme_color: "#a42325",
    icons: [
      { src: "/brand/logo-wooka-carre.png", sizes: "320x320", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
