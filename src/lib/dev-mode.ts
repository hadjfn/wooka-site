/** Developer features are restricted to a local database and local application URLs. */
export function isLoopbackUrl(value: string | undefined) {
  if (!value) return false;
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(value).hostname,
    );
  } catch {
    return false;
  }
}
export function isLocalDevMode() {
  return (
    process.env.WOOKA_DEV_MODE === "true" &&
    !process.env.VERCEL &&
    isLoopbackUrl(process.env.DATABASE_URL) &&
    isLoopbackUrl(process.env.NEXT_PUBLIC_SITE_URL) &&
    isLoopbackUrl(process.env.NEXTAUTH_URL)
  );
}
export function isStripeTestKey(key = process.env.STRIPE_SECRET_KEY ?? "") {
  return (
    /^sk_test_[A-Za-z0-9]{16,}$/.test(key) &&
    !/not_configured|placeholder|example|replace/i.test(key)
  );
}
export function missingTestConfig() {
  const missing: string[] = [];
  if (!isStripeTestKey()) missing.push("STRIPE_SECRET_KEY");
  if (!process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_"))
    missing.push("STRIPE_WEBHOOK_SECRET");
  return missing;
}
