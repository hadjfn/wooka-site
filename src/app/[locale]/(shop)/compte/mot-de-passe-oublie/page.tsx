import { PasswordResetForm } from "@/components/account/PasswordResetForm";
export const metadata = {
  title: "Mot de passe oublié",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-heading mb-8 text-3xl font-bold">
        {locale === "en" ? "Forgotten password" : "Mot de passe oublié"}
      </h1>
      <PasswordResetForm />
    </div>
  );
}
