"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Carousel "Nos équipes compétitives" — reproduction de `custom_liquid_7jaGcb` :
 * carte active centrée et agrandie (scale 1.1), cartes adjacentes translatées
 * de ±250px à 40 % d'opacité, cartes 280px, visuel 400px de haut, chevrons
 * rouges. Chaque carte pointe vers /le-club#nos-scenes.
 *
 * Ajout hors thème : rôle `carousel` et libellés ARIA sur les contrôles.
 */
const TEAMS = [
  {
    key: "teamFortnite",
    src: "/media/team-fortnite.jpg",
    width: 320,
    height: 427,
  },
  {
    key: "teamRocketLeague",
    src: "/media/team-rocket-league.jpg",
    width: 1920,
    height: 1080,
  },
  {
    key: "teamValorant",
    src: "/media/team-valorant.jpg",
    width: 1440,
    height: 2160,
  },
  {
    key: "teamCentreFormation",
    src: "/media/team-centre-formation.png",
    width: 1910,
    height: 829,
  },
] as const;

export function TeamsCarousel() {
  const t = useTranslations("Home");
  const [activeIndex, setActiveIndex] = useState(1);

  function goTo(index: number) {
    setActiveIndex((index + TEAMS.length) % TEAMS.length);
  }

  function positionOf(index: number) {
    if (index === activeIndex) {
      return "z-30 translate-x-0 scale-110 opacity-100";
    }
    if (index === (activeIndex - 1 + TEAMS.length) % TEAMS.length) {
      return "z-10 -translate-x-[140px] scale-[0.7] opacity-30 min-[750px]:-translate-x-[250px] min-[750px]:scale-80 min-[750px]:opacity-40";
    }
    if (index === (activeIndex + 1) % TEAMS.length) {
      return "z-10 translate-x-[140px] scale-[0.7] opacity-30 min-[750px]:translate-x-[250px] min-[750px]:scale-80 min-[750px]:opacity-40";
    }
    return "z-0 opacity-0";
  }

  return (
    <section className="relative z-10 overflow-hidden bg-white py-16 md:py-24 text-center">
      <h2 className="home-title mb-10 px-5">
        {t("teamsTitle")}
      </h2>

      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={t("teamsTitle")}
        className="relative mx-auto flex h-[420px] max-w-[1200px] items-center justify-center min-[750px]:h-[520px]"
      >
        <button
          type="button"
          onClick={() => goTo(activeIndex - 1)}
          aria-label={t("teamsPrev")}
          className="absolute top-[45%] left-0 z-40 p-[10px] text-[35px] text-[#960A13] transition-transform duration-300 hover:scale-110 focus-visible:ring-2 focus-visible:ring-[#960A13] focus-visible:outline-none min-[750px]:text-[40px]"
        >
          ❮
        </button>

        <div className="relative flex h-full w-full items-center justify-center">
          {TEAMS.map((team, index) => {
            const isActive = index === activeIndex;
            return (
              <Link
                key={team.key}
                href="/le-club#nos-scenes"
                aria-hidden={!isActive}
                tabIndex={isActive ? 0 : -1}
                className={`absolute w-[220px] no-underline transition-all duration-500 [transition-timing-function:cubic-bezier(0.25,1,0.5,1)] min-[750px]:w-[280px] ${positionOf(index)} ${
                  isActive ? "pointer-events-auto" : "pointer-events-none"
                }`}
              >
                <div className="h-[320px] w-full overflow-hidden rounded-[8px] shadow-[0_15px_35px_rgba(0,0,0,0.1)] min-[750px]:h-[400px]">
                  <Image
                    src={team.src}
                    alt=""
                    width={team.width}
                    height={team.height}
                    sizes="280px"
                    className="h-full w-full object-cover"
                  />
                </div>
                <h3 className="font-heading mt-[15px] text-base font-extrabold text-black uppercase">
                  {t(team.key)}
                </h3>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => goTo(activeIndex + 1)}
          aria-label={t("teamsNext")}
          className="absolute top-[45%] right-0 z-40 p-[10px] text-[35px] text-[#960A13] transition-transform duration-300 hover:scale-110 focus-visible:ring-2 focus-visible:ring-[#960A13] focus-visible:outline-none min-[750px]:text-[40px]"
        >
          ❯
        </button>
      </div>
    </section>
  );
}
