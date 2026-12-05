import { SocialIcon } from "./SocialIcon";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { COLLECTOR_JERSEY_SLUG } from "@/lib/collector-jersey";
import { legalConfig } from "@/lib/legal/config";

import { SOCIALS } from "@/lib/socials";

export function Footer() {
  const t = useTranslations("Footer");
  const nav = useTranslations("Nav");
  const legal = legalConfig();
  const phoneHref = `tel:${legal.phone.replace(/[^+\d]/g, "")}`;
  const title = "mb-5 text-[18px] font-bold text-[#960A13]";
  return (
    <footer className="border-t border-[#f0f0f0] bg-white px-[6%] pt-[60px] pb-[30px]">
      <div className="mx-auto grid max-w-[1400px] gap-10 text-center min-[750px]:grid-cols-2 min-[750px]:text-left min-[1025px]:grid-cols-[1fr_1fr_1.2fr_0.8fr]">
        <div>
          <h2 className={title}>{t("siteMapTitle")}</h2>
          <ul className="space-y-2.5 text-[15px] leading-relaxed">
            {(
              [
                ["/", "home"],
                ["/le-club", "club"],
                [`/produits/${COLLECTOR_JERSEY_SLUG}`, "shop"],
                ["/nos-partenaires", "partners"],
                ["/contact", "contact"],
              ] as const
            ).map(([href, key]) => (
              <li key={key}>
                <Link href={href} className="hover:text-primary">
                  {nav(key)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className={title}>{nav("contact")}</h2>
          <address className="space-y-2.5 text-[15px] leading-relaxed not-italic">
            <p>{legal.address || "Meudon, 92190"}</p>
            <p>
              <a
                href={`mailto:${legal.email}`}
                className="hover:text-primary break-words"
              >
                {legal.email}
              </a>
            </p>
            <p>
              <a href={phoneHref} className="hover:text-primary">
                {legal.phone}
              </a>
            </p>
          </address>
        </div>
        <div>
          <h2 className={title}>{t("paymentMethods")}</h2>
          <Image
            src="/brand/moyens-paiement.png"
            alt={t("paymentMethods")}
            width={231}
            height={94}
            className="mx-auto h-auto w-full max-w-[220px] min-[750px]:mx-0"
          />
        </div>
        <div>
          <Image
            src="/brand/partenaire-beyond-the-stars.png"
            alt="Beyond the Stars"
            width={220}
            height={220}
            className="mx-auto h-auto w-[110px] min-[750px]:ml-0 min-[1025px]:mr-0 min-[1025px]:ml-auto"
          />
        </div>
      </div>
      <div className="mx-auto mt-[50px] flex max-w-[1400px] flex-col items-center justify-between gap-5 border-t border-[#eee] pt-[25px] text-center text-[13px] text-neutral-500 min-[1100px]:flex-row">
        <p>© {new Date().getFullYear()} WookaEsport</p>
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          <Link
            href="/mentions-legales"
            className="hover:text-black hover:underline"
          >
            {t("legalNotice")}
          </Link>
          <Link href="/cgv" className="hover:text-black hover:underline">
            {t("terms")}
          </Link>
          <Link
            href="/politique-de-confidentialite"
            className="hover:text-black hover:underline"
          >
            {t("privacy")}
          </Link>
          <Link href="/livraison-retours" className="hover:underline">
            {t("shippingReturns")}
          </Link>
          <Link href="/cookies" className="hover:underline">
            Cookies
          </Link>
          <Link
            href="/retractation"
            className="text-primary font-bold underline"
          >
            {t("withdrawal")}
          </Link>
        </div>
        <nav aria-label={t("followUs")} className="flex gap-1 text-black">
          {SOCIALS.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noreferrer"
              aria-label={`Wooka Esport — ${s.label}`}
              className="hover:text-primary flex h-11 w-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2"
              title={s.label}
            >
              <SocialIcon name={s.label} />
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
