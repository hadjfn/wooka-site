import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { ReturnToCartButton } from "@/components/checkout/ReturnToCartButton";

/** Page transactionnelle : jamais indexable ni partageable (cf. brief SEO). */
export const metadata: Metadata = {
  title: "Paiement annulé",
  robots: { index: false, follow: false },
};

/**
 * Page affichée quand le client annule/quitte le Checkout Stripe. Le panier
 * n'est jamais vidé automatiquement (seul un webhook `checkout.session.completed`
 * confirmé peut vider le panier serveur) — ton neutre, jamais culpabilisant.
 */
export default async function CheckoutCancelPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Checkout" });

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center gap-4 px-4 py-16 text-center sm:px-6">
      <AutoFocusHeading className="font-heading text-3xl font-bold uppercase">
        {t("cancelTitle")}
      </AutoFocusHeading>
      <p className="text-foreground">{t("cancelText")}</p>
      <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <ReturnToCartButton>{t("cancelCta")}</ReturnToCartButton>
        <Link
          href="/boutique"
          className="font-heading border-border hover:bg-surface-alt border px-6 py-3 text-sm font-semibold uppercase"
        >
          {t("continueShopping")}
        </Link>
      </div>
    </div>
  );
}
