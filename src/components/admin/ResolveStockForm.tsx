"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { extractApiErrorMessage } from "@/lib/api-error";

export function ResolveStockForm({ orderId }: { orderId: string }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function reserve() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/stock`, {
        method: "POST",
      });
      if (!response.ok) {
        setError(
          await extractApiErrorMessage(response, t("stockReserveError")),
        );
        return;
      }
      router.refresh();
    } catch {
      setError(t("stockReserveError"));
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="border-primary bg-surface-alt border p-5">
      <p className="mb-3 text-sm">{t("stockReserveHelp")}</p>
      <Button onClick={reserve} disabled={pending}>
        {pending ? t("statusFormSubmitting") : t("stockReserveAction")}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold">
          {error}
        </p>
      )}
    </div>
  );
}
