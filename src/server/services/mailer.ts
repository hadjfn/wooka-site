/**
 * Envoi d'e-mails transactionnels.
 *
 * Volontairement agnostique du fournisseur : tant que `RESEND_API_KEY` n'est
 * pas renseignée, le transport `console` journalise le message sans rien
 * envoyer. Cela permet de développer et de tester le flux d'expédition sans
 * compte e-mail, et d'activer l'envoi réel en ajoutant simplement la clé.
 *
 * Un échec d'envoi ne doit JAMAIS faire échouer l'action métier qui l'a
 * déclenché (marquer une commande expédiée reste valide même si l'e-mail
 * ne part pas) : les erreurs sont journalisées, pas propagées.
 */

import { isLocalDevMode } from "@/lib/dev-mode";
import { captureDevEmail } from "./dev-mailbox";

export interface SendEmailInput {
  idempotencyKey?: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}

function fromAddress(): string {
  return process.env.MAIL_FROM ?? "Wooka Esport <onboarding@resend.dev>";
}

/**
 * Adresse qui reçoit les réponses des clients. Les e-mails partent d'une
 * adresse du domaine vérifié (MAIL_FROM), mais une réponse doit arriver dans
 * la boîte suivie par le club : MAIL_REPLY_TO, sinon le contact légal.
 */
function replyToAddress(): string | undefined {
  const value = (
    process.env.MAIL_REPLY_TO?.trim() ||
    process.env.LEGAL_CONTACT_EMAIL?.trim() ||
    ""
  ).trim();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value) ? value : undefined;
}

async function sendViaResend(
  input: SendEmailInput,
  apiKey: string,
): Promise<void> {
  const replyTo = replyToAddress();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(input.idempotencyKey
        ? { "Idempotency-Key": input.idempotencyKey }
        : {}),
    },
    body: JSON.stringify({
      from: fromAddress(),
      to: [input.to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend a répondu ${response.status} : ${body}`);
  }
}

/**
 * Envoie un e-mail. Ne lève jamais : renvoie `true` si l'envoi a réussi,
 * `false` si le transport est inactif ou si l'envoi a échoué.
 */
export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  if (process.env.WOOKA_DEV_MODE === "true") {
    if (!isLocalDevMode()) return false;
    try {
      await captureDevEmail(input);
      return true;
    } catch {
      return false;
    }
  }
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    console.info("[mailer] Transport inactif. E-mail non envoyé.");
    return false;
  }

  try {
    await sendViaResend(input, apiKey);
    return true;
  } catch (error) {
    console.error(
      "[mailer] Échec d’envoi transactionnel.",
      error instanceof Error ? error.name : "unknown",
    );
    return false;
  }
}
