"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/lib/toast-context";
import { extractApiErrorMessage } from "@/lib/api-error";

/**
 * Passage direct d'une commande à "Expédiée" depuis la file d'expédition.
 *
 * Volontairement sans modale de confirmation (contrairement à
 * `StatusChangeForm`) : l'écran est conçu pour traiter les commandes à la
 * chaîne, saisir un numéro de suivi et valider. L'action reste réversible
 * depuis le détail de la commande.
 */
export function ShipOrderForm({ orderId }: { orderId: string }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const { showToast } = useToast();

  const [trackingNumber, setTrackingNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inputId = `tracking-${orderId}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (trackingNumber.trim().length === 0) {
      setErrorMessage(t("statusFormTrackingNumberRequired"));
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "SHIPPED", trackingNumber: trackingNumber.trim() }),
      });

      if (!response.ok) {
        setErrorMessage(await extractApiErrorMessage(response, t("statusFormError")));
        return;
      }

      showToast(t("shipQueueShipped"), { kind: "success" });
      router.refresh();
    } catch {
      setErrorMessage(t("statusFormError"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor={inputId} className="font-heading mb-1 block text-xs font-semibold uppercase">
          {t("statusFormTrackingNumber")} *
        </label>
        <input
          id={inputId}
          required
          value={trackingNumber}
          onChange={(event) => setTrackingNumber(event.target.value)}
          placeholder={t("shipQueueTrackingPlaceholder")}
          className="border-border focus-visible:ring-primary h-10 w-64 border px-3 font-mono text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
      </div>
      <Button type="submit" variant="primary" disabled={isSubmitting}>
        {isSubmitting ? t("statusFormSubmitting") : t("shipQueueMarkShipped")}
      </Button>
      {errorMessage && (
        <p role="alert" className="w-full text-sm font-semibold">
          {errorMessage}
        </p>
      )}
    </form>
  );
}
