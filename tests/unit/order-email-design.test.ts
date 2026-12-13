import { beforeEach, expect, it, vi } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { termsText } from "@/lib/legal/content";
import type { AdminOrderDetailDTO } from "@/server/dto/order";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
const { buildConfirmationEmail } =
  await import("@/server/services/contract-confirmation");
const { buildShippedEmail } = await import("@/server/services/order-emails");

const jersey = (flockName: string, flockNumber: string, size: string) => ({
  quantity: 1,
  unitPriceCents: 4499,
  flockName,
  flockNumber,
  variant: {
    size,
    color: "Rouge",
    product: { nameFr: "Maillot Collector Wooka Esport 2027" },
  },
});
const order = {
  orderNumber: "WK-2026-000123",
  createdAt: new Date("2026-12-13T17:17:18Z"),
  totalCents: 14256,
  currency: "eur",
  address: {
    firstName: "Camille",
    lastName: "Exemple <b>",
    line1: "1 rue du Test",
    line2: null,
    postalCode: "75000",
    city: "Paris",
    country: "FR",
  },
  items: [
    jersey("DRAXO", "07", "L"),
    jersey("PSEUDO-TRES-LONG", "", "M"),
    jersey("", "", "S"),
  ],
};
const agreement = {
  acceptedAt: new Date("2026-12-13T17:16:08Z"),
  version: "2026-12-10",
  cartSummary:
    "3 maillots\nFrance (FR) : 7.59 EUR ; délai de 3 à 5 jours ouvrés à compter de la confirmation.",
  termsText: termsText(),
};

/** `EMAIL_PREVIEW=folder npx vitest run …` writes the messages to look at them. */
function preview(name: string, html: string) {
  if (!process.env.EMAIL_PREVIEW) return;
  mkdirSync(process.env.EMAIL_PREVIEW, { recursive: true });
  writeFileSync(`${process.env.EMAIL_PREVIEW}/${name}.html`, html);
}

beforeEach(() =>
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.wookaesport.fr"),
);

it("shows each jersey, the amounts and the delivery delay", () => {
  const { html, subject } = buildConfirmationEmail(order, agreement, "cs_1");
  preview("confirmation", html);
  expect(subject).toContain("WK-2026-000123");
  for (const expected of ["DRAXO", "07", "Sans flocage", "142,56", "7,59"])
    expect(html).toContain(expected);
  expect(html).toContain("3 à 5 jours ouvrés");
  expect(html).not.toContain("undefined");
});

it("keeps the whole accepted contract in both versions", () => {
  const { html, text } = buildConfirmationEmail(order, agreement, "cs_1");
  expect(text).toContain(agreement.termsText);
  expect(html).toContain("L221-28");
  // Gmail hides the end of longer messages behind a link.
  expect(Buffer.byteLength(html)).toBeLessThan(100_000);
});

it("escapes the customer's details", () => {
  const { html } = buildConfirmationEmail(order, agreement, "cs_1");
  expect(html).toContain("Exemple &lt;b&gt;");
  expect(html).not.toContain("Exemple <b>");
});

it("links the shipped e-mail to the Colissimo tracking page", () => {
  const { html, text } = buildShippedEmail({
    id: "o_1",
    orderNumber: "WK-2026-000123",
    totalCents: 14256,
    currency: "eur",
    trackingNumber: "6A12345678901",
    stripeCheckoutSessionId: "cs_1",
    items: order.items.map((item) => ({
      ...item,
      productName: item.variant.product.nameFr,
      size: item.variant.size,
      color: item.variant.color,
    })),
  } as unknown as AdminOrderDetailDTO);
  preview("expedition", html);
  expect(html).toContain("suivre-vos-envois?code=6A12345678901");
  expect(text).toContain("6A12345678901");
});
