import Stripe from "stripe";
import { isLocalDevMode, isStripeTestKey } from "@/lib/dev-mode";

/**
 * Client Stripe — instance serveur UNIQUEMENT.
 *
 * Règles (skill stripe-best-practices) :
 * - Toujours instancier un client via `new Stripe(secretKey)`, jamais le
 *   pattern global déprécié `stripe.api_key = ...`.
 * - Ne JAMAIS importer ce module depuis un composant client ("use client").
 *   La clé secrète ne doit jamais transiter vers le bundle client.
 *
 * `STRIPE_SECRET_KEY` est vide en local tant que l'utilisateur n'a pas
 * fourni ses clés de test. Dans ce cas, `stripe` reste utilisable pour le
 * typage/tests unitaires (fixtures mockées), mais tout appel réseau réel
 * échouera avec une erreur Stripe explicite côté serveur (jamais côté client).
 */
// Trimmed: a key pasted into the host with a stray space or line break still works.
const secretKey = process.env.STRIPE_SECRET_KEY?.trim() ?? "";

// Le SDK Stripe refuse de s'instancier avec une chaîne vide ("Neither apiKey
// nor config.authenticator provided"), ce qui casserait `next build` (page
// data collection) tant que la vraie clé n'est pas fournie. On instancie
// donc avec un placeholder manifestement invalide si la clé réelle est
// absente ; `assertStripeConfigured()` reste le seul garde-fou utilisé
// avant tout appel réel à l'API (voir stripe-sync.ts, checkout.ts) — un
// appel réseau avec ce placeholder échouerait de toute façon avec une
// erreur d'authentification Stripe, jamais silencieusement.
const isConfigured = secretKey.length > 0;

export const stripe = new Stripe(
  isConfigured ? secretKey : "sk_test_not_configured",
  {
    // Version d'API figée explicitement pour éviter qu'une mise à jour du SDK
    // ne change silencieusement le comportement des webhooks/Checkout Sessions.
    apiVersion: "2026-08-26.dahlia",
    typescript: true,
  },
);

/** Lève une erreur explicite si la clé secrète n'est pas configurée. */
export function assertStripeConfigured(): void {
  if (
    process.env.WOOKA_DEV_MODE === "true" &&
    (!isLocalDevMode() || !isStripeTestKey())
  ) {
    throw new Error(
      "Le développement local nécessite une base locale et une clé Stripe de test sk_test_. Aucune clé live ne peut être utilisée dans ce mode.",
    );
  }
  if (!isConfigured) {
    throw new Error(
      "STRIPE_SECRET_KEY n'est pas configurée. Les clés Stripe de test doivent être fournies dans .env avant tout appel réel à l'API Stripe.",
    );
  }
}
