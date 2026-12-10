import { isLocalDevMode, missingTestConfig } from "@/lib/dev-mode";
import { shippingConfig } from "./shipping";
import { productionPaymentReady } from "@/lib/production-config";
/** Public seller details only. Never place payment/API secrets in this configuration. */
// 2026-12-10: personalized (flocked) jerseys are excluded from withdrawal.
export const LEGAL_VERSION = "2026-12-10";

/** Values that are useful during drafting must never be able to unlock checkout. */
function isCompletedDetail(value: string): boolean {
  const normalized = value
    .trim()
    .toLocaleLowerCase("fr-FR")
    .replaceAll(/[’']/g, "'");
  return (
    normalized.length >= 2 &&
    ![
      "-",
      "...",
      "a renseigner",
      "à renseigner",
      "a compléter",
      "à compléter",
      "a definir",
      "à définir",
      "n/a",
      "na",
      "none",
      "unknown",
      "todo",
      "test",
    ].includes(normalized)
  );
}

function isPublicUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      ["https:", "http:"].includes(url.protocol) &&
      Boolean(url.hostname) &&
      !["localhost", "127.0.0.1", "::1"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

function isEmail(value: string): boolean {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}

function isPhone(value: string): boolean {
  return value.replaceAll(/\D/g, "").length >= 8;
}

/**
 * Public identity of the seller, as declared by the association (RNA).
 * Environment variables still override each value. Only public details
 * belong here: never a private home address.
 */
const SELLER = {
  name: "WOOKA ESPORT",
  form: "Association loi 1901",
  registration: "RNA W923011171",
  address: "11 bis rue des Galons, 92190 Meudon, France",
  director: "Lucas Souveton, président",
  tax: "Association non assujettie à la TVA : TVA non applicable",
  // Owner's decisions (2026-12-06): carrier, return address, who pays returns.
  delivery:
    "Expédition depuis la France par Colissimo (La Poste), avec un numéro de suivi communiqué par e-mail.",
  returns:
    "WOOKA ESPORT, 900 route de Vendenesse-sur-Arroux, 71130 Uxeau, France",
  returnCosts:
    "pris en charge par Wooka Esport en cas de défaut de fabrication ou d’erreur de notre part (article, taille ou flocage différent de la commande) ; à la charge du client pour un retour par choix (taille ou goût) d’un article non floqué",
};

export function legalConfig() {
  const e = process.env;
  return {
    name: e.LEGAL_SELLER_NAME?.trim() || SELLER.name,
    form: e.LEGAL_SELLER_FORM?.trim() || SELLER.form,
    registration: e.LEGAL_REGISTRATION?.trim() || SELLER.registration,
    capital: e.LEGAL_CAPITAL?.trim() || "",
    address: e.LEGAL_ADDRESS?.trim() || SELLER.address,
    director: e.LEGAL_PUBLICATION_DIRECTOR?.trim() || SELLER.director,
    tax: e.LEGAL_TAX_NOTICE?.trim() || SELLER.tax,
    email: e.LEGAL_CONTACT_EMAIL?.trim() || "wookaesport@gmail.com",
    phone: e.LEGAL_CONTACT_PHONE?.trim() || "+33 7 82 89 83 20",
    returns: e.LEGAL_RETURN_ADDRESS?.trim() || SELLER.returns,
    returnCosts: e.LEGAL_RETURN_COSTS?.trim() || SELLER.returnCosts,
    delivery: e.LEGAL_DELIVERY_POLICY?.trim() || SELLER.delivery,
    mediator: e.LEGAL_MEDIATOR_NAME?.trim() || "",
    mediatorAddress: e.LEGAL_MEDIATOR_ADDRESS?.trim() || "",
    mediatorUrl: e.LEGAL_MEDIATOR_URL?.trim() || "",
    rep: e.LEGAL_REP_NOTICE?.trim() || "",
  };
}
/**
 * Owner's decision (2026-12-05): the shop opens without a consumer mediator.
 * Once any mediator detail is entered, all three must be complete and valid.
 */
export function hasMediator(c = legalConfig()): boolean {
  return Boolean(c.mediator || c.mediatorAddress || c.mediatorUrl);
}

export function missingLegalDetails() {
  const c = legalConfig();
  const mediatorRequired = hasMediator(c);
  const required: Record<string, boolean> = {
    name: isCompletedDetail(c.name),
    form: isCompletedDetail(c.form),
    registration: isCompletedDetail(c.registration),
    address: isCompletedDetail(c.address),
    director: isCompletedDetail(c.director),
    tax: isCompletedDetail(c.tax),
    email: isEmail(c.email),
    phone: isPhone(c.phone),
    returns: isCompletedDetail(c.returns),
    returnCosts: isCompletedDetail(c.returnCosts),
    delivery: isCompletedDetail(c.delivery),
    mediator: !mediatorRequired || isCompletedDetail(c.mediator),
    mediatorAddress: !mediatorRequired || isCompletedDetail(c.mediatorAddress),
    mediatorUrl: !mediatorRequired || isPublicUrl(c.mediatorUrl),
  };
  const labels = {
    name: "Identité du vendeur",
    form: "Forme juridique",
    registration: "Immatriculation",
    address: "Adresse complète",
    director: "Responsable de publication",
    tax: "Régime / numéro de TVA",
    email: "E-mail de contact valide",
    phone: "Téléphone de contact valide",
    returns: "Adresse de retour",
    returnCosts: "Prise en charge des frais de retour",
    delivery: "Pays, frais et délais de livraison",
    mediator: "Médiateur",
    mediatorAddress: "Adresse du médiateur",
    mediatorUrl: "Site du médiateur",
  } as const;
  return Object.entries(labels)
    .filter(([key]) => !required[key])
    .map(([, label]) => label);
}
/** Explicit launch review is required in addition to completing the seller details. */
export function salesReady() {
  if (process.env.WOOKA_DEV_MODE === "true")
    return (
      isLocalDevMode() &&
      missingTestConfig().length === 0 &&
      Boolean(shippingConfig()?.zones.length)
    );
  return (
    (process.env.VERCEL_ENV !== "production" || productionPaymentReady()) &&
    Boolean(shippingConfig()?.zones.length) &&
    missingLegalDetails().length === 0 &&
    process.env.LEGAL_LAUNCH_APPROVED === "true" &&
    Boolean(
      process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_WEBHOOK_SECRET &&
      process.env.RESEND_API_KEY &&
      process.env.MAIL_FROM,
    )
  );
}
export function detail(value: string) {
  return value || "À renseigner avant l’ouverture des ventes.";
}
