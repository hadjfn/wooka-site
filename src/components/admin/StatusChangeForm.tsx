"use client";

import { ADMIN_ORDER_TRANSITIONS } from "@/lib/order-status";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { OrderStatus } from "@prisma/client";
import type { AdminOrderDetailDTO } from "@/server/dto/order";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/lib/toast-context";
import { extractApiErrorMessage } from "@/lib/api-error";
import { ConfirmModal } from "@/components/admin/ConfirmModal";

const STATUS_LABEL_KEY: Record<OrderStatus, string> = {
  PENDING: "statusPending",
  PAID: "statusPaid",
  FAILED: "statusFailed",
  CANCELLED: "statusCancelled",
  SHIPPED: "statusShipped",
  DELIVERED: "statusDelivered",
  REFUNDED: "statusRefunded",
};

/**
 * Changement de statut de commande — passage à "Expédiée" nécessite
 * obligatoirement un numéro de suivi (champ requis conditionnel, cf.
 * docs/ux/07-back-office-admin.md). Confirmation explicite avant tout envoi
 * (action déclenchant potentiellement une notification externe au client).
 */
export function StatusChangeForm({ order }: { order: AdminOrderDetailDTO }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const { showToast } = useToast();

  const availableStatuses =
    order.status === "SHIPPED"
      ? ["SHIPPED" as const, ...ADMIN_ORDER_TRANSITIONS[order.status]]
      : ADMIN_ORDER_TRANSITIONS[order.status];
  const [status, setStatus] = useState<OrderStatus>(
    availableStatuses[0] ?? order.status,
  );
  const [trackingNumber, setTrackingNumber] = useState(
    order.trackingNumber ?? "",
  );
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (status === "SHIPPED" && trackingNumber.trim().length === 0) {
      setErrorMessage(t("statusFormTrackingNumberRequired"));
      return;
    }

    setIsConfirmOpen(true);
  }

  async function handleConfirm() {
    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/admin/orders/${order.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          trackingNumber:
            status === "SHIPPED" ? trackingNumber.trim() : undefined,
        }),
      });

      if (!response.ok) {
        setErrorMessage(
          await extractApiErrorMessage(response, t("statusFormError")),
        );
        setIsConfirmOpen(false);
        return;
      }

      showToast(t("statusFormSuccess"), { kind: "success" });
      setIsConfirmOpen(false);
      router.refresh();
    } catch {
      setErrorMessage(t("statusFormError"));
      setIsConfirmOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (availableStatuses.length === 0) {
    return (
      <p className="border-border text-foreground/70 border p-5 text-sm">
        {t("statusFormNoTransition")}
      </p>
    );
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="border-border flex flex-col gap-4 border p-5"
      >
        <p className="font-heading text-sm font-semibold uppercase">
          {t("statusFormTitle")}
        </p>

        {errorMessage && (
          <p
            role="alert"
            className="bg-surface-alt border border-black p-3 text-sm"
          >
            {errorMessage}
          </p>
        )}

        <div>
          <label
            htmlFor="order-status"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("statusFormLabel")}
          </label>
          <select
            id="order-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as OrderStatus)}
            className="border-border focus-visible:ring-primary h-10 border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            {availableStatuses.map((value) => (
              <option key={value} value={value}>
                {t(STATUS_LABEL_KEY[value])}
              </option>
            ))}
          </select>
        </div>

        {status === "SHIPPED" && (
          <div>
            <label
              htmlFor="tracking-number"
              className="font-heading mb-1 block text-xs font-semibold uppercase"
            >
              {t("statusFormTrackingNumber")} *
            </label>
            <input
              id="tracking-number"
              required
              value={trackingNumber}
              onChange={(event) => setTrackingNumber(event.target.value)}
              className="border-border focus-visible:ring-primary h-10 w-full border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
            />
          </div>
        )}

        <Button
          ref={submitButtonRef}
          type="submit"
          variant="primary"
          className="self-start"
        >
          {t("statusFormSubmit")}
        </Button>
      </form>

      <ConfirmModal
        isOpen={isConfirmOpen}
        title={t("statusFormConfirmTitle")}
        description={t("statusFormConfirmText", {
          orderNumber: order.orderNumber,
          status: t(STATUS_LABEL_KEY[status]),
        })}
        confirmLabel={
          isSubmitting ? t("statusFormSubmitting") : t("statusFormSubmit")
        }
        isPending={isSubmitting}
        onConfirm={handleConfirm}
        onCancel={() => setIsConfirmOpen(false)}
        triggerRef={submitButtonRef}
      />
    </>
  );
}
