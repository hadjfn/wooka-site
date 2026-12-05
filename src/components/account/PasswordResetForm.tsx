"use client";
import { useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
export function PasswordResetForm({ token }: { token?: string }) {
  const en = useLocale() === "en";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (
      token &&
      (password !== confirm ||
        !/[a-z]/.test(password) ||
        !/[A-Z]/.test(password) ||
        !/[0-9]/.test(password))
    ) {
      setError(
        en
          ? "Check that the passwords match and meet the requirements."
          : "Vérifiez que les mots de passe correspondent et respectent les critères.",
      );
      return;
    }
    if (token && new TextEncoder().encode(password).length > 72) {
      setError(
        en
          ? "This password is too long. Please shorten it."
          : "Ce mot de passe est trop long. Raccourcissez-le.",
      );
      return;
    }
    setStatus("loading");
    try {
      const response = await fetch("/api/auth/password-reset", {
        method: token ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          token ? { token, password } : { email, locale: en ? "en" : "fr" },
        ),
      });
      if (!response.ok) throw new Error();
      setStatus("success");
    } catch {
      setStatus("idle");
      setError(
        token
          ? en
            ? "Unable to continue. The link may have expired; request a new one."
            : "Impossible de continuer. Le lien a peut-être expiré ; demandez-en un nouveau."
          : en
            ? "Unable to send your request. Check your connection and try again."
            : "Impossible d’envoyer la demande. Vérifiez votre connexion et réessayez.",
      );
    }
  }
  if (status === "success")
    return (
      <div role="status" className="space-y-4">
        <p>
          {token
            ? en
              ? "Password updated. Sign in with your new password."
              : "Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe."
            : en
              ? "If an account uses this email, a reset link will be sent to it."
              : "Si un compte utilise cette adresse, vous recevrez un lien de réinitialisation."}
        </p>
        <Link href="/compte/connexion" className="underline">
          {en ? "Back to sign in" : "Retour à la connexion"}
        </Link>
      </div>
    );
  return (
    <form onSubmit={submit} className="space-y-5">
      {token ? (
        <>
          <p className="text-sm">
            {en
              ? "At least 8 characters with uppercase, lowercase and a number."
              : "Au moins 8 caractères, avec une majuscule, une minuscule et un chiffre."}
          </p>
          <label className="block">
            {en ? "New password" : "Nouveau mot de passe"}
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="border-border mt-2 block w-full border p-3"
            />
          </label>
          <label className="block">
            {en ? "Confirm password" : "Confirmer le mot de passe"}
            <input
              required
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="border-border mt-2 block w-full border p-3"
            />
          </label>
        </>
      ) : (
        <label className="block">
          E-mail
          <input
            required
            type="email"
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="border-border mt-2 block w-full border p-3"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-primary">
          {error}
        </p>
      )}
      <Button type="submit" disabled={status === "loading"} fullWidth>
        {status === "loading"
          ? en
            ? "Please wait…"
            : "Patientez…"
          : token
            ? en
              ? "Save password"
              : "Enregistrer le mot de passe"
            : en
              ? "Send reset link"
              : "Recevoir le lien"}
      </Button>
      {token && (
        <Link
          href="/compte/mot-de-passe-oublie"
          className="block text-sm underline"
        >
          {en ? "Request a new link" : "Demander un nouveau lien"}
        </Link>
      )}
    </form>
  );
}
