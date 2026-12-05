import { PasswordResetForm } from "@/components/account/PasswordResetForm";
import { Link } from "@/i18n/navigation";
export const metadata = {
  title: "Réinitialiser le mot de passe",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale } = await params;
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-heading mb-8 text-3xl font-bold">
        {locale === "en" ? "Reset password" : "Réinitialiser le mot de passe"}
      </h1>
      {token && /^[a-f0-9]{64}$/.test(token) ? (
        <PasswordResetForm token={token} />
      ) : (
        <Link href="/compte/mot-de-passe-oublie" className="underline">
          {locale === "en"
            ? "Invalid link. Request a new one."
            : "Lien invalide. Demander un nouveau lien."}
        </Link>
      )}
    </div>
  );
}
