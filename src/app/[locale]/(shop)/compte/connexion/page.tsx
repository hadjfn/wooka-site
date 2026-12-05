import { safeAccountRedirect } from "@/lib/safe-redirect";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { LoginForm } from "@/components/account/LoginForm";

export const metadata: Metadata = {
  title: "Se connecter — Wooka Esport",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { locale } = await params;
  const { callbackUrl } = await searchParams;
  const t = await getTranslations({ locale, namespace: "Account" });

  const session = await auth();
  if (session?.user) {
    redirect({ href: safeAccountRedirect(callbackUrl), locale });
  }

  return (
    <section className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <AutoFocusHeading className="font-heading mb-8 text-3xl font-bold tracking-wide uppercase">
        {t("loginTitle")}
      </AutoFocusHeading>

      <LoginForm callbackUrl={callbackUrl} />

      <p className="mt-6 text-sm">
        {t("loginNoAccount")}{" "}
        <Link
          href="/compte/inscription"
          className="font-heading underline-offset-2 hover:underline"
        >
          {t("loginCreateAccount")}
        </Link>
      </p>
    </section>
  );
}
