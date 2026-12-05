import { prisma } from "@/lib/prisma";
import { assertStripeConfigured, stripe } from "@/lib/stripe";
import { NotFoundError } from "@/server/errors";

export interface StripeSyncResult {
  stripeProductId: string;
  stripePriceId: string;
}

/**
 * Synchronise une `ProductVariant` locale avec Stripe (Product + Price).
 *
 * Comportement (documenté ici car non testable en live tant que
 * STRIPE_SECRET_KEY n'est pas fournie) :
 * 1. Si `variant.stripeProductId` est absent → crée un Stripe Product
 *    (metadata.variantId = id local, name = "<produit> — <taille>/<couleur>").
 * 2. Si `variant.stripePriceId` est absent → crée un Stripe Price
 *    (unit_amount = priceCents, currency = variant.currency) et le rattache
 *    au Product ci-dessus.
 * 3. Si `variant.stripePriceId` existe déjà → on récupère le Price Stripe
 *    courant et on le compare à `priceCents`/`currency` en DB.
 *    - Si identique : rien à faire (idempotent).
 *    - Si différent : **les Price Stripe sont immuables** — impossible de
 *      modifier un `unit_amount` sur un Price existant. On archive donc
 *      l'ancien Price (`active: false`) et on en crée un nouveau, dont le
 *      nouvel id remplace `stripePriceId` en DB. L'ancien Price reste
 *      consultable dans Stripe (nécessaire pour l'historique des anciennes
 *      commandes/factures) mais ne peut plus être utilisé pour un nouveau
 *      Checkout.
 *
 * Cette fonction fait des appels réseau réels à l'API Stripe : elle lève
 * une erreur explicite si `STRIPE_SECRET_KEY` n'est pas configurée (voir
 * assertStripeConfigured). Les tests unitaires ne l'appellent jamais
 * directement — ils mockent uniquement le résultat déjà persisté en DB.
 */
export async function syncVariantToStripe(variantId: string): Promise<StripeSyncResult> {
  assertStripeConfigured();

  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { product: true },
  });

  if (!variant) {
    throw new NotFoundError(`Variante introuvable : ${variantId}`);
  }

  let stripeProductId = variant.stripeProductId;
  if (!stripeProductId) {
    const stripeProduct = await stripe.products.create({
      name: `${variant.product.nameFr} — ${variant.size}/${variant.color}`,
      metadata: { variantId: variant.id, sku: variant.sku, productId: variant.productId },
    });
    stripeProductId = stripeProduct.id;
  }

  let stripePriceId = variant.stripePriceId;

  if (stripePriceId) {
    const currentPrice = await stripe.prices.retrieve(stripePriceId);
    const isUnchanged =
      currentPrice.unit_amount === variant.priceCents &&
      currentPrice.currency === variant.currency.toLowerCase() &&
      currentPrice.active;

    if (!isUnchanged) {
      // Price immuable côté Stripe : on archive l'ancien avant d'en créer un nouveau.
      if (currentPrice.active) {
        await stripe.prices.update(stripePriceId, { active: false });
      }
      stripePriceId = null;
    }
  }

  if (!stripePriceId) {
    const newPrice = await stripe.prices.create({
      product: stripeProductId,
      unit_amount: variant.priceCents,
      currency: variant.currency,
      metadata: { variantId: variant.id, sku: variant.sku },
    });
    stripePriceId = newPrice.id;
  }

  await prisma.productVariant.update({
    where: { id: variant.id },
    data: { stripeProductId, stripePriceId },
  });

  return { stripeProductId, stripePriceId };
}

/**
 * Retourne le `stripePriceId` d'une variante, en déclenchant une synchronisation
 * à la volée si absent. Utilisé par le service de checkout.
 */
export async function ensureVariantStripePriceId(variantId: string): Promise<string> {
  const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
  if (!variant) {
    throw new NotFoundError(`Variante introuvable : ${variantId}`);
  }
  if (variant.stripePriceId) {
    return variant.stripePriceId;
  }
  const { stripePriceId } = await syncVariantToStripe(variantId);
  return stripePriceId;
}
