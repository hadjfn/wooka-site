import { auth } from "@/auth";
import { flockingSchema, sameFlocking } from "@/lib/flocking";
import { isCollectorJerseySlug } from "@/lib/collector-jersey";
import { prisma } from "@/lib/prisma";
import {
  clearCartCookie,
  readCartToken,
  readOrCreateCartToken,
  setCartToken,
} from "@/lib/cart-cookie";
import {
  InsufficientStockError,
  NotFoundError,
  ValidationError,
} from "@/server/errors";
import type { CartDTO, CartItemDTO } from "@/server/dto/cart";
import type { Cart, CartItem, Product, ProductVariant } from "@prisma/client";

type CartWithItems = Cart & {
  items: (CartItem & {
    variant: ProductVariant & {
      product: Product & { images?: { url: string }[] };
    };
  })[];
};

const cartInclude = {
  items: {
    include: {
      variant: {
        include: {
          product: {
            include: {
              images: { orderBy: { position: "asc" as const }, take: 1 },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" as const },
  },
} as const;

function toCartDTO(cart: CartWithItems): CartDTO {
  const items: CartItemDTO[] = cart.items.map((item) => ({
    id: item.id,
    variantId: item.variantId,
    flockName: item.flockName ?? "",
    flockNumber: item.flockNumber ?? "",
    productSlug: item.variant.product.slug,
    // Nom "à plat" par défaut FR ; le frontend Phase 5 pourra re-fetcher via
    // le catalogue localisé s'il a besoin de l'anglais dans le panier.
    productName: item.variant.product.nameFr,
    size: item.variant.size,
    color: item.variant.color,
    quantity: item.quantity,
    unitPriceCents: item.variant.priceCents,
    currency: item.variant.currency,
    lineTotalCents: item.variant.priceCents * item.quantity,
    availableStock:
      item.variant.product.status !== "ACTIVE"
        ? 0
        : Math.max(
            0,
            item.variant.stock -
              cart.items
                .filter(
                  (i) => i.variantId === item.variantId && i.id !== item.id,
                )
                .reduce((n, i) => n + i.quantity, 0),
          ),
    thumbnail: item.variant.product.images?.[0]?.url ?? null,
  }));

  const subtotalCents = items.reduce(
    (sum, item) => sum + item.lineTotalCents,
    0,
  );
  const currency = items[0]?.currency ?? "eur";

  return {
    id: cart.id,
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents,
    currency,
  };
}

/** Récupère le panier courant (lecture seule) sans en créer un nouveau. Retourne `null` si aucun panier. */
export async function getCurrentCart(): Promise<CartDTO | null> {
  const session = await auth();
  const token = await readCartToken();
  if (!token) return null;

  const cart = await prisma.cart.findUnique({
    where: { token },
    include: cartInclude,
  });

  if (
    !cart ||
    cart.status !== "ACTIVE" ||
    (cart.userId && cart.userId !== session?.user?.id)
  )
    return null;

  return toCartDTO(cart);
}

/** Récupère le panier ACTIVE courant, ou en crée un (et pose le cookie associé). */
async function getOrCreateActiveCart(): Promise<CartWithItems> {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  let { token } = await readOrCreateCartToken();
  const existing = await prisma.cart.findUnique({
    where: { token },
    include: cartInclude,
  });
  if (
    existing?.status === "ACTIVE" &&
    (!existing.userId || existing.userId === userId)
  ) {
    if (userId && !existing.userId) {
      return prisma.cart.update({
        where: { id: existing.id },
        data: { userId },
        include: cartInclude,
      });
    }
    return existing;
  }

  // Restaurer le panier du compte, sans jamais reprendre celui d'un autre compte.
  if (userId) {
    const accountCart = await prisma.cart.findFirst({
      where: { userId, status: "ACTIVE" },
      include: cartInclude,
      orderBy: { updatedAt: "desc" },
    });
    if (accountCart) {
      await setCartToken(accountCart.token);
      return accountCart;
    }
  }
  if (existing) {
    await clearCartCookie();
    token = (await readOrCreateCartToken()).token;
  }
  return prisma.cart.create({ data: { token, userId }, include: cartInclude });
}

async function assertVariantAvailable(
  variantId: string,
  requestedQuantity: number,
) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { product: true },
  });

  if (!variant || variant.product.status !== "ACTIVE") {
    throw new NotFoundError(`Variante introuvable : ${variantId}`);
  }

  if (requestedQuantity > variant.stock) {
    throw new InsufficientStockError(
      `Stock insuffisant pour la variante ${variantId} (demandé ${requestedQuantity}, disponible ${variant.stock}).`,
      variantId,
      requestedQuantity,
      variant.stock,
    );
  }

  return variant;
}

export interface AddCartItemInput {
  variantId: string;
  quantity: number;
  flockName?: string;
  flockNumber?: string;
}

/** Ajoute une variante au panier courant (ou incrémente la quantité si déjà présente). */
export async function addCartItem(input: AddCartItemInput): Promise<CartDTO> {
  if (
    !Number.isSafeInteger(input.quantity) ||
    input.quantity < 1 ||
    input.quantity > 99
  ) {
    throw new ValidationError(
      "La quantité doit être un entier compris entre 1 et 99.",
    );
  }

  const parsed = flockingSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError("Flocage invalide.");
  const flocking = parsed.data;
  const cart = await getOrCreateActiveCart();
  const existingItem = cart.items.find(
    (item) =>
      item.variantId === input.variantId && sameFlocking(item, flocking),
  );
  const targetQuantity = (existingItem?.quantity ?? 0) + input.quantity;
  if (targetQuantity > 99)
    throw new ValidationError("Maximum 99 exemplaires par ligne de panier.");

  const totalQuantity = cart.items
    .filter((i) => i.variantId === input.variantId)
    .reduce((n, i) => n + i.quantity, input.quantity);
  const variant = await assertVariantAvailable(input.variantId, totalQuantity);
  if (
    (flocking.flockName || flocking.flockNumber) &&
    !isCollectorJerseySlug(variant.product.slug)
  )
    throw new ValidationError("Ce produit ne propose pas de flocage.");

  await prisma.cartItem.upsert({
    where: {
      cartId_variantId_flockName_flockNumber: {
        cartId: cart.id,
        variantId: input.variantId,
        ...flocking,
      },
    },
    update: { quantity: targetQuantity },
    create: {
      cartId: cart.id,
      variantId: input.variantId,
      quantity: input.quantity,
      ...flocking,
    },
  });

  const refreshed = await prisma.cart.findUniqueOrThrow({
    where: { id: cart.id },
    include: cartInclude,
  });
  return toCartDTO(refreshed);
}

export interface UpdateCartItemInput {
  itemId: string;
  quantity: number;
}

/** Modifie la quantité d'un item du panier courant (0 → suppression). Vérifie que l'item appartient bien au panier courant. */
export async function updateCartItemQuantity(
  input: UpdateCartItemInput,
): Promise<CartDTO> {
  if (
    !Number.isSafeInteger(input.quantity) ||
    input.quantity < 0 ||
    input.quantity > 99
  ) {
    throw new ValidationError(
      "La quantité doit être un entier compris entre 0 et 99.",
    );
  }
  const session = await auth();
  const token = await readCartToken();
  if (!token) {
    throw new NotFoundError("Aucun panier actif pour ce visiteur.");
  }

  const cart = await prisma.cart.findUnique({
    where: { token },
    include: cartInclude,
  });
  if (
    !cart ||
    cart.status !== "ACTIVE" ||
    (cart.userId && cart.userId !== session?.user?.id)
  ) {
    throw new NotFoundError("Aucun panier actif pour ce visiteur.");
  }

  const item = cart.items.find((candidate) => candidate.id === input.itemId);
  if (!item) {
    throw new NotFoundError(`Item de panier introuvable : ${input.itemId}`);
  }

  if (input.quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
  } else {
    await assertVariantAvailable(
      item.variantId,
      input.quantity +
        cart.items
          .filter((i) => i.variantId === item.variantId && i.id !== item.id)
          .reduce((n, i) => n + i.quantity, 0),
    );
    await prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity: input.quantity },
    });
  }

  const refreshed = await prisma.cart.findUniqueOrThrow({
    where: { id: cart.id },
    include: cartInclude,
  });
  return toCartDTO(refreshed);
}

export interface RemoveCartItemInput {
  itemId: string;
}

/** Retire un item du panier courant. Vérifie que l'item appartient bien au panier courant. */
export async function removeCartItem(
  input: RemoveCartItemInput,
): Promise<CartDTO> {
  return updateCartItemQuantity({ itemId: input.itemId, quantity: 0 });
}
