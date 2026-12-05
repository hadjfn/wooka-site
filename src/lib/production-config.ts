/** Configuration checks only: never exposes secret values or calls providers. */
export function productionPaymentReady(env = process.env): boolean {
  const from = env.MAIL_FROM?.trim() ?? "";
  return (
    /^sk_live_[A-Za-z0-9]{16,}$/.test(env.STRIPE_SECRET_KEY ?? "") &&
    /^whsec_[A-Za-z0-9]{16,}$/.test(env.STRIPE_WEBHOOK_SECRET ?? "") &&
    /^re_[A-Za-z0-9_\-]{16,}$/.test(env.RESEND_API_KEY ?? "") &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(
      from.match(/<([^<>]+)>$/)?.[1] ?? from,
    ) &&
    !/@(?:resend\.dev|example\.(?:com|org|net)|[^>\s]*\.local)>?$/i.test(from)
  );
}
