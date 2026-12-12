import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buildPageMetadata } from "@/lib/seo";
import { COLLECTOR_JERSEY_SLUG } from "@/lib/collector-jersey";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return buildPageMetadata({
    title: locale === "fr" ? "Le Club" : "The Club",
    description:
      locale === "fr"
        ? "Découvrez Wooka Esport, club fondé en 2021 : notre histoire, nos valeurs, nos équipes Fortnite, Rocket League et Valorant, et notre centre de formation."
        : "Discover Wooka Esport, founded in 2021: our story, values, Fortnite, Rocket League and Valorant teams, and our training academy.",
    pathname: "/le-club",
    locale,
  });
}
export default async function ClubPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Club" });
  const teams = [
    { name: "Fortnite", image: "club-fortnite.jpg", text: t("fortniteText") },
    {
      name: "Rocket League",
      image: "club-rocket-league.jpg",
      text: t("rocketText"),
    },
    { name: "Valorant", image: "club-valorant.jpg", text: t("valorantText") },
    {
      name: t("academyTitle"),
      image: "club-academy.png",
      text: t("academyText"),
    },
  ];
  return (
    <>
      <section className="relative flex h-[48svh] min-h-[340px] items-center justify-center overflow-hidden bg-neutral-900 md:h-[60svh]">
        <Image
          src="/media/club-banner.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-black/35" aria-hidden="true" />
        <div className="relative max-w-3xl px-6 text-center text-white">
          <p className="mb-5 text-xs font-semibold tracking-[0.3em] uppercase">
            Wooka Esport · {locale === "fr" ? "Le club" : "The club"}
          </p>
          <h1 className="font-heading text-[clamp(38px,6vw,76px)] leading-[1.05] font-bold uppercase">
            {t("heroTitle")}
          </h1>
        </div>
      </section>
      <section className="mx-auto max-w-[840px] px-6 py-16 text-center md:py-24">
        <h2 className="club-title">{t("historyTitle")}</h2>
        <div className="mt-7 space-y-5 text-[15px] leading-[1.85] text-neutral-600 md:text-base">
          <p>{t("historyText1")}</p>
          <p>{t("historyText2")}</p>
        </div>
        <div
          aria-hidden="true"
          className="bg-primary mx-auto mt-10 h-[3px] w-12"
        />
      </section>
      <section className="mx-auto max-w-[1400px] px-[6%] pb-16 md:pb-24">
        <h2 className="club-title mb-9">{t("valuesTitle")}</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <article
              key={n}
              className="group hover:border-primary relative border border-neutral-200 bg-white p-7 transition-colors lg:p-10"
            >
              <p className="text-primary mb-7 text-sm font-semibold tracking-widest">
                0{n}
              </p>
              <h3 className="font-heading mb-4 text-[30px] font-bold uppercase">
                {t(`value${n}Title`)}
              </h3>
              <p className="text-[15px] leading-[1.8] text-neutral-600">
                {t(`value${n}Text`)}
              </p>
              <span
                aria-hidden="true"
                className="bg-primary absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 transition-transform group-hover:scale-x-100"
              />
            </article>
          ))}
        </div>
      </section>
      <section className="mx-auto flex max-w-[1150px] flex-col items-center gap-8 px-6 py-12 md:flex-row md:gap-16 md:py-16">
        <Image
          src="/media/beyond-sticker.png"
          alt="Beyond The Stars — Wooka"
          width={382}
          height={337}
          sizes="(min-width:768px) 260px, 200px"
          className="h-auto w-[200px] shrink-0 md:w-[260px]"
        />
        <div className="text-center md:text-left">
          <p className="text-primary mb-3 text-xs font-semibold tracking-widest">
            #BEYONDTHESTARS
          </p>
          <h2 className="club-title">{t("beyondTitle")}</h2>
          <p className="mt-5 text-[15px] leading-[1.85] text-neutral-600 md:text-base">
            {t("beyondText")}
          </p>
        </div>
      </section>
      <section
        id="nos-scenes"
        className="mx-auto max-w-[1400px] scroll-mt-28 px-[6%] py-16 md:py-24"
      >
        <h2 className="club-title mb-10 text-center">{t("scenesTitle")}</h2>
        <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {teams.map((team) => (
            <article key={team.name} className="group text-center">
              <div className="relative aspect-[3/4] overflow-hidden bg-neutral-900 shadow-[0_12px_28px_rgba(0,0,0,0.08)]">
                <Image
                  src={`/media/${team.image}`}
                  alt={team.name}
                  fill
                  sizes="(min-width:1280px) 22vw, (min-width:640px) 44vw, 88vw"
                  className="object-cover object-center transition duration-500 ease-out group-hover:scale-[1.035]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/5"
                />
              </div>
              <h3 className="font-heading group-hover:text-primary mt-5 text-2xl font-bold uppercase transition-colors">
                {team.name}
              </h3>
              <p className="mx-auto mt-3 max-w-xs text-sm leading-7 text-neutral-600">
                {team.text}
              </p>
            </article>
          ))}
        </div>
      </section>
      <div className="pb-20 text-center">
        <Link
          href={`/produits/${COLLECTOR_JERSEY_SLUG}`}
          className="font-heading border-primary text-primary hover:bg-primary inline-block border px-8 py-4 text-lg font-semibold uppercase hover:text-white"
        >
          {t("shopCta")}
        </Link>
      </div>
    </>
  );
}
