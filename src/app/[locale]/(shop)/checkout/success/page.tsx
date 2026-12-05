import { isLocalDevMode } from "@/lib/dev-mode";
import { FlockingSummary } from "@/components/product/FlockingSummary";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getOrderStatusByCheckoutSessionId } from "@/server/services/order-lookup";
import { formatPriceCents } from "@/lib/format";
import { Link } from "@/i18n/navigation";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";
import { PendingPaymentPoller } from "@/components/checkout/PendingPaymentPoller";

/**
 * Page transactionnelle liée à une session Stripe précise (`session_id`) :
 * jamais indexable ni partageable (contenu propre à un client, sans valeur
 * éditoriale) — cf. brief SEO.
 */
export const metadata: Metadata = {
  title: "Confirmation de commande",
  robots: { index: false, follow: false },
};

/**
 * Page d'affichage post-paiement. AUCUNE logique de fulfillment ici : la
 * commande a (ou n'a pas encore) été créée par le webhook Stripe
 * (`/api/webhooks/stripe`), jamais par cette page — le client peut fermer
 * l'onglet avant même d'atteindre cette route.
 */
export default async function CheckoutSuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { locale } = await params;
  const { session_id: sessionId } = await searchParams;
  const t = await getTranslations({ locale, namespace: "Checkout" });

  const order = sessionId
    ? await getOrderStatusByCheckoutSessionId(sessionId)
    : null;

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center gap-4 px-4 py-16 text-center sm:px-6">
      {!sessionId && (
        <>
          <AutoFocusHeading className="font-heading text-2xl font-bold uppercase">
            {t("sessionMissing")}
          </AutoFocusHeading>
          <Link
            href="/"
            className="font-heading underline-offset-2 hover:underline"
          >
            {t("backHome")}
          </Link>
        </>
      )}

      {sessionId && !order && (
        <>
          <AutoFocusHeading className="font-heading text-2xl font-bold uppercase">
            {t("successTitleWaiting")}
          </AutoFocusHeading>
          <p role="status" aria-live="polite" className="text-foreground">
            {t("successPendingText")}
          </p>
          <PendingPaymentPoller />
        </>
      )}

      {order &&
        ["PAID", "SHIPPED", "DELIVERED", "REFUNDED"].includes(order.status) && (
          <>
            <div
              aria-hidden="true"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-green-700 text-3xl text-white"
            >
              ✓
            </div>
            <AutoFocusHeading className="font-heading text-3xl font-bold uppercase">
              {order.status === "REFUNDED"
                ? locale === "en"
                  ? "Order refunded"
                  : "Commande remboursée"
                : t("successTitle")}
            </AutoFocusHeading>
            <p className="text-foreground">
              {isLocalDevMode()
                ? locale === "en"
                  ? "Test order. Confirmation emails are captured in the local test inbox."
                  : "Commande de test. Les e-mails sont capturés dans la boîte de réception locale."
                : order.confirmationSent
                  ? t("successSubtitle")
                  : locale === "en"
                    ? "Your order is saved. Your confirmation email is being prepared."
                    : "Votre commande est enregistrée. L’e-mail de confirmation est en préparation."}
            </p>
            {order.trackingNumber && (
              <p>
                {locale === "en" ? "Tracking number" : "Numéro de suivi"} :{" "}
                <strong>{order.trackingNumber}</strong>
              </p>
            )}
            <div className="border-border mt-4 w-full border p-6 text-left">
              <p className="font-heading text-sm font-semibold uppercase">
                {t("orderNumber")}
              </p>
              <p className="mt-1 font-mono text-lg select-all">
                {order.orderNumber}
              </p>
              <ul className="mt-4 divide-y divide-neutral-200">
                {order.items.map((item) => (
                  <li key={item.id} className="py-3">
                    <p>
                      {item.quantity} × {item.productName} — {item.size}
                    </p>
                    <FlockingSummary {...item} />
                  </li>
                ))}
              </ul>
              <p className="mt-4 font-semibold">
                {formatPriceCents(order.totalCents, order.currency, locale)}
              </p>
            </div>
            <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/boutique"
                className="font-heading border-border hover:bg-surface-alt border px-6 py-3 text-sm font-semibold uppercase"
              >
                {t("continueShopping")}
              </Link>
            </div>
          </>
        )}

      {order && order.status === "PENDING" && (
        <>
          <AutoFocusHeading className="font-heading text-2xl font-bold uppercase">
            {t("successTitleWaiting")}
          </AutoFocusHeading>
          <p role="status" aria-live="polite" className="text-foreground">
            {t("successPendingText")}
          </p>
          <p className="text-foreground/70 text-sm">
            {t("orderNumber")}: {order.orderNumber}
          </p>
          <ul className="w-full text-left">
            {order.items.map((item) => (
              <li key={item.id} className="border-b py-3">
                {item.quantity} × {item.productName} — {item.size}
                <FlockingSummary {...item} />
              </li>
            ))}
          </ul>
          <PendingPaymentPoller />
        </>
      )}

      {order && (order.status === "FAILED" || order.status === "CANCELLED") && (
        <>
          <AutoFocusHeading className="font-heading text-2xl font-bold uppercase">
            {t("failedTitle")}
          </AutoFocusHeading>
          <p className="text-foreground">{t("failedText")}</p>
          <Link
            href="/boutique"
            className="font-heading bg-primary hover:bg-primary-hover px-6 py-3 text-sm font-semibold text-white uppercase"
          >
            {t("continueShopping")}
          </Link>
        </>
      )}
    </div>
  );
}
