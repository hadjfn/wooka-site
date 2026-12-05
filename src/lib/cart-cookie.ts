import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Panier "invité" identifié par un cookie httpOnly signé.
 *
 * Le cookie contient `<token>.<signature>` où `token` est un UUID aléatoire
 * (la valeur stockée dans `Cart.token` en DB) et `signature` un HMAC-SHA256
 * calculé avec un secret serveur. Cela empêche un client de forger/deviner
 * un token de panier arbitraire (énumération), sans avoir besoin d'une
 * table de sessions dédiée.
 */
const CART_COOKIE_NAME = "wooka_cart";
const CART_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 jours

function getCartCookieSecret(): string {
  const secret = process.env.CART_COOKIE_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error(
      "CART_COOKIE_SECRET (ou NEXTAUTH_SECRET en fallback dev) doit être défini pour signer le cookie panier.",
    );
  }
  return secret;
}

function sign(token: string): string {
  return createHmac("sha256", getCartCookieSecret()).update(token).digest("hex");
}

function serialize(token: string): string {
  return `${token}.${sign(token)}`;
}

/** Retourne le token de panier si le cookie est présent ET que sa signature est valide. */
function parse(cookieValue: string | undefined): string | null {
  if (!cookieValue) return null;
  const separatorIndex = cookieValue.lastIndexOf(".");
  if (separatorIndex === -1) return null;

  const token = cookieValue.slice(0, separatorIndex);
  const signature = cookieValue.slice(separatorIndex + 1);
  const expectedSignature = sign(token);

  const signatureBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expectedSignature, "hex");
  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }

  return token;
}

/**
 * Lit le token de panier courant depuis le cookie httpOnly (sans le créer).
 * Utilisable dans un Server Component / route handler en lecture seule.
 */
export async function readCartToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return parse(cookieStore.get(CART_COOKIE_NAME)?.value);
}

/**
 * Pose (ou remplace) le cookie panier pour pointer explicitement vers
 * `token`. Utilisé par `readOrCreateCartToken` pour un tout nouveau token,
 * et par la fusion panier invité → compte (voir
 * src/server/services/account.ts) pour rediriger le cookie vers le panier
 * du compte après fusion, sans changer le token en DB.
 */
export async function setCartToken(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(CART_COOKIE_NAME, serialize(token), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CART_COOKIE_MAX_AGE_SECONDS,
  });
}

/**
 * Lit le token de panier courant, ou en génère un nouveau et pose le cookie
 * signé correspondant. À utiliser uniquement dans un contexte où l'écriture
 * de cookies est autorisée (Route Handler, Server Action).
 */
export async function readOrCreateCartToken(): Promise<{
  token: string;
  isNew: boolean;
}> {
  const cookieStore = await cookies();
  const existing = parse(cookieStore.get(CART_COOKIE_NAME)?.value);
  if (existing) {
    return { token: existing, isNew: false };
  }

  const token = randomUUID();
  await setCartToken(token);

  return { token, isNew: true };
}

/** Supprime le cookie panier (utilisé après conversion en commande, ou logout). */
export async function clearCartCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(CART_COOKIE_NAME);
}
