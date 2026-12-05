"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";

/**
 * Bandeau sponsors — reproduction de `custom_liquid_pyEMWr` : trois logos
 * défilant en boucle continue (4 groupes dupliqués dans le thème), hauteurs
 * respectives 50/55/70 px en desktop et 35/38/45 px en mobile, pause au hover.
 *
 * Ajout hors thème : pause au focus clavier et liste `sr-only` (WCAG 2.2.2).
 */
const SPONSORS = [
  {
    name: "GXS",
    src: "/media/sponsor-gxs.png",
    width: 409,
    height: 186,
    className: "h-[35px] min-[750px]:h-[50px]",
  },
  {
    name: "Sylical Gear",
    src: "/media/sponsor-fulllogo.png",
    width: 3227,
    height: 1122,
    className: "h-[38px] min-[750px]:h-[55px]",
  },
  {
    name: "Kappa",
    src: "/media/sponsor-kappa.png",
    width: 285,
    height: 197,
    className: "h-[45px] min-[750px]:h-[70px]",
  },
];

export function SponsorMarquee() {
  const t = useTranslations("Home");
  const [isPaused, setIsPaused] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <section aria-label={t("sponsorsTitle")} className="relative border-b border-neutral-100 bg-white py-8 md:py-10">
      <p className="home-eyebrow mb-6 text-center">{t("sponsorsTitle")}</p>
      {/* Liste réelle, annoncée une seule fois aux lecteurs d'écran. */}
      <ul className="sr-only">
        {SPONSORS.map((sponsor) => (
          <li key={sponsor.name}>{sponsor.name}</li>
        ))}
      </ul>

      <div
        tabIndex={0}
        className="sponsor-window relative flex items-center overflow-hidden"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
      >
        <div
          aria-hidden="true"
          style={{ animationPlayState: isPaused || hovered ? "paused" : "running" }}
          className={[
            "animate-sponsors flex w-max shrink-0 items-center motion-reduce:animate-none",
            isPaused ? "[animation-play-state:paused]" : "",
          ].join(" ")}
        >
          {/* 4 groupes, comme dans le thème, pour une boucle sans raccord. */}
          {[0, 1, 2, 3].map((group) => (
            <div key={group} className="sponsor-group flex shrink-0 items-center">
              {SPONSORS.map((sponsor) => (
                <Image
                  key={`${group}-${sponsor.name}`}
                  src={sponsor.src}
                  alt=""
                  width={sponsor.width}
                  height={sponsor.height}
                  sizes="140px"
                  className="sponsor-logo object-contain brightness-0"
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <button type="button" onClick={() => setIsPaused(p => !p)} aria-label={isPaused ? t("marqueePlay") : t("marqueePause")} aria-pressed={isPaused} className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center text-xs text-neutral-500 hover:text-[#960a13] focus-visible:outline-2">{isPaused ? "►" : "❚❚"}</button>
    </section>
  );
}
