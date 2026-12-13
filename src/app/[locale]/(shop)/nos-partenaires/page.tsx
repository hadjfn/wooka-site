import type { Metadata } from "next";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { buildPageMetadata } from "@/lib/seo";
import styles from "./partners.module.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildPageMetadata({
    title: locale === "fr" ? "Nos partenaires" : "Our Partners",
    description:
      locale === "fr"
        ? "Découvrez Kappa France, Sylical Gear et GXS Racing, les partenaires qui accompagnent Wooka Esport. Contactez-nous pour rejoindre le projet."
        : "Meet Kappa France, Sylical Gear and GXS Racing, the partners supporting Wooka Esport. Contact us to join the project.",
    pathname: "/nos-partenaires",
    locale,
  });
}

// Content and destinations from the original Shopify partners page.
const PARTNERS = [
  {
    name: "Kappa France",
    image: "/media/sponsor-kappa.png",
    width: 285,
    height: 197,
    url: "https://www.kappa.fr/",
    fr: "Référence incontournable du sport de haut niveau depuis plus de 60 ans, Kappa France accompagne les plus grands clubs et athlètes avec style et innovation. En tant que fournisseur officiel, la marque met son savoir-faire technique et son design iconique au service de notre performance.",
    en: "A leading name in high-level sport for over 60 years, Kappa France supports major clubs and athletes with style and innovation. As our official supplier, the brand brings its technical expertise and iconic design to our performance.",
  },
  {
    name: "Sylical Gear",
    image: "/media/sponsor-fulllogo.png",
    width: 3227,
    height: 1122,
    url: "https://sylicalgear.com/en",
    fr: "Spécialiste de l’équipement haute performance, Sylical Gear repousse les limites de la technologie pour offrir aux compétiteurs des solutions de pointe. Alliant ergonomie et durabilité, la marque nous apporte les outils nécessaires pour optimiser nos résultats en compétition.",
    en: "Specialising in high-performance equipment, Sylical Gear pushes technology forward to equip competitors with advanced solutions. Combining ergonomics and durability, the brand provides the tools we need to improve our competitive results.",
  },
  {
    name: "GXS Racing",
    image: "/media/sponsor-gxs.png",
    width: 409,
    height: 186,
    url: "https://gxs-racing.com/fr/",
    fr: "Acteur majeur dans l’univers de la course, GXS Racing incarne la passion du pilotage et l’exigence mécanique. En nous apportant son expertise technique et son soutien logistique, GXS Racing devient un pilier essentiel de notre structure pour la recherche de l’excellence.",
    en: "A major player in racing, GXS Racing embodies a passion for driving and mechanical precision. Through technical expertise and logistical support, GXS Racing is a key partner in our pursuit of excellence.",
  },
];

export default async function PartnersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const en = locale === "en";
  return (
    <div className={styles.page}>
      <section aria-labelledby="partners-title" className={styles.partners}>
        <div className={styles.intro}>
          <h1 id="partners-title" className={styles.title}>
            {en ? (
              <>
                THEY TRUST
                <br />
                US
              </>
            ) : (
              <>
                ILS NOUS FONT
                <br />
                CONFIANCE
              </>
            )}
          </h1>
          <p className={styles.subtitle}>
            {en ? "Why not you?" : "Pourquoi pas vous ?"}
          </p>
        </div>
        <div className={styles.cards}>
          {PARTNERS.map((partner, index) => (
            <article className={styles.card} key={partner.name}>
              <div className={styles.logoBox}>
                <Image
                  src={partner.image}
                  alt={partner.name}
                  width={partner.width}
                  height={partner.height}
                  sizes="(max-width: 600px) 240px, 250px"
                  // Small files near the top: never wait for the scroll.
                  priority={index === 0}
                  loading={index === 0 ? undefined : "eager"}
                  className={styles.logo}
                />
              </div>
              <div className={styles.info}>
                <h2 className={styles.name}>{partner.name}</h2>
                <p className={styles.description}>
                  {en ? partner.en : partner.fr}
                </p>
                <a
                  href={partner.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.button}
                  aria-label={
                    en
                      ? `Visit ${partner.name} (opens in a new tab)`
                      : `Visiter le site de ${partner.name} (nouvel onglet)`
                  }
                >
                  {en ? "Visit website" : "Visiter le site"}
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className={styles.cta} aria-labelledby="partner-project-title">
        <div>
          <h2 id="partner-project-title" className={styles.ctaTitle}>
            {en
              ? "INTERESTED IN OUR PROJECT?"
              : "NOTRE PROJET VOUS INTÉRESSE ?"}
          </h2>
          <p className={styles.ctaText}>
            {en
              ? "Help shape the rise of Wooka Esport and connect your brand with excellence and performance."
              : "Devenez un acteur clé de l’ascension de Wooka Esport et associez votre image à l’excellence et à la performance."}
          </p>
        </div>
        <Link
          href="/contact"
          className={`${styles.button} ${styles.ctaButton}`}
        >
          {en ? "Contact us" : "Nous contacter"}
        </Link>
      </section>
    </div>
  );
}
