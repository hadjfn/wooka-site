import { beforeEach, describe, expect, it, vi } from "vitest";

interface FakeCartItem {
  flockName?: string;
  flockNumber?: string;
  id: string;
  cartId: string;
  variantId: string;
  quantity: number;
}

interface FakeCart {
  id: string;
  token: string;
  userId: string | null;
  status: "ACTIVE" | "CONVERTED";
}

let carts: FakeCart[];
let items: FakeCartItem[];
let guestTokenCookie: string | null;
let setCartTokenCalls: string[];
let clearCartCookieCalls: number;
let itemIdSeq = 0;

function cartWithItems(cart: FakeCart) {
  return { ...cart, items: items.filter((i) => i.cartId === cart.id) };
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
        async ({
          where,
        }: {
          where: { userId: string; status: string; id?: { not: string } };
        }) => {
          const cart = carts.find(
            (c) =>
              c.userId === where.userId &&
              c.status === where.status &&
              (!where.id || c.id !== where.id.not),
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
          data: Partial<FakeCart>;
        }) => {
          const cart = carts.find((c) => c.id === where.id)!;
          Object.assign(cart, data);
          return cart;
        },
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        carts = carts.filter((c) => c.id !== where.id);
        items = items.filter((i) => i.cartId !== where.id);
      }),
    },
    cartItem: {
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
      create: vi.fn(async ({ data }: { data: Omit<FakeCartItem, "id"> }) => {
        const item: FakeCartItem = { id: `item_${++itemIdSeq}`, ...data };
        items.push(item);
        return item;
      }),
    },
    $transaction: vi.fn(async (callback: (tx: unknown) => Promise<void>) => {
      // Le fake exécute directement les mêmes mocks (pas de vraie isolation
      // transactionnelle nécessaire pour ce test : on vérifie le résultat final).
      const { prisma } = await import("@/lib/prisma");
      await callback(prisma);
    }),
  },
}));

vi.mock("@/lib/cart-cookie", () => ({
  readCartToken: vi.fn(async () => guestTokenCookie),
  clearCartCookie: vi.fn(async () => {
    clearCartCookieCalls += 1;
  }),
  setCartToken: vi.fn(async (token: string) => {
    setCartTokenCalls.push(token);
  }),
}));

const { mergeGuestCartIntoAccount } = await import("@/server/services/account");

beforeEach(() => {
  carts = [];
  items = [];
  guestTokenCookie = null;
  setCartTokenCalls = [];
  clearCartCookieCalls = 0;
  itemIdSeq = 0;
});

describe("mergeGuestCartIntoAccount — fusion panier invité → compte", () => {
  it("ne fait rien si aucun panier invité (pas de cookie)", async () => {
    guestTokenCookie = null;
    await mergeGuestCartIntoAccount("user_1");
    expect(setCartTokenCalls).toHaveLength(0);
  });

  it("rattache directement le panier invité si l'utilisateur n'a pas encore de panier", async () => {
    carts.push({
      id: "cart_guest",
      token: "tok_guest",
      userId: null,
      status: "ACTIVE",
    });
    items.push({
      id: "item_1",
      cartId: "cart_guest",
      variantId: "variant_A",
      quantity: 2,
    });
    guestTokenCookie = "tok_guest";

    await mergeGuestCartIntoAccount("user_1");

    const guestCart = carts.find((c) => c.id === "cart_guest")!;
    expect(guestCart.userId).toBe("user_1");
    // Un seul panier existant au final : pas de fusion nécessaire, cookie inchangé.
    expect(setCartTokenCalls).toHaveLength(0);
  });

  it("fusionne les items en additionnant les quantités en cas de variante en doublon", async () => {
    // Panier du compte existant, déjà rattaché (ex. créé lors d'une session précédente).
    carts.push({
      id: "cart_user",
      token: "tok_user",
      userId: "user_1",
      status: "ACTIVE",
    });
    items.push({
      id: "item_user_A",
      cartId: "cart_user",
      variantId: "variant_A",
      quantity: 1,
    });
    items.push({
      id: "item_user_B",
      cartId: "cart_user",
      variantId: "variant_B",
      quantity: 1,
    });

    // Panier invité courant (cookie), avec un doublon sur variant_A et une nouvelle variante.
    carts.push({
      id: "cart_guest",
      token: "tok_guest",
      userId: null,
      status: "ACTIVE",
    });
    items.push({
      id: "item_guest_A",
      cartId: "cart_guest",
      variantId: "variant_A",
      quantity: 2,
    });
    items.push({
      id: "item_guest_C",
      cartId: "cart_guest",
      variantId: "variant_C",
      quantity: 3,
    });
    guestTokenCookie = "tok_guest";

    await mergeGuestCartIntoAccount("user_1");

    // Le panier invité a été supprimé.
    expect(carts.find((c) => c.id === "cart_guest")).toBeUndefined();

    // variant_A : quantités additionnées (1 existant + 2 invité = 3), jamais de perte d'article.
    const mergedA = items.find(
      (i) => i.cartId === "cart_user" && i.variantId === "variant_A",
    );
    expect(mergedA?.quantity).toBe(3);

    // variant_B : inchangé (présent uniquement côté compte).
    const mergedB = items.find(
      (i) => i.cartId === "cart_user" && i.variantId === "variant_B",
    );
    expect(mergedB?.quantity).toBe(1);

    // variant_C : nouvelle ligne ajoutée (présente uniquement côté invité).
    const mergedC = items.find(
      (i) => i.cartId === "cart_user" && i.variantId === "variant_C",
    );
    expect(mergedC?.quantity).toBe(3);

    // Le cookie panier est repointé vers le panier du compte (service panier Phase 3 = cookie-based).
    expect(setCartTokenCalls).toEqual(["tok_user"]);
    expect(clearCartCookieCalls).toBe(1);
  });

  it("ne fait rien si le panier invité est déjà celui du compte (reconnexion même navigateur)", async () => {
    carts.push({
      id: "cart_user",
      token: "tok_user",
      userId: "user_1",
      status: "ACTIVE",
    });
    guestTokenCookie = "tok_user";

    await mergeGuestCartIntoAccount("user_1");

    expect(setCartTokenCalls).toHaveLength(0);
  });
});

