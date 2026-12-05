"use client";
import { PrivacyNotice } from "@/components/legal/PrivacyNotice";

import { useState } from "react";
import type { FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { extractApiErrorMessage } from "@/lib/api-error";

/**
 * Formulaire d'inscription. Pattern imposé par le backend (Phase 4) :
 * `POST /api/auth/register` puis, en cas de succès, enchaîne
 * `signIn("credentials", { redirect: false })` côté client pour connecter
 * immédiatement l'utilisateur (le backend ne connecte jamais automatiquement).
 */
export function RegisterForm() {
  const t = useTranslations("Account");
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [emailConflict, setEmailConflict] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setEmailConflict(false);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      if (response.status === 409) {
        setEmailConflict(true);
        setErrorMessage(
          await extractApiErrorMessage(response, t("registerErrorConflict")),
        );
        setStatus("error");
        return;
      }

      if (!response.ok) {
        setErrorMessage(
          await extractApiErrorMessage(response, t("registerErrorGeneric")),
        );
        setStatus("error");
        return;
      }

      const signInResult = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (!signInResult || signInResult.error) {
        setErrorMessage(t("registerErrorPostLoginFailed"));
        setStatus("error");
        return;
      }

      router.push("/compte");
      router.refresh();
    } catch {
      setErrorMessage(t("registerErrorGeneric"));
      setStatus("error");
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <p className="text-foreground/70 text-sm">{t("requiredLegend")}</p>

      {status === "error" && errorMessage && (
        <p
          role="alert"
          className="bg-surface-alt border border-black p-4 text-sm"
        >
          {errorMessage}
          {emailConflict && (
            <>
              {" "}
              <Link
                href="/compte/connexion"
                className="font-heading underline-offset-2 hover:underline"
              >
                {t("registerLoginInstead")}
              </Link>
            </>
          )}
        </p>
      )}

      <div>
        <label
          htmlFor="register-name"
          className="font-heading mb-2 block text-sm font-semibold uppercase"
        >
          {t("registerName")} *
        </label>
        <input
          id="register-name"
          required
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="border-border focus-visible:ring-primary h-11 w-full border px-3 text-base focus-visible:ring-2 focus-visible:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="register-email"
          className="font-heading mb-2 block text-sm font-semibold uppercase"
        >
          {t("registerEmail")} *
        </label>
        <input
          id="register-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="border-border focus-visible:ring-primary h-11 w-full border px-3 text-base focus-visible:ring-2 focus-visible:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="register-password"
          className="font-heading mb-2 block text-sm font-semibold uppercase"
        >
          {t("registerPassword")} *
        </label>
        <input
          id="register-password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          aria-describedby="register-password-hint"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="border-border focus-visible:ring-primary h-11 w-full border px-3 text-base focus-visible:ring-2 focus-visible:outline-none"
        />
        <p
          id="register-password-hint"
          className="text-foreground/70 mt-1 text-sm"
        >
          {t("registerPasswordHint")}
        </p>
      </div>

      <PrivacyNotice account />
      <Button type="submit" disabled={status === "submitting"} fullWidth>
        {status === "submitting"
          ? t("registerSubmitting")
          : t("registerSubmit")}
      </Button>
    </form>
  );
}
