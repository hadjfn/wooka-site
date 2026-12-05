import { isLocalDevMode } from "@/lib/dev-mode";
import type { Metadata } from "next";
import localFont from "next/font/local";
import { Link } from "@/i18n/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { AppProviders } from "@/components/providers/AppProviders";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
} from "@/lib/structured-data";
import { SITE_NAME, SITE_URL, TITLE_TEMPLATE } from "@/lib/seo";
import "../globals.css";

const bodyFont = localFont({
  src: [
    { path: "../../fonts/Inter-0.ttf", weight: "400" },
    { path: "../../fonts/Inter-1.ttf", weight: "500" },
    { path: "../../fonts/Inter-2.ttf", weight: "600" },
  ],
  variable: "--font-inter",
  display: "swap",
});
const headingFont = localFont({
  src: [
    { path: "../../fonts/BarlowCondensed-0.ttf", weight: "600" },
    { path: "../../fonts/BarlowCondensed-1.ttf", weight: "700" },
  ],
  variable: "--font-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Boutique officielle`,
    template: TITLE_TEMPLATE,
  },
  description: "Maillots collector et merchandising officiels de Wooka Esport.",
};

/**
 * Layout racine `[locale]` — ne monte QUE le chrome commun à toute
 * l'application (polices, providers, i18n). Volontairement dépourvu du
 * header/footer boutique : ceux-ci sont montés dans `(shop)/layout.tsx`
 * pour ne s'appliquer qu'aux pages marchandes, jamais à `/admin/**`
 * (cf. docs/ux/07-back-office-admin.md — chrome admin dédié).
 */
export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    <html
      lang={locale}
      className={`${bodyFont.variable} ${headingFont.variable}`}
    >
      <body
        className={`${bodyFont.variable} ${headingFont.variable} antialiased`}
      >
        <JsonLd data={buildOrganizationJsonLd()} />
        <JsonLd data={buildWebsiteJsonLd()} />
        <NextIntlClientProvider locale={locale}>
          <AppProviders>
            {isLocalDevMode() && (
              <Link
                href="/dev"
                className="block bg-amber-100 px-3 py-2 text-center text-xs font-semibold text-amber-950"
              >
                Mode test · Atelier de test
              </Link>
            )}
            {children}
          </AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
