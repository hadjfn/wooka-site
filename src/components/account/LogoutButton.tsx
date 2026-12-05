"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { useTranslations } from "next-intl";

/** Bouton de déconnexion partagé compte client / back-office admin. */
export function LogoutButton({ className }: { className?: string }) {
  const t = useTranslations("Account");
  const [isPending, setIsPending] = useState(false);

  async function handleLogout() {
    setIsPending(true);
    await signOut({ redirect: true, callbackUrl: "/" });
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isPending}
      className={
        className ??
        "font-heading text-left text-sm font-semibold uppercase underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-50"
      }
    >
      {isPending ? t("logoutInProgress") : t("navLogout")}
    </button>
  );
}