it("conserve les flocages lors de la connexion et ne mélange pas les pseudos", async () => {
  guestTokenCookie = "tok_guest";
  carts.push(
    { id: "g", token: "tok_guest", userId: null, status: "ACTIVE" },
    { id: "u", token: "tok_user", userId: "user_1", status: "ACTIVE" },
  );
  items.push(
    {
      id: "a",
      cartId: "g",
      variantId: "v",
      quantity: 1,
      flockName: "ALICE",
      flockNumber: "07",
    },
    {
      id: "b",
      cartId: "g",
      variantId: "v",
      quantity: 1,
      flockName: "BOB",
      flockNumber: "99",
    },
    {
      id: "c",
      cartId: "u",
      variantId: "v",
      quantity: 1,
      flockName: "ALICE",
      flockNumber: "07",
    },
  );
  await mergeGuestCartIntoAccount("user_1");
  expect(items.filter((i) => i.cartId === "u")).toHaveLength(2);
  expect(items.find((i) => i.flockName === "ALICE")).toMatchObject({
    quantity: 2,
    flockNumber: "07",
  });
  expect(items.find((i) => i.flockName === "BOB")).toMatchObject({
    quantity: 1,
    flockNumber: "99",
  });
});

it("restaure le panier du compte lorsque le navigateur n'a pas de cookie", async () => {
  carts.push({
    id: "a",
    token: "alice-token",
    userId: "alice",
    status: "ACTIVE",
  });
  await mergeGuestCartIntoAccount("alice");
  expect(setCartTokenCalls).toEqual(["alice-token"]);
});
it("ne vole ni ne fusionne le panier d'un autre compte sur un navigateur partagé", async () => {
  carts.push(
    { id: "a", token: "alice-token", userId: "alice", status: "ACTIVE" },
    { id: "b", token: "bob-token", userId: "bob", status: "ACTIVE" },
  );
  items.push({ id: "secret-item", cartId: "a", variantId: "v", quantity: 2 });
  guestTokenCookie = "alice-token";
  await mergeGuestCartIntoAccount("bob");
  expect(carts.find((c) => c.id === "a")?.userId).toBe("alice");
  expect(items[0].cartId).toBe("a");
  expect(setCartTokenCalls).toEqual(["bob-token"]);
});
it("retire un cookie d'un autre compte si le nouveau compte n'a aucun panier", async () => {
  carts.push({
    id: "a",
    token: "alice-token",
    userId: "alice",
    status: "ACTIVE",
  });
  guestTokenCookie = "alice-token";
  await mergeGuestCartIntoAccount("bob");
  expect(carts[0].userId).toBe("alice");
  expect(clearCartCookieCalls).toBe(1);
});
