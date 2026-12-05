import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tests du service panier (`src/server/services/cart.ts`) : ajout,
 * modification, suppression d'item, gestion du stock insuffisant (409),
 * panier vide. Aucun appel réseau/DB réel — cookie et Prisma mockés en
 * mémoire, fidèles au comportement réel (upsert composite, filtrage par
 * token).
 */

interface FakeVariant {
  id: string;
  productId: string;
  productStatus: "ACTIVE" | "ARCHIVED";
  size: string;
  color: string;
  priceCents: number;
  currency: string;
  stock: number;
}

interface FakeCartItem {
  id: string;
  cartId: string;
  flockName?: string;
  flockNumber?: string;
  variantId: string;
  quantity: number;
}

interface FakeCart {
  id: string;
  token: string;
  status: "ACTIVE" | "CONVERTED";
  userId?: string | null;
}

let carts: FakeCart[];
let items: FakeCartItem[];
let variants: FakeVariant[];
let cookieToken: string | null;
let itemIdSeq = 0;
let cartIdSeq = 0;
let sessionUserId: string | null = null;
vi.mock("@/auth", () => ({
  auth: vi.fn(async () =>
    sessionUserId ? { user: { id: sessionUserId } } : null,
  ),
}));

function cartWithItems(cart: FakeCart) {
  return {
    ...cart,
    items: items
      .filter((i) => i.cartId === cart.id)
      .map((i) => ({
        ...i,
        variant: {
          ...variants.find((v) => v.id === i.variantId)!,
          product: {
            status: variants.find((v) => v.id === i.variantId)!.productStatus,
            slug: "produit",
            nameFr: "Produit",
            images: [{ url: "/products/first.jpg" }],
          },
        },
      })),
  };
}

vi.mock("@/lib/prisma", () => ({
  prisma: {
    cart: {
      findUnique: vi.fn(
        async ({ where }: { where: { token?: string; id?: string } }) => {
          const cart = carts.find((c) =>
            where.token ? c.token === where.token : c.id === where.id,
          );
          return cart ? cartWithItems(cart) : null;
        },
      ),
      findFirst: vi.fn(
        async ({ where }: { where: { userId: string; status: string } }) => {
          const cart = carts.find(
            (c) => c.userId === where.userId && c.status === where.status,
          );
          return cart ? cartWithItems(cart) : null;
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { userId: string };
        }) => {
          const cart = carts.find((c) => c.id === where.id)!;
          Object.assign(cart, data);
          return cartWithItems(cart);
        },
      ),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const cart = carts.find((c) => c.id === where.id);
        if (!cart) throw new Error("not found");
        return cartWithItems(cart);
      }),
      create: vi.fn(
        async ({
          data,
        }: {
          data: { token: string; userId?: string | null };
        }) => {
          const cart: FakeCart = {
            id: `cart_${++cartIdSeq}`,
            token: data.token,
            userId: data.userId,
            status: "ACTIVE",
          };
          carts.push(cart);
          return cartWithItems(cart);
        },
      ),
    },
    cartItem: {
      upsert: vi.fn(
        async ({
          where,
          update,
          create,
        }: {
          where: {
            cartId_variantId_flockName_flockNumber: {
              cartId: string;
              variantId: string;
              flockName: string;
              flockNumber: string;
            };
          };
          update: { quantity: number };
          create: { cartId: string; variantId: string; quantity: number };
        }) => {
          const existing = items.find(
            (i) =>
              i.cartId ===
                where.cartId_variantId_flockName_flockNumber.cartId &&
              i.variantId ===
                where.cartId_variantId_flockName_flockNumber.variantId &&
              (i.flockName ?? "") ===
                where.cartId_variantId_flockName_flockNumber.flockName &&
              (i.flockNumber ?? "") ===
                where.cartId_variantId_flockName_flockNumber.flockNumber,
          );
          if (existing) {
            existing.quantity = update.quantity;
            return existing;
          }
          const item: FakeCartItem = { id: `item_${++itemIdSeq}`, ...create };
          items.push(item);
          return item;
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { quantity: number };
        }) => {
          const item = items.find((i) => i.id === where.id)!;
          item.quantity = data.quantity;
          return item;
        },
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        items = items.filter((i) => i.id !== where.id);
      }),
    },
    productVariant: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const variant = variants.find((v) => v.id === where.id);
        if (!variant) return null;
        return {
          ...variant,
          product: {
            status: variant.productStatus,
            slug: "maillot-collector-2027",
          },
        };
      }),
    },
  },
}));

vi.mock("@/lib/cart-cookie", () => ({
  readCartToken: vi.fn(async () => cookieToken),
  readOrCreateCartToken: vi.fn(async () => {
    if (cookieToken) return { token: cookieToken, isNew: false };
    cookieToken = "tok_new";
    return { token: cookieToken, isNew: true };
  }),
  clearCartCookie: vi.fn(async () => {
    cookieToken = null;
  }),
  setCartToken: vi.fn(async (token: string) => {
    cookieToken = token;
  }),
}));

const { addCartItem, updateCartItemQuantity, removeCartItem, getCurrentCart } =
  await import("@/server/services/cart");
