"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  COLLECTOR_HERO_VIDEO,
  COLLECTOR_JERSEY_ASSET_PATH,
} from "@/lib/collector-jersey";

/**
 * Hero vidéo plein écran — reproduction fidèle de la section `custom_liquid_JagEXy`
 * du thème Shopify : vidéo `object-fit: cover` en 100vh, overlay noir 25 %,
 * contenu aligné à gauche (padding-left 8 %), titre en deux parties.
 *
 * La vidéo est muette et démarre à l'ouverture. Le bouton pause/lecture reste
 * disponible afin que chaque visiteur puisse l'arrêter.
 */
export function HeroSection({ productHref }: { productHref: string }) {
  const t = useTranslations("Home");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // `defaultMuted` + `playsInline` satisfy mobile autoplay policies. Calling
    // play after the first decodable frame makes the start deterministic even
    // when browser autoplay is delayed during hydration.
    const startAtBeginning = () => {
      video.muted = true;
      video.defaultMuted = true;
      video.currentTime = 0;
      void video.play().catch(() => setIsPlaying(false));
    };

    if (video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      startAtBeginning();
      return;
    }

    video.addEventListener("canplay", startAtBeginning, { once: true });
    return () => video.removeEventListener("canplay", startAtBeginning);
  }, []);

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      void video.play().catch(() => setIsPlaying(false));
    }
  }

  return (
    <section
      data-video-hero
      className="home-hero relative h-[100svh] min-h-[580px] w-full overflow-hidden bg-black"
    >
      <video
        ref={videoRef}
        className="hero-video absolute inset-0 h-full w-full object-cover"
        poster={`${COLLECTOR_JERSEY_ASSET_PATH}/frontside.png`}
        preload="auto"
        autoPlay
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        muted
        loop
        playsInline
      >
        <source src={COLLECTOR_HERO_VIDEO} type="video/mp4" />
      </video>

      {/* Overlay identique au thème : rgba(0, 0, 0, 0.25) */}
      <div aria-hidden="true" className="hero-shade absolute inset-0" />

      <div className="absolute inset-0 z-10 flex items-end px-[6%] pb-28 md:items-center md:pb-0">
        <div className="hero-copy mt-20 max-w-3xl text-left text-white">
          <p className="mb-5 text-[10px] font-semibold tracking-[0.3em] uppercase md:text-xs">
            Wooka Esport × Kappa / 2027
          </p>
          <h1 className="font-heading mb-[30px] tracking-[-1px] uppercase">
            <span className="block text-[clamp(22px,3vw,36px)] leading-[1.05] font-bold">
              {t("heroTitlePart1")}
            </span>
            <span className="mt-[5px] block text-[clamp(44px,6.5vw,88px)] leading-[1.05] font-bold">
              {t("heroTitlePart2")}
            </span>
          </h1>
          <Link prefetch href={productHref} className="home-button hero-button">
            {t("discoverJersey")} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>

      <a
        href="#collector"
        className="absolute bottom-7 left-[6%] z-20 flex items-center gap-4 text-[10px] tracking-[0.2em] text-white/80 uppercase"
      >
        {t("exploreCollection")} <span aria-hidden="true">↓</span>
      </a>
      <button
        type="button"
        onClick={togglePlayback}
        aria-label={isPlaying ? t("heroPause") : t("heroPlay")}
        className="absolute right-4 bottom-4 z-20 flex h-10 w-10 items-center justify-center border border-white text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none min-[750px]:right-6 min-[750px]:bottom-6"
      >
        {isPlaying ? "❚❚" : "►"}
      </button>
    </section>
  );
}
