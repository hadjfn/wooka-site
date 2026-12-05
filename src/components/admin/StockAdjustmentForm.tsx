"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { extractApiErrorMessage } from "@/lib/api-error";

export function StockAdjustmentForm({
  id,
  stock,
  sku,
}: {
  id: string;
  stock: number;
  sku: string;
}) {
  const t = useTranslations("Inventory");
  const router = useRouter();
  const [value, setValue] = useState(String(stock));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = Number(value);
    if (
      !value.trim() ||
      !Number.isInteger(next) ||
      next < 0 ||
      next > 2147483647
    ) {
      setMessage(t("invalid"));
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/variants/${id}/stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: next, expectedStock: stock }),
      });
      if (!response.ok) {
        setMessage(
          response.status === 409
            ? t("conflict")
            : await extractApiErrorMessage(response, t("error")),
        );
        if (response.status === 409) router.refresh();
        return;
      }
      setMessage(t("saved"));
      router.refresh();
    } catch {
      setMessage(t("error"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      className="flex flex-wrap items-center justify-end gap-2"
    >
      <input
        type="number"
        min="0"
        max="2147483647"
        step="1"
        required
        aria-label={t("quantityFor", { sku })}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={busy}
        className="border-border w-20 border p-2"
      />
      <button
        disabled={busy || Number(value) === stock}
        className="bg-primary px-3 py-2 text-white disabled:opacity-40"
      >
        {busy ? t("saving") : t("save")}
      </button>
      {message && (
        <p role="status" className="w-full max-w-xs text-left text-xs">
          {message}
        </p>
      )}
    </form>
  );
}
