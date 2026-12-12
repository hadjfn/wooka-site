import { isLocalDevMode } from "@/lib/dev-mode";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { handleStripeWebhookEvent } from "@/server/services/order-fulfillment";
import { refreshCatalogCache } from "@/server/services/catalog-cache";

/**
 * Webhook Stripe — `POST /api/webhooks/stripe`.
 *
 * Règles impératives (skill stripe-best-practices) :
 * - La signature est TOUJOURS vérifiée (`stripe.webhooks.constructEvent`)
 *   avant tout traitement, avec le corps de requête BRUT (jamais parsé en
 *   JSON par le framework, sinon la signature ne correspondrait plus).
 * - Ce endpoint ne fait AUCUNE hypothèse de confiance sur le payload avant
 *   vérification de signature.
 * - Le fulfillment (création de commande, décrément de stock) est délégué à
 *   `handleStripeWebhookEvent`, idempotent par construction.
 *
 * Next.js App Router route handlers désactivent le bodyParser JSON par
 * défaut : `request.text()` retourne bien le corps brut non modifié.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    logger.error("STRIPE_WEBHOOK_SECRET n'est pas configuré : webhook refusé.");
    return NextResponse.json(
      { error: "Webhook non configuré." },
      { status: 500 },
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Signature Stripe manquante." },
      { status: 400 },
    );
  }

  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    logger.warn("Signature Stripe invalide — event rejeté.", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Signature invalide." }, { status: 400 });
  }

  if (process.env.VERCEL_ENV === "production" && !event.livemode) {
    return NextResponse.json(
      { error: "Événement de test interdit en production." },
      { status: 400 },
    );
  }

  if (
    process.env.WOOKA_DEV_MODE === "true" &&
    (!isLocalDevMode() || event.livemode)
  ) {
    return NextResponse.json(
      { error: "Événement live interdit en développement." },
      { status: 400 },
    );
  }

  try {
    await handleStripeWebhookEvent(event);
    refreshCatalogCache();
  } catch (error) {
    // On logge l'erreur en détail côté serveur uniquement (jamais exposée au
    // client) et on renvoie un 500 : Stripe considérera l'event comme non
    // acquitté et le re-livrera automatiquement (idempotence garantie côté
    // handler, voir order-fulfillment.ts).
    logger.error("Échec du traitement d'un event Stripe.", {
      eventId: event.id,
      type: event.type,
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { error: "Erreur de traitement interne." },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
