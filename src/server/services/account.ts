import { sameFlocking } from "@/lib/flocking";
import { prisma } from "@/lib/prisma";
import {
  clearCartCookie,
  readCartToken,
  setCartToken,
} from "@/lib/cart-cookie";
import { normalizeEmail } from "@/lib/email";
import {
  hashPassword,
  isPasswordStrongEnough,
  PASSWORD_MIN_LENGTH,
} from "@/lib/password";
import { logger } from "@/lib/logger";
import { ConflictError, ValidationError } from "@/server/errors";
import type { PublicUserDTO } from "@/server/dto/account";
import type { User } from "@prisma/client";

function toPublicUserDTO(user: User): PublicUserDTO {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export interface RegisterCustomerInput {
  email: string;
  password: string;
  name: string;
}

/**
 * Inscription d'un nouveau compte client (role CUSTOMER uniquement — jamais
 * ADMIN, impossible à choisir depuis cet endpoint public).
 *
 * NE connecte PAS automatiquement l'utilisateur (pas de session créée ici) :
 * conformément au pattern recommandé pour Auth.js v5 + Credentials, c'est
 * au frontend d'enchaîner `POST /api/auth/register` puis
 * `signIn("credentials", { email, password })` côté client juste après un
 * succès, ce qui déclenche `callbacks.signIn` dans `src/auth.ts` (fusion du
 * panier invité incluse). Voir rapport de mission pour la justification
 * détaillée de ce choix.
 */
export async function registerCustomer(
  input: RegisterCustomerInput,
): Promise<PublicUserDTO> {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();

  if (name.length === 0) {
    throw new ValidationError("Le nom est requis.");
  }
  if (!isPasswordStrongEnough(input.password)) {
    throw new ValidationError(
      `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères, une majuscule, une minuscule et un chiffre.`,
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    // Message explicite autorisé ICI (contrairement à la connexion) : c'est
    // la recommandation UX Phase 2 (docs/ux/06-compte-client.md) — le
    // formulaire d'inscription peut révéler qu'un compte existe déjà, avec
    // un lien direct vers la connexion.
    throw new ConflictError("Un compte existe déjà avec cette adresse e-mail.");
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: { email, name, passwordHash, role: "CUSTOMER" },
  });

  return toPublicUserDTO(user);
}

/**
 * Fusionne le panier invité courant (identifié via le cookie httpOnly
 * `wooka_cart`, voir src/lib/cart-cookie.ts) avec le panier du compte qui
 * vient de se connecter/s'inscrire — appelée depuis `callbacks.signIn` dans
 * `src/auth.ts`, à chaque connexion réussie (login classique ET connexion
 * automatique post-inscription côté frontend).
 *
 * Règles :
 * - Aucun panier invité → no-op.
 * - Panier invité présent, aucun panier actif existant pour ce compte → on
 *   rattache directement le panier invité au compte (pas de fusion nécessaire,
 *   aucune perte d'article, même token/cookie conservé).
 * - Les deux paniers existent → fusion ligne à ligne dans le panier du
 *   compte : quantités additionnées en cas de variante déjà présente
 *   (doublon), sinon simple ajout de la ligne. Le panier invité est ensuite
 *   supprimé et le cookie repointé vers le panier du compte (le service
 *   panier Phase 3 restant 100% cookie-based, voir cart.ts).
 *
 * Ne lève jamais d'erreur bloquante pour l'appelant : une fusion échouée ne
 * doit jamais faire échouer la connexion elle-même (best effort, erreur
 * loggée uniquement).
 */
export async function mergeGuestCartIntoAccount(userId: string): Promise<void> {
  try {
    const guestToken = await readCartToken();
    const cookieCart = guestToken
      ? await prisma.cart.findUnique({
          where: { token: guestToken },
          include: { items: true },
        })
      : null;

    // Un panier de compte n'est jamais un panier invité, même si son ancien
    // cookie subsiste dans un navigateur partagé après expiration de session.
    const guestCart =
      cookieCart?.status === "ACTIVE" &&
      (!cookieCart.userId || cookieCart.userId === userId)
        ? cookieCart
        : null;
    if (guestCart?.userId === userId) return;

    const existingUserCart = await prisma.cart.findFirst({
      where: {
        userId,
        status: "ACTIVE",
        ...(guestCart ? { id: { not: guestCart.id } } : {}),
      },
      include: { items: true },
      orderBy: { updatedAt: "desc" },
    });

    if (!guestCart) {
      if (existingUserCart) await setCartToken(existingUserCart.token);
      else if (guestToken) await clearCartCookie();
      return;
    }

    if (!existingUserCart) {
      await prisma.cart.update({
        where: { id: guestCart.id },
        data: { userId },
      });
      return;
    }

    if (guestCart.items.length > 0) {
      await prisma.$transaction(async (tx) => {
        for (const guestItem of guestCart.items) {
          const existingItem = existingUserCart.items.find(
            (item) =>
              item.variantId === guestItem.variantId &&
              sameFlocking(item, guestItem),
          );
          if (existingItem) {
            await tx.cartItem.update({
              where: { id: existingItem.id },
              data: { quantity: existingItem.quantity + guestItem.quantity },
            });
          } else {
            await tx.cartItem.create({
              data: {
                cartId: existingUserCart.id,
                variantId: guestItem.variantId,
                flockName: guestItem.flockName ?? "",
                flockNumber: guestItem.flockNumber ?? "",
                quantity: guestItem.quantity,
              },
            });
          }
        }
        await tx.cart.delete({ where: { id: guestCart.id } });
      });
    } else {
      await prisma.cart.delete({ where: { id: guestCart.id } });
    }

    await clearCartCookie();
    await setCartToken(existingUserCart.token);
  } catch (error) {
    logger.error(
      "Échec de la fusion panier invité → compte (non bloquant pour la connexion).",
      {
        userId,
        message: error instanceof Error ? error.message : String(error),
      },
    );
  }
}
