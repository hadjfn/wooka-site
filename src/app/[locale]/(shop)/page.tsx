import { Reveal } from "@/components/home/Reveal";
import type { Metadata } from "next";
import { HeroSection } from "@/components/home/HeroSection";
import { SponsorMarquee } from "@/components/home/SponsorMarquee";
import { CollabSection } from "@/components/home/CollabSection";
import { TextMarquee } from "@/components/home/TextMarquee";
import { AboutSection } from "@/components/home/AboutSection";
import { TeamsCarousel } from "@/components/home/TeamsCarousel";
import { buildPageMetadata } from "@/lib/seo";
import { COLLECTOR_JERSEY_SLUG } from "@/lib/collector-jersey";

// Produits "à la une" configurés en dur pour ce MVP (pas de CMS ni de champ
// "featured" en base — cf. brief : Home consomme directement le service
// catalogue). Point à valider TL si un mécanisme de mise en avant admin est
// souhaité en Phase 6+.
const HERO_PRODUCT_SLUG = COLLECTOR_JERSEY_SLUG;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildPageMetadata({
    title: locale === "fr" ? "Maillot Wooka x Kappa 2027 · Boutique officielle" : "Wooka x Kappa 2027 Jersey · Official Store",
    description:
      locale === "fr"
        ? "Découvrez le maillot collector Wooka Esport x Kappa 2027 et la boutique officielle du club. Retrouvez nos équipes Fortnite, Rocket League et Valorant."
        : "Discover the Wooka Esport x Kappa 2027 collector jersey and the club’s official store. Meet our Fortnite, Rocket League and Valorant teams.",
    pathname: "/",
    locale,
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  await params;
  const heroProductHref = `/produits/${HERO_PRODUCT_SLUG}`;

  return (
    <div className="home-experience">
      <HeroSection
        productHref={heroProductHref}
      />
      <SponsorMarquee />
      <Reveal><CollabSection productHref={heroProductHref} /></Reveal>
      <Reveal><AboutSection /></Reveal>
      <TextMarquee />
      <Reveal><TeamsCarousel /></Reveal>
    </div>
  );
}
