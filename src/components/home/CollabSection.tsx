"use client";
import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { COLLECTOR_JERSEY_ASSET_PATH } from "@/lib/collector-jersey";

const views = [
  { file: "/media/collab-maillot.png", label: "viewProfile" },
  { file: `${COLLECTOR_JERSEY_ASSET_PATH}/frontside.png`, label: "viewFront" },
  { file: `${COLLECTOR_JERSEY_ASSET_PATH}/back.png`, label: "viewBack" },
  { file: `${COLLECTOR_JERSEY_ASSET_PATH}/detail1.png`, label: "viewDetail" },
];
export function CollabSection({ productHref }: { productHref: string }) {
  const t = useTranslations("Home");
  const [active, setActive] = useState(0);
  return (
    <section id="collector" className="home-section bg-white">
      <div className="home-container grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
        <div className="min-w-0">
          <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-[#faf8f7]">
            <span className="absolute top-5 left-5 z-10 bg-white/90 px-3 py-2 text-[10px] font-semibold tracking-[0.18em] uppercase">Collector / 2027</span>
            <Image key={active} src={views[active].file} alt={`${t("collabImageAlt")} — ${t(views[active].label)}`} width={1080} height={1080} sizes="(min-width:1024px) 44vw, 90vw" className={`h-full w-full object-contain ${active === 0 ? "p-8 md:p-12" : ""}`} />
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2" role="group" aria-label={t("viewsLabel")}>
            {views.map((view, index) => <button key={view.label} type="button" aria-pressed={index === active} onClick={() => setActive(index)} className={`gallery-choice min-h-12 border-b-2 px-1 py-3 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${index === active ? "border-[#960a13] text-[#960a13]" : "border-neutral-200 text-neutral-500 hover:border-neutral-500"}`}>{t(view.label)}</button>)}
          </div>
        </div>
        <div>
          <p className="home-eyebrow">{t("collabEyebrow")}</p>
          <h2 className="home-title mt-5">{t("collabTitleLine1")}<br /><span className="text-[#960a13]">{t("collabTitleLine2")}</span></h2>
          <p className="mt-6 max-w-lg text-base leading-8 text-neutral-600">{t("collabShort")}</p>
          <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-neutral-200 py-6">
            {["design", "badge", "season"].map((key) => <div key={key}><dt className="text-[10px] tracking-widest text-neutral-500 uppercase">{t(`${key}Label`)}</dt><dd className="font-heading mt-2 text-xl font-semibold uppercase">{t(`${key}Value`)}</dd></div>)}
          </dl>
          <Link href={productHref} className="home-button mt-8">{t("discoverJersey")} <span aria-hidden="true">↗</span></Link>
          <p className="mt-5 text-xs leading-6 text-neutral-500">{t("collabFooter")}</p>
        </div>
      </div>
    </section>
  );
}
