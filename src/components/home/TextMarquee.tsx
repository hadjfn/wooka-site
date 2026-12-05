"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

export function TextMarquee() {
  const t = useTranslations("Home");
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  return (
    <section aria-label={t("marqueeText")} className="legend-band relative bg-white py-10 md:py-14">
      <p className="sr-only">{t("marqueeText")}</p>
      <div className="legend-window overflow-hidden" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
        <div aria-hidden="true" style={{ animationPlayState: isPaused || isHovered ? "paused" : "running" }} className="animate-marquee legend-track flex w-max items-center">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="legend-group flex shrink-0 items-center gap-16 pr-16 md:gap-28 md:pr-28">
              <span className="legend-phrase">
                <span className="legend-intro">{t("marqueeLead")}</span>
                <span className="legend-word">{t("marqueePassion")}</span>
              </span>
              <span className="legend-phrase">
                <span className="legend-intro">{t("marqueeInvite")}</span>
                <span className="legend-word legend-word-bold">{t("marqueeLegendWord")}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
      <button type="button" onClick={() => setIsPaused(p => !p)} aria-label={isPaused ? t("marqueePlay") : t("marqueePause")} aria-pressed={isPaused} className="legend-control absolute top-1/2 right-2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#960a13]/60 transition-colors hover:text-[#960a13] focus-visible:outline-2 focus-visible:outline-offset-2 md:right-5">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">{isPaused ? <path d="M4 2 13 8 4 14Z" /> : <><rect x="4" y="3" width="2" height="10" rx="1" /><rect x="10" y="3" width="2" height="10" rx="1" /></>}</svg>
      </button>
    </section>
  );
}
