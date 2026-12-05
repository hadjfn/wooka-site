const { loadEnvConfig } = require("@next/env");
loadEnvConfig(process.cwd());
const { PrismaClient } = require("@prisma/client"),
  { randomUUID } = require("node:crypto"),
  assert = require("node:assert/strict"),
  fs = require("node:fs/promises"),
  path = require("node:path");
const base = process.env.NEXT_PUBLIC_SITE_URL;
const local = (v) => {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(v).hostname);
  } catch {
    return false;
  }
};
if (
  process.env.WOOKA_DEV_MODE !== "true" ||
  process.env.VERCEL ||
  !local(base) ||
  !local(process.env.DATABASE_URL)
)
  throw Error("Tests autorisés uniquement en développement local");
const db = new PrismaClient(),
  run = randomUUID(),
  email = `qa-${run}@example.invalid`,
  password = "WookaDev2026!",
  newPassword = "WookaNew2026!";
const createdOrderIds = [];
let fixtureProductId;
let createdCartId;
let checks = 0;
const check = (condition, message) => {
  assert.ok(condition, message);
  checks++;
  console.log(`OK — ${message}`);
};
function client() {
  const cookies = new Map();
  return {
    cookies,
    async request(route, { method = "GET", body, form } = {}) {
      const response = await fetch(base + route, {
        method,
        redirect: "manual",
        headers: {
          Origin: base,
          Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; "),
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(form
            ? {
                "Content-Type": "application/x-www-form-urlencoded",
                "X-Auth-Return-Redirect": "1",
              }
            : {}),
        },
        body: body
          ? JSON.stringify(body)
          : form
            ? new URLSearchParams(form)
            : undefined,
      });
      for (const line of response.headers.getSetCookie()) {
        const pair = line.split(";")[0],
          i = pair.indexOf("=");
        if (i > 0) cookies.set(pair.slice(0, i), pair.slice(i + 1));
      }
      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { text };
      }
      return { status: response.status, data };
    },
  };
}
async function login(c, mail, pass) {
  const csrf = await c.request("/api/auth/csrf");
  await c.request("/api/auth/callback/credentials", {
    method: "POST",
    form: {
      csrfToken: csrf.data.csrfToken,
      email: mail,
      password: pass,
      callbackUrl: base + "/compte",
    },
  });
  return c.request("/api/auth/session");
}
async function emails() {
  let names = [];
  try {
    names = await fs.readdir(".local/mail");
  } catch {}
  const list = await Promise.all(
    names
      .filter((n) => n.endsWith(".json"))
      .map(async (n) => ({
        file: n,
        ...JSON.parse(await fs.readFile(path.join(".local/mail", n), "utf8")),
      })),
  );
  return list.filter((m) => m.to === email);
}
(async () => {
  const guest = client(),
    admin = client();
  const serverMode = await guest.request("/api/legal/status");
  check(
    serverMode.status === 200 && serverMode.data.mode === "test",
    "serveur lui-même confirmé en mode local avant mutations",
  );
  check(
    (await guest.request("/api/admin/orders")).status === 401,
    "administration refusée aux visiteurs",
  );
  const catalog = await guest.request("/api/products/maillot-collector-2027");
  check(catalog.status === 200, "catalogue et fiche produit accessibles");
  const variant = catalog.data.variants.find((v) => v.stock >= 2);
  assert(variant);
  let cart = await guest.request("/api/cart/items", {
    method: "POST",
    body: {
      variantId: variant.id,
      quantity: 1,
      flockName: "ALICE",
      flockNumber: "07",
    },
  });
  createdCartId = cart.data.id;
  check(
    cart.status === 201 && cart.data.items[0].flockNumber === "07",
    "flocage enregistré en base par API",
  );
  cart = await guest.request("/api/cart/items", {
    method: "POST",
    body: {
      variantId: variant.id,
      quantity: 1,
      flockName: "BOB",
      flockNumber: "99",
    },
  });
  check(cart.data.items.length === 2, "deux flocages restent distincts");
  check(
    (
      await guest.request("/api/cart/items", {
        method: "POST",
        body: { variantId: variant.id, quantity: 1, flockName: "<bad>" },
      })
    ).status === 400,
    "flocage invalide refusé",
  );
  check(
    (
      await guest.request(`/api/cart/items/${cart.data.items[0].id}`, {
        method: "PATCH",
        body: { quantity: variant.stock + 1 },
      })
    ).status === 409,
    "stock cumulé contrôlé",
  );
  check(
    (
      await guest.request("/api/auth/register", {
        method: "POST",
        body: { email, password, name: "QA Développement" },
      })
    ).status === 201,
    "inscription client",
  );
  let session = await login(guest, email, password);
  check(session.data.user?.email === email, "connexion et session client");
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  const ownedCart = await db.cart.findUniqueOrThrow({
    where: { id: cart.data.id },
  });
  check(
    ownedCart.userId === user.id,
    "panier invité rattaché au compte sans perte",
  );
  check(
    (await guest.request("/api/admin/orders")).status === 403,
    "administration refusée au compte client",
  );
  check(
    (await login(admin, "admin@wooka.local", "admin123")).data.user?.role ===
      "ADMIN",
    "connexion administrateur local",
  );
  const p = await db.product.create({
    data: {
      slug: `qa-dev-${run}`,
      nameFr: "Produit de test local",
      nameEn: "Local test product",
      variants: {
        create: {
          size: "M",
          color: "Test",
          sku: `QA-${run}`,
          priceCents: 1000,
          stock: 3,
        },
      },
    },
    include: { variants: true },
  });
  fixtureProductId = p.id;
  const v = p.variants[0];
  const order = await db.order.create({
    data: {
      orderNumber: `QA-DEV-${run}`,
      stripeCheckoutSessionId: `cs_local_${run}`,
      userId: user.id,
      status: "PAID",
      fulfilledAt: new Date(),
      totalCents: 1000,
      items: {
        create: {
          variantId: v.id,
          quantity: 1,
          stockReservedQuantity: 1,
          unitPriceCents: 1000,
          flockName: "ALICE",
          flockNumber: "07",
        },
      },
    },
  });
  createdOrderIds.push(order.id);
  check(
    (await guest.request(`/api/orders/${order.id}`)).data.items?.[0]
      .flockNumber === "07",
    "commande client et flocage visibles",
  );
  check(
    (await client().request(`/api/orders/${order.id}`)).status === 401,
    "commande privée inaccessible sans session",
  );
  check(
    (
      await admin.request(`/api/admin/orders/${order.id}/status`, {
        method: "PATCH",
        body: { status: "DELIVERED" },
      })
    ).status === 400,
    "livraison directe d’une commande non expédiée refusée",
  );
  check(
    (
      await admin.request(`/api/admin/orders/${order.id}/status`, {
        method: "PATCH",
        body: { status: "REFUNDED" },
      })
    ).status === 400,
    "faux remboursement manuel refusé",
  );
  let shipped = await admin.request(`/api/admin/orders/${order.id}/status`, {
    method: "PATCH",
    body: { status: "SHIPPED", trackingNumber: `TEST-${run}` },
  });
  check(
    shipped.status === 200 && shipped.data.status === "SHIPPED",
    "expédition avec suivi",
  );
  await admin.request(`/api/admin/orders/${order.id}/status`, {
    method: "PATCH",
    body: { status: "SHIPPED", trackingNumber: `TEST-${run}` },
  });
  check(
    (await db.orderStatusHistory.count({ where: { orderId: order.id } })) === 1,
    "répétition d’expédition idempotente",
  );
  let localEmails = await emails();
  check(
    localEmails.filter((m) => m.subject.includes("en route")).length === 1 &&
      localEmails[0].text.includes("ALICE"),
    "e-mail d’expédition unique capturé avec flocage",
  );
  check(
    (
      await admin.request(`/api/admin/orders/${order.id}/status`, {
        method: "PATCH",
        body: { status: "DELIVERED" },
      })
    ).status === 200,
    "suivi jusqu’à la livraison",
  );
  check(
    (
      await admin.request(`/api/admin/orders/${order.id}/status`, {
        method: "PATCH",
        body: { status: "SHIPPED", trackingNumber: "TEST" },
      })
    ).status === 400,
    "statut livré protégé contre un retour arrière",
  );
  check(
    (
      await admin.request(`/api/admin/variants/${v.id}/stock`, {
        method: "PATCH",
        body: { stock: 5, expectedStock: 3, reason: "QA local" },
      })
    ).status === 200,
    "ajustement du stock par admin",
  );
  check(
    (
      await admin.request(`/api/admin/variants/${v.id}/stock`, {
        method: "PATCH",
        body: { stock: 6, expectedStock: 3 },
      })
    ).status === 409,
    "mise à jour stock obsolète refusée",
  );
  check(
    (
      await guest.request("/api/contact", {
        method: "POST",
        body: {
          name: "QA local",
          email,
          subject: "QA",
          message: "Test formulaire local",
        },
      })
    ).status === 201,
    "contact conservé en base",
  );
  check(
    (
      await guest.request("/api/auth/password-reset", {
        method: "POST",
        body: { email, locale: "fr" },
      })
    ).status === 200,
    "demande de réinitialisation acceptée",
  );
  localEmails = await emails();
  const reset = localEmails.find((m) => m.subject.includes("Réinitialisation"));
  assert(reset, "e-mail reset local présent");
  const token = reset.text.match(/token=([a-f0-9]{64})/)[1];
  check(
    (
      await guest.request("/api/auth/password-reset", {
        method: "PATCH",
        body: { token, password: newPassword },
      })
    ).status === 200,
    "réinitialisation par lien temporaire",
  );
  check(
    (await guest.request("/api/orders")).status === 401,
    "anciennes sessions révoquées après changement mot de passe",
  );
  check(
    (
      await guest.request("/api/auth/password-reset", {
        method: "PATCH",
        body: { token, password: newPassword },
      })
    ).status === 400,
    "lien de réinitialisation utilisable une seule fois",
  );
  check(
    (await login(guest, email, newPassword)).data.user?.email === email,
    "reconnexion avec le nouveau mot de passe",
  );
  const csrf = await guest.request("/api/auth/csrf");
  await guest.request("/api/auth/signout", {
    method: "POST",
    form: { csrfToken: csrf.data.csrfToken, callbackUrl: base },
  });
  check(
    (await guest.request("/api/cart")).data.items.length === 0,
    "déconnexion isolant le panier du compte",
  );
  console.log(
    `SUCCÈS : ${checks} contrôles HTTP/DB locaux. Stripe externe non testé par ce script.`,
  );
})()
  .catch((e) => {
    console.error("ÉCHEC QA:", e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      const user = await db.user.findUnique({ where: { email } });
      if (user) {
        await db.verificationToken.deleteMany({
          where: { identifier: `password-reset:${user.id}` },
        });
        await db.order.deleteMany({ where: { id: { in: createdOrderIds } } });
        await db.cart.deleteMany({ where: { userId: user.id } });
        await db.user.delete({ where: { id: user.id } });
      }
      if (createdCartId)
        await db.cart.deleteMany({ where: { id: createdCartId } });
      if (fixtureProductId)
        await db.product.delete({ where: { id: fixtureProductId } });
      await db.customerRequest.deleteMany({ where: { email } });
      for (const m of await emails())
        await fs.unlink(path.join(".local/mail", m.file));
    } finally {
      await db.$disconnect();
    }
  });
