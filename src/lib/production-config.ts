const KNOWN_PREFIXES: [RegExp, string][] = [
  [/^sk_live_/, "clé secrète live (sk_live_)"],
  [/^sk_test_/, "clé de TEST (sk_test_) : passer Stripe en mode live"],
  [/^rk_live_/, "clé restreinte live (rk_live_)"],
  [/^rk_test_/, "clé restreinte de TEST (rk_test_)"],
  [/^pk_(live|test)_/, "clé publique (pk_) : prendre la clé secrète"],
  [/^whsec_/, "secret de webhook (whsec_)"],
  [/^re_/, "clé Resend (re_)"],
  [/^we_/, "identifiant de webhook (we_) : prendre le secret de signature"],
];

/**
 * Explains which payment setting fails, without ever printing a secret: only
 * its known public prefix, its length and whether it carries stray spaces.
 */
export function paymentConfigProblems(env = process.env): string[] {
  const problems: string[] = [];
  const keys: [string, RegExp, string][] = [
    ["STRIPE_SECRET_KEY", /^[sr]k_live_[A-Za-z0-9]{16,}$/, "sk_live_ ou rk_live_"],
    ["STRIPE_WEBHOOK_SECRET", /^whsec_[A-Za-z0-9]{16,}$/, "whsec_"],
    ["RESEND_API_KEY", /^re_[A-Za-z0-9_\-]{16,}$/, "re_"],
  ];
  for (const [name, pattern, expected] of keys) {
    const value = env[name]?.trim() ?? "";
    if (pattern.test(value)) continue;
    if (!value) {
      problems.push(`${name} : absente`);
      continue;
    }
    const found =
      KNOWN_PREFIXES.find(([prefix]) => prefix.test(value))?.[1] ??
      "début inconnu";
    const hints = [`attendu ${expected}…, reçu : ${found}`];
    if (/^["']|["']$/.test(value)) hints.push("guillemets en trop");
    else if (/[^A-Za-z0-9_\-]/.test(value))
      hints.push("caractère inattendu (espace ou retour à la ligne au milieu ?)");
    hints.push(`${value.length} caractères`);
    problems.push(`${name} : ${hints.join(" ; ")}`);
  }
  const placeholders = {
    STRIPE_SECRET_KEY: "sk_live_0000000000000000",
    STRIPE_WEBHOOK_SECRET: "whsec_0000000000000000",
    RESEND_API_KEY: "re_0000000000000000",
  };
  if (!productionPaymentReady({ ...env, ...placeholders }))
    problems.push(
      `MAIL_FROM : adresse d’envoi refusée (${env.MAIL_FROM ?? "absente"})`,
    );
  return problems;
}

/** Configuration checks only: never exposes secret values or calls providers. */
export function productionPaymentReady(env = process.env): boolean {
  const from = env.MAIL_FROM?.trim() ?? "";
  // Stray spaces from copy-paste are trimmed where each key is used.
  return (
    // Secret (sk_) or restricted (rk_) live key: Checkout, products and prices only.
    /^[sr]k_live_[A-Za-z0-9]{16,}$/.test(env.STRIPE_SECRET_KEY?.trim() ?? "") &&
    /^whsec_[A-Za-z0-9]{16,}$/.test(env.STRIPE_WEBHOOK_SECRET?.trim() ?? "") &&
    /^re_[A-Za-z0-9_\-]{16,}$/.test(env.RESEND_API_KEY?.trim() ?? "") &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(
      from.match(/<([^<>]+)>$/)?.[1] ?? from,
    ) &&
    !/@(?:resend\.dev|example\.(?:com|org|net)|[^>\s]*\.local)>?$/i.test(from)
  );
}
