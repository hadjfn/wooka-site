"use client";

import { safeAccountRedirect } from "@/lib/safe-redirect";
import { useState } from "react";
import type { FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";

/**
 * Formulaire de connexion — utilise `signIn("credentials", { redirect: false })`
 * (next-auth/react) conformément au contrat backend (Phase 4). Le message
 * d'erreur ne révèle JAMAIS si c'est l'e-mail ou le mot de passe qui est
 * incorrect (cf. docs/ux/06-compte-client.md).
 */
export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const t = useTranslations("Account");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<"idle" | "submitting" | "error">("idle");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (!result || result.error) {
        setStatus("error");
        return;
      }
      router.push(safeAccountRedirect(callbackUrl));
      router.refresh();
    } catch {
      setStatus("error");
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <p className="text-foreground/70 text-sm">{t("requiredLegend")}</p>

      {status === "error" && (
        <p
          role="alert"
          className="bg-surface-alt border border-black p-4 text-sm"
        >
          {t("loginError")}
        </p>
      )}

      <div>
        <label
          htmlFor="login-email"
          className="font-heading mb-2 block text-sm font-semibold uppercase"
        >
          {t("loginEmail")} *
        </label>
        <input
          id="login-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="border-border focus-visible:ring-primary h-11 w-full border px-3 text-base focus-visible:ring-2 focus-visible:outline-none"
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <label
            htmlFor="login-password"
            className="font-heading block text-sm font-semibold uppercase"
          >
            {t("loginPassword")} *
          </label>
          <button
            type="button"
            aria-pressed={showPassword}
            aria-label={
              showPassword ? t("loginHidePassword") : t("loginShowPassword")
            }
            onClick={() => setShowPassword((prev) => !prev)}
            className="font-heading focus-visible:ring-primary text-xs font-semibold uppercase underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            {showPassword ? t("loginHidePassword") : t("loginShowPassword")}
          </button>
        </div>
        <input
          id="login-password"
          type={showPassword ? "text" : "password"}
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="border-border focus-visible:ring-primary h-11 w-full border px-3 text-base focus-visible:ring-2 focus-visible:outline-none"
        />
      </div>

      <Link
        href="/compte/mot-de-passe-oublie"
        className="text-sm underline underline-offset-4"
      >
        {t("forgotPasswordLink")}
      </Link>

      <Button type="submit" disabled={status === "submitting"} fullWidth>
        {status === "submitting" ? t("loginSubmitting") : t("loginSubmit")}
      </Button>
    </form>
  );
}
