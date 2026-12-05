import { randomInt } from "node:crypto";

/**
 * Génère un numéro de commande lisible et présentable au client, distinct
 * de l'id technique (cuid). Format : WK-<année>-<6 chiffres aléatoires>.
 *
 * Ce n'est volontairement PAS un compteur séquentiel (éviterait de révéler
 * le volume de commandes de la boutique) ; l'unicité réelle est garantie
 * par la contrainte `@unique` sur `Order.orderNumber` + une re-tentative en
 * cas de collision (voir order-fulfillment.ts).
 */
export function generateOrderNumber(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const suffix = randomInt(0, 1_000_000).toString().padStart(6, "0");
  return `WK-${year}-${suffix}`;
}
