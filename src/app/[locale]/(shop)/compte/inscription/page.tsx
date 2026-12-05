import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { redirect, Link } from "@/i18n/navigation";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { RegisterForm } from "@/components/account/RegisterForm";

export const metadata: Metadata = {
  title: "Créer un compte — Wooka Esport",
  robots: { index: false, follow: false },
};

export default async function RegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Account" });

  const session = await auth();
  if (session?.user) {
    redirect({ href: "/compte", locale });
  }

  return (
    <section className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <AutoFocusHeading className="font-heading mb-8 text-3xl font-bold tracking-wide uppercase">
        {t("registerTitle")}
      </AutoFocusHeading>

      <RegisterForm />

      <p className="mt-6 text-sm">
        {t("registerHasAccount")}{" "}
        <Link href="/compte/connexion" className="font-heading underline-offset-2 hover:underline">
          {t("registerLoginInstead")}
        </Link>
      </p>
    </section>
  );
}
