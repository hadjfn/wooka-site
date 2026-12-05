import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "./mailer";
import { escapeHtml } from "@/lib/legal/request";
/** Runs after fulfillment, including on webhook retries. The stored snapshot never changes. */
export async function sendContractConfirmation(
  session: Stripe.Checkout.Session,
) {
  const id = session.metadata?.agreementId;
  if (!id) return; // Legacy sessions created before the legal workflow.
  const agreement = await prisma.checkoutAgreement.findUniqueOrThrow({
    where: { id },
  });
  if (agreement.confirmationSentAt) return;
  if (agreement.stripeSessionId && agreement.stripeSessionId !== session.id)
    throw new Error("Agreement/session mismatch");
  const order = await prisma.order.findUniqueOrThrow({
    where: { stripeCheckoutSessionId: session.id },
    include: { address: true },
  });
  const email = order.guestEmail || session.customer_details?.email;
  if (!email) throw new Error("Contract confirmation recipient missing");
  const a = order.address;
  const text = `WOOKA SHOP — CONFIRMATION DE COMMANDE ${order.orderNumber}\nDate : ${order.createdAt.toISOString()}\nTotal payé (livraison et taxes comprises) : ${(order.totalCents / 100).toFixed(2)} ${order.currency.toUpperCase()}\n\n${agreement.cartSummary}\n\nLivraison : ${a ? `${a.firstName} ${a.lastName}, ${a.line1} ${a.line2 || ""}, ${a.postalCode} ${a.city}, ${a.country}` : "Voir les coordonnées confirmées au paiement."}\n\nCGV acceptées le ${agreement.acceptedAt.toISOString()} — version ${agreement.version}\n\n${agreement.termsText}`;
  const sent = await sendEmail({
    to: email,
    subject: `Wooka — confirmation ${order.orderNumber}`,
    text,
    html: `<pre style="white-space:pre-wrap;font-family:sans-serif">${escapeHtml(text)}</pre>`,
    idempotencyKey: `contract-${agreement.id}`,
  });
  if (!sent) throw new Error("Contract confirmation pending; retry webhook");
  await prisma.checkoutAgreement.update({
    where: { id },
    data: { stripeSessionId: session.id, confirmationSentAt: new Date() },
  });
}
