import { flockingText } from "@/lib/flocking";
import { sendEmail } from "@/server/services/mailer";
import type { AdminOrderDetailDTO } from "@/server/dto/order";

const BRAND_RED = "#960A13";

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

function formatPrice(cents: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * E-mail « votre commande est en route », envoyé au passage au statut SHIPPED.
 *
 * Le transporteur n'étant pas encore arrêté, aucun lien de suivi n'est
 * construit : seul le numéro est communiqué, ainsi que le lien vers l'espace
 * client. Ajouter le lien transporteur ici le jour où le choix est fait.
 */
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

  const tracking = order.trackingNumber ?? "—";
  const total = formatPrice(order.totalCents, order.currency);
  const accountUrl = `${siteUrl()}/checkout/success?session_id=${encodeURIComponent(order.stripeCheckoutSessionId)}`;

  const itemLines = order.items
    .map(
      (item) =>
        `- ${item.productName} (${item.size} / ${item.color}) × ${item.quantity}${flockingText(item) ? ` — ${flockingText(item)}` : ""}`,
    )
    .join("\n");

  const text = [
    `Votre commande ${order.orderNumber} est en route.`,
    "",
    `Numéro de suivi : ${tracking}`,
    "",
    "Articles expédiés :",
    itemLines,
    "",
    `Total : ${total}`,
    "",
    `Suivre votre commande : ${accountUrl}`,
    "",
    "Merci de votre confiance,",
    "L'équipe Wooka Esport",
  ].join("\n");

  const itemRows = order.items
    .map(
      (item) =>
        `<tr><td style="padding:6px 0;">${escapeHtml(item.productName)} <span style="color:#666;">(${escapeHtml(item.size)} / ${escapeHtml(item.color)})</span>${flockingText(item) ? `<br/>${escapeHtml(flockingText(item))}` : ""}</td><td style="padding:6px 0;text-align:right;">× ${item.quantity}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="fr"><body style="margin:0;padding:24px;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#111;">
  <table role="presentation" style="max-width:560px;margin:0 auto;background:#fff;padding:32px;">
    <tr><td>
      <h1 style="margin:0 0 8px;font-size:22px;text-transform:uppercase;">Votre commande est en route</h1>
      <p style="margin:0 0 24px;color:#555;">Commande ${escapeHtml(order.orderNumber)}</p>

      <p style="margin:0 0 4px;font-size:13px;text-transform:uppercase;color:#666;">Numéro de suivi</p>
      <p style="margin:0 0 24px;font-family:monospace;font-size:18px;font-weight:bold;">${escapeHtml(tracking)}</p>

      <table role="presentation" style="width:100%;border-top:1px solid #e5e5e5;border-bottom:1px solid #e5e5e5;margin-bottom:16px;">
        ${itemRows}
      </table>
      <p style="margin:0 0 24px;text-align:right;font-weight:bold;">Total : ${escapeHtml(total)}</p>

      <a href="${accountUrl}" style="display:inline-block;background:${BRAND_RED};color:#fff;padding:14px 28px;text-decoration:none;font-weight:bold;text-transform:uppercase;font-size:14px;">Suivre ma commande</a>

      <p style="margin:32px 0 0;color:#777;font-size:13px;">Merci de votre confiance,<br>L'équipe Wooka Esport</p>
    </td></tr>
  </table>
</body></html>`;

  return sendEmail({
    idempotencyKey: `shipped-${order.id}-${tracking}`,
    to: recipient,
    subject: `Votre commande ${order.orderNumber} est en route`,
    html,
    text,
  });
}