const { InsufficientStockError, NotFoundError, ValidationError } =
  await import("@/server/errors");

function makeVariant(
  overrides: Partial<FakeVariant> & { id: string },
): FakeVariant {
  return {
    productId: "p1",
    productStatus: "ACTIVE",
    size: "M",
    color: "Noir",
    priceCents: 3900,
    currency: "eur",
    stock: 10,
    ...overrides,
  };
}

beforeEach(() => {
  carts = [];
  items = [];
  variants = [];
  cookieToken = null;
  itemIdSeq = 0;
  cartIdSeq = 0;
  sessionUserId = null;
});

describe("getCurrentCart — panier vide", () => {
  it("retourne null si aucun cookie panier", async () => {
    const result = await getCurrentCart();
    expect(result).toBeNull();
  });

  it("retourne null si le cookie référence un panier inexistant/converti", async () => {
    cookieToken = "tok_inexistant";
    const result = await getCurrentCart();
    expect(result).toBeNull();
  });
});

describe("addCartItem", () => {
  it("crée le panier et ajoute un item si aucun panier n'existe encore", async () => {
    variants.push(makeVariant({ id: "v1", stock: 10 }));

    const cart = await addCartItem({ variantId: "v1", quantity: 2 });

    expect(cart.items).toHaveLength(1);
    expect(cart.items[0].quantity).toBe(2);
    expect(cart.itemCount).toBe(2);
    expect(cart.subtotalCents).toBe(7800);
  });

  it("incrémente la quantité si la variante est déjà dans le panier", async () => {
    variants.push(makeVariant({ id: "v1", stock: 10 }));
    await addCartItem({ variantId: "v1", quantity: 2 });

    const cart = await addCartItem({ variantId: "v1", quantity: 3 });

    expect(cart.items).toHaveLength(1);
    expect(cart.items[0].quantity).toBe(5);
  });

  it("rejette une quantité <= 0 (ValidationError)", async () => {
    variants.push(makeVariant({ id: "v1", stock: 10 }));
    await expect(
      addCartItem({ variantId: "v1", quantity: 0 }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejette l'ajout d'une variante inconnue (NotFoundError)", async () => {
    await expect(
      addCartItem({ variantId: "inconnue", quantity: 1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejette l'ajout d'une variante d'un produit archivé (NotFoundError, jamais exposée)", async () => {
    variants.push(
      makeVariant({ id: "v1", stock: 10, productStatus: "ARCHIVED" }),
    );
    await expect(
      addCartItem({ variantId: "v1", quantity: 1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejette l'ajout d'une variante en rupture de stock (stock=0) — InsufficientStockError (409)", async () => {
    variants.push(makeVariant({ id: "v1", stock: 0 }));

    await expect(
      addCartItem({ variantId: "v1", quantity: 1 }),
    ).rejects.toBeInstanceOf(InsufficientStockError);
  });

  it("rejette l'ajout si la quantité demandée dépasse le stock disponible (409)", async () => {
    variants.push(makeVariant({ id: "v1", stock: 3 }));

    const error = await addCartItem({ variantId: "v1", quantity: 5 }).catch(
      (e) => e,
    );
    expect(error).toBeInstanceOf(InsufficientStockError);
    expect(error.available).toBe(3);
    expect(error.requested).toBe(5);
  });

  it("rejette l'incrément cumulé qui dépasse le stock (2 déjà présents + 5 demandés > stock=5)", async () => {
    variants.push(makeVariant({ id: "v1", stock: 5 }));
    await addCartItem({ variantId: "v1", quantity: 2 });

    await expect(
      addCartItem({ variantId: "v1", quantity: 5 }),
    ).rejects.toBeInstanceOf(InsufficientStockError);
  });
});

describe("updateCartItemQuantity", () => {
  it("modifie la quantité d'un item existant", async () => {
    variants.push(makeVariant({ id: "v1", stock: 10 }));
    const initial = await addCartItem({ variantId: "v1", quantity: 1 });

    const updated = await updateCartItemQuantity({
      itemId: initial.items[0].id,
      quantity: 4,
    });

    expect(updated.items[0].quantity).toBe(4);
  });

  it("supprime l'item si quantity=0", async () => {
    variants.push(makeVariant({ id: "v1", stock: 10 }));
    const initial = await addCartItem({ variantId: "v1", quantity: 1 });

    const updated = await updateCartItemQuantity({
      itemId: initial.items[0].id,
      quantity: 0,
    });

    expect(updated.items).toHaveLength(0);
  });

  it("rejette si aucun panier actif (pas de cookie) — NotFoundError", async () => {
    await expect(
      updateCartItemQuantity({ itemId: "item_x", quantity: 1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejette si l'item n'appartient pas au panier courant — NotFoundError", async () => {
    variants.push(makeVariant({ id: "v1", stock: 10 }));
    await addCartItem({ variantId: "v1", quantity: 1 });

    await expect(
      updateCartItemQuantity({ itemId: "item_inexistant", quantity: 1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejette la mise à jour si le nouveau total dépasse le stock disponible (409)", async () => {
    variants.push(makeVariant({ id: "v1", stock: 5 }));
    const initial = await addCartItem({ variantId: "v1", quantity: 1 });

    await expect(
      updateCartItemQuantity({ itemId: initial.items[0].id, quantity: 10 }),
    ).rejects.toBeInstanceOf(InsufficientStockError);
  });
});

describe("removeCartItem", () => {
  it("retire un item du panier", async () => {
    variants.push(makeVariant({ id: "v1", stock: 10 }));
    const initial = await addCartItem({ variantId: "v1", quantity: 1 });

    const updated = await removeCartItem({ itemId: initial.items[0].id });

    expect(updated.items).toHaveLength(0);
    expect(updated.itemCount).toBe(0);
    expect(updated.subtotalCents).toBe(0);
  });

  it("rejette si l'item n'existe pas dans le panier courant", async () => {
    await expect(removeCartItem({ itemId: "item_x" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("flocage", () => {
  it("distingue les pseudos, fusionne les identiques, conserve 07 et normalise le nom", async () => {
    variants.push(makeVariant({ id: "v1" }));
    await addCartItem({
      variantId: "v1",
      quantity: 1,
      flockName: " alice ",
      flockNumber: "07",
    });
    await addCartItem({
      variantId: "v1",
      quantity: 1,
      flockName: "BOB",
      flockNumber: "7",
    });
    const cart = await addCartItem({
      variantId: "v1",
      quantity: 1,
      flockName: "ALICE",
      flockNumber: "07",
    });
    expect(cart.items).toHaveLength(2);
    expect(cart.items[0]).toMatchObject({
      flockName: "ALICE",
      flockNumber: "07",
      quantity: 2,
    });
    expect(cart.items[1]).toMatchObject({
      flockName: "BOB",
      flockNumber: "7",
      quantity: 1,
    });
  });
  it("contrôle le stock cumulé des flocages différents à l'ajout et la modification", async () => {
    variants.push(makeVariant({ id: "v1", stock: 3 }));
    await addCartItem({ variantId: "v1", quantity: 2, flockName: "ALICE" });
    const cart = await addCartItem({
      variantId: "v1",
      quantity: 1,
      flockName: "BOB",
    });
    await expect(
      addCartItem({ variantId: "v1", quantity: 1, flockName: "CHRIS" }),
    ).rejects.toThrow(InsufficientStockError);
    await expect(
      updateCartItemQuantity({ itemId: cart.items[1].id, quantity: 2 }),
    ).rejects.toThrow(InsufficientStockError);
  });
  it.each([
    { flockName: "<script>" },
    { flockName: "A".repeat(17) },
    { flockNumber: "100" },
    { flockNumber: "-1" },
  ])("rejette un flocage invalide %j", async (flocking) => {
    await expect(
      addCartItem({ variantId: "v1", quantity: 1, ...flocking }),
    ).rejects.toThrow(ValidationError);
  });
});

describe("isolation des paniers et projection", () => {
  it("lie un panier créé après connexion au compte courant", async () => {
    sessionUserId = "alice";
    variants.push(makeVariant({ id: "v1" }));
    await addCartItem({ variantId: "v1", quantity: 1 });
    expect(carts[0].userId).toBe("alice");
  });
  it("masque et protège le panier d'un autre compte ou d'une session expirée", async () => {
    sessionUserId = "alice";
    variants.push(makeVariant({ id: "v1" }));
    const initial = await addCartItem({ variantId: "v1", quantity: 1 });
    for (const nextUser of [null, "bob"]) {
      sessionUserId = nextUser;
      expect(await getCurrentCart()).toBeNull();
      await expect(
        updateCartItemQuantity({ itemId: initial.items[0].id, quantity: 2 }),
      ).rejects.toThrow(NotFoundError);
    }
    expect(items[0].quantity).toBe(1);
  });
  it("restaure le panier du compte lors d'un nouvel ajout avec cookie perdu", async () => {
    variants.push(makeVariant({ id: "v1" }));
    carts.push({
      id: "alice-cart",
      token: "alice-token",
      userId: "alice",
      status: "ACTIVE",
    });
    sessionUserId = "alice";
    const cart = await addCartItem({ variantId: "v1", quantity: 1 });
    expect(cart.id).toBe("alice-cart");
    expect(cookieToken).toBe("alice-token");
    expect(carts).toHaveLength(1);
  });
  it("présente la photo et interdit de commander un produit archivé déjà au panier", async () => {
    variants.push(makeVariant({ id: "v1" }));
    const initial = await addCartItem({ variantId: "v1", quantity: 1 });
    expect(initial.items[0].thumbnail).toBe("/products/first.jpg");
    variants[0].productStatus = "ARCHIVED";
    expect((await getCurrentCart())?.items[0].availableStock).toBe(0);
  });
  it.each([1.5, NaN, Infinity, 100])(
    "rejette une quantité invalide %s",
    async (quantity) => {
      await expect(addCartItem({ variantId: "v1", quantity })).rejects.toThrow(
        ValidationError,
      );
    },
  );
});
