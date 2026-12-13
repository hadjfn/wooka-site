import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "./mailer";
import { legalConfig } from "@/lib/legal/config";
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

export interface ConfirmationOrder {
  orderNumber: string;
  createdAt: Date;
  totalCents: number;
  currency: string;
  address: {
    firstName: string;
    lastName: string;
    line1: string;
    line2: string | null;
    postalCode: string;
    city: string;
    country: string;
  } | null;
  items: {
    quantity: number;
    unitPriceCents: number;
    flockName: string;
    flockNumber: string;
    variant: { size: string; color: string; product: { nameFr: string } };
  }[];
}

interface ConfirmationAgreement {
  acceptedAt: Date;
  version: string;
  cartSummary: string;
  termsText: string;
}

const frenchDate = (date: Date) =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  }).format(date);

/**
 * The text version and the small print keep the accepted contract in full:
 * the customer must receive the terms themselves, not only a link to them.
 */
export function buildConfirmationEmail(
  order: ConfirmationOrder,
  agreement: ConfirmationAgreement,
  sessionId: string,
): { subject: string; html: string; text: string } {
  const a = order.address;
  const price = (cents: number) => formatEmailPrice(cents, order.currency);
  const subtotal = order.items.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0,
  );
  const delay = agreement.cartSummary.match(/délai de (\d+) à (\d+) jours/);
  const delivery = delay
    ? `Livraison prévue sous ${delay[1]} à ${delay[2]} jours ouvrés.`
    : "";
  const trackingUrl = `${emailSiteUrl()}/checkout/success?session_id=${encodeURIComponent(sessionId)}`;

  const text = `WOOKA ESPORT — CONFIRMATION DE COMMANDE ${order.orderNumber}

Merci pour votre commande ! Votre paiement est confirmé.

Date : ${frenchDate(order.createdAt)}
Total payé (livraison et taxes comprises) : ${(order.totalCents / 100).toFixed(2)} ${order.currency.toUpperCase()}

${agreement.cartSummary}

Livraison : ${a ? `${a.firstName} ${a.lastName}, ${a.line1} ${a.line2 || ""}, ${a.postalCode} ${a.city}, ${a.country}` : "Voir les coordonnées confirmées au paiement."}

Voir ma commande : ${trackingUrl}

CGV acceptées le ${agreement.acceptedAt.toISOString()} — version ${agreement.version}

${agreement.termsText}`;

  const row = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:${strong ? "12px 0 0" : "4px 0"};font-family:Arial,Helvetica,sans-serif;font-size:${strong ? 18 : 14}px;color:${strong ? "#111111" : "#555555"};${strong ? "font-weight:bold;" : ""}">${escapeHtml(label)}</td><td align="right" style="padding:${strong ? "12px 0 0" : "4px 0"};font-family:Arial,Helvetica,sans-serif;font-size:${strong ? 18 : 14}px;color:${strong ? "#960a13" : "#555555"};white-space:nowrap;${strong ? "font-weight:bold;" : ""}">${escapeHtml(value)}</td></tr>`;
  const paragraph = (content: string) =>
    `<p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#444444;">${content}</p>`;

  const html = emailLayout({
    title: "Merci pour votre commande !",
    preheader:
      `Paiement confirmé : ${price(order.totalCents)}. ${delivery}`.trim(),
    intro:
      "Votre paiement est confirmé. Nous préparons votre commande et vous enverrons le numéro de suivi dès son départ.",
    orderNumber: order.orderNumber,
    contactEmail: legalConfig().email,
    sections: [
      emailSection(
        emailSteps(
          ["Commande confirmée", "Préparation et flocage", "Expédition"],
          1,
        ),
      ),
      emailSection(
        emailHeading("Votre commande") +
          emailItems(
            order.items.map((item) => ({
              name: item.variant.product.nameFr,
              size: item.variant.size,
              color: item.variant.color,
              quantity: item.quantity,
              flockName: item.flockName,
              flockNumber: item.flockNumber,
              price: price(item.unitPriceCents * item.quantity),
            })),
          ) +
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${row("Sous-total", price(subtotal))}${row("Livraison", price(order.totalCents - subtotal))}${row("Total payé", price(order.totalCents), true)}</table>`,
      ),
      ...(a
        ? [
            emailSection(
              emailHeading("Adresse de livraison") +
                paragraph(
                  [
                    `${a.firstName} ${a.lastName}`.trim(),
                    a.line1,
                    a.line2 ?? "",
                    `${a.postalCode} ${a.city}`,
                    a.country === "FR" ? "France" : a.country,
                  ]
                    .filter((line) => line.trim())
                    .map(escapeHtml)
                    .join("<br>") +
                    (delivery
                      ? `<br><strong style="color:#111111;">${escapeHtml(delivery)}</strong>`
                      : ""),
                ),
            ),
          ]
        : []),
      emailSection(emailButton("Voir ma commande", trackingUrl)),
    ],
    footnote: `<strong>Commande passée le ${escapeHtml(frenchDate(order.createdAt))}.</strong><br>Conditions générales de vente acceptées le ${escapeHtml(frenchDate(agreement.acceptedAt))}, version ${escapeHtml(agreement.version)}. Conservez cet e-mail : il contient votre contrat.<br><br>${escapeHtml(agreement.cartSummary).replace(/\r?\n/g, "<br>")}<br><br>${escapeHtml(agreement.termsText).replace(/\r?\n/g, "<br>")}`,
  });

  return {
    subject: `Votre commande Wooka Esport ${order.orderNumber} est confirmée`,
    html,
    text,
  };
}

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
    include: {
      address: true,
      items: {
        include: { variant: { include: { product: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  const email = order.guestEmail || session.customer_details?.email;
  if (!email) throw new Error("Contract confirmation recipient missing");
  const sent = await sendEmail({
    to: email,
    ...buildConfirmationEmail(order, agreement, session.id),
    idempotencyKey: `contract-${agreement.id}`,
  });
  if (!sent) throw new Error("Contract confirmation pending; retry webhook");
  await prisma.checkoutAgreement.update({
    where: { id },
    data: { stripeSessionId: session.id, confirmationSentAt: new Date() },
  });
}
