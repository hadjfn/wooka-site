import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/seo";

/**
 * A root 404 also covers malformed locale URLs, which do not inherit the
 * locale layout metadata. Supplying metadataBase here keeps social metadata
 * from ever falling back to localhost during a production build.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Page introuvable — Wooka Esport",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[60vh] max-w-2xl place-items-center px-6 py-20 text-center">
      <div>
        <p className="text-sm font-semibold tracking-[0.2em] text-[#960A13] uppercase">
          Erreur 404
        </p>
        <h1 className="mt-3 text-4xl font-black uppercase">Page introuvable</h1>
        <p className="mt-4 text-neutral-700">
          Cette page n’existe pas ou n’est plus disponible.
        </p>
        <Link
          href="/"
          className="mt-8 inline-block bg-black px-5 py-3 font-semibold text-white hover:bg-[#960A13]"
        >
          Revenir à l’accueil
        </Link>
      </div>
    </main>
  );
}
