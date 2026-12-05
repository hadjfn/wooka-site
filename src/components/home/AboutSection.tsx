import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Section "À propos" — reproduction de `custom_liquid_ni4ni3` : titre sur trois
 * lignes, paragraphe de fondation, CTA gris vers Le Club, visuel du training
 * center à droite. Conteneur max-width 1400px, gap 80px, padding 100px 6%.
 */
export function AboutSection() {
  const t = useTranslations("Home");

  return (
    <section className="home-section bg-[#f8f6f5]">
      <div className="home-container flex flex-col items-center gap-[50px] min-[1025px]:flex-row min-[1025px]:gap-20">
        <div className="w-full max-w-full min-[1025px]:max-w-[600px] min-[1025px]:flex-1">
          <p className="home-eyebrow mb-5">{t("clubEyebrow")}</p>
          <h2 className="home-title">
            {t("aboutTitleLine1")}
            <br />
            {t("aboutTitleLine2")}
            <br />
            {t("aboutTitleLine3")}
          </h2>

          <p className="mt-6 max-w-[500px] text-base leading-8 text-neutral-600">
            {t("aboutText")}
          </p>

          <Link
            href="/le-club"
            className="home-button home-button-outline mt-8"
          >
            {t("aboutCta")}
          </Link>
        </div>

        <div className="w-full max-w-full min-[1025px]:flex-[1.2]">
          <div className="w-full overflow-hidden">
            <Image
              src="/media/club-banner.webp"
              alt={t("aboutImageAlt")}
              width={5500}
              height={3500}
              sizes="(min-width: 1025px) 50vw, 100vw"
              className="h-auto w-full object-cover transition-transform duration-700 hover:scale-105"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
