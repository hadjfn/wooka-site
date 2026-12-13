import { flockingText } from "@/lib/flocking";
import { legalConfig } from "@/lib/legal/config";
import { sendEmail } from "@/server/services/mailer";
import type { AdminOrderDetailDTO } from "@/server/dto/order";
import { escapeHtml } from "@/lib/legal/request";
import {
  emailButton,
  emailHeading,
  emailItems,
  emailLayout,
  emailSection,
  emailSiteUrl,
  emailSteps,
  formatEmailPrice,
} from "./email-layout";

/** Colissimo is the shop's carrier (owner's decision, 2026-12-06). */
function carrierTrackingUrl(trackingNumber: string): string {
  return `https://www.laposte.fr/outils/suivre-vos-envois?code=${encodeURIComponent(trackingNumber)}`;
}

export function buildShippedEmail(order: AdminOrderDetailDTO): {
  subject: string;
  html: string;
  text: string;
} {
  const tracking = order.trackingNumber?.trim() ?? "";
  const total = formatEmailPrice(order.totalCents, order.currency);
  const orderUrl = `${emailSiteUrl()}/checkout/success?session_id=${encodeURIComponent(order.stripeCheckoutSessionId)}`;

  const text = [
    `Votre commande ${order.orderNumber} est en route.`,
    "",
    `Numéro de suivi Colissimo : ${tracking || "—"}`,
    ...(tracking ? [`Suivre le colis : ${carrierTrackingUrl(tracking)}`] : []),
    "",
    "Articles expédiés :",
    ...order.items.map(
      (item) =>
        `- ${item.productName} (${item.size} / ${item.color}) × ${item.quantity}${flockingText(item) ? ` — ${flockingText(item)}` : ""}`,
    ),
    "",
    `Total : ${total}`,
    "",
    `Voir votre commande : ${orderUrl}`,
    "",
    "Merci de votre confiance,",
    "L'équipe Wooka Esport",
  ].join("\n");

  const html = emailLayout({
    title: "Votre commande est en route !",
    preheader: tracking
      ? `Numéro de suivi Colissimo : ${tracking}`
      : "Votre colis vient de partir.",
    intro: "Votre colis vient de partir. Il arrive par Colissimo (La Poste).",
    orderNumber: order.orderNumber,
    contactEmail: legalConfig().email,
    sections: [
      emailSection(
        emailSteps(
          ["Commande confirmée", "Préparation et flocage", "Expédition"],
          3,
        ),
      ),
      ...(tracking
        ? [
            emailSection(
              `<div style="padding:20px;border:1px solid #eadfdf;background:#fbf8f8;text-align:center;font-family:Arial,Helvetica,sans-serif;"><div style="font-size:13px;color:#777777;">Numéro de suivi</div><div style="margin:4px 0 18px;font-size:22px;font-weight:bold;letter-spacing:1px;color:#111111;">${escapeHtml(tracking)}</div>${emailButton("Suivre mon colis", carrierTrackingUrl(tracking))}</div>`,
            ),
          ]
        : []),
      emailSection(
        emailHeading("Dans votre colis") +
          emailItems(
            order.items.map((item) => ({ ...item, name: item.productName })),
          ) +
          `<p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#555555;">Total payé : <strong style="color:#111111;">${escapeHtml(total)}</strong> · <a href="${escapeHtml(orderUrl)}" style="color:#960a13;">Voir ma commande</a></p>`,
      ),
    ],
  });

  return {
    subject: `Votre commande ${order.orderNumber} est en route`,
    html,
    text,
  };
}

/** E-mail « votre commande est en route », envoyé au passage au statut SHIPPED. */
export async function sendOrderShippedEmail(
  order: AdminOrderDetailDTO,
): Promise<boolean> {
  const recipient = order.customerEmail;
  if (!recipient) {
    console.warn(
      `[order-emails] Commande ${order.orderNumber} sans e-mail destinataire — envoi ignoré.`,
    );
    return false;
  }
  return sendEmail({
    idempotencyKey: `shipped-${order.id}-${order.trackingNumber ?? "—"}`,
    to: recipient,
    ...buildShippedEmail(order),
  });
}
