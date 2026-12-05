"use client";

import { useTranslations } from "next-intl";
import { useToast } from "@/lib/toast-context";

const KIND_CLASSES: Record<string, string> = {
  success: "bg-black text-white",
  error: "bg-primary text-white",
  info: "bg-surface text-foreground border border-black",
};

/** Zone d'affichage des toasts, montée une seule fois en layout racine. */
export function ToastViewport() {
  const { toasts, dismissToast } = useToast();
  const t = useTranslations("Common");

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:right-4 sm:left-auto"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={[
            "pointer-events-auto flex w-full max-w-sm items-center justify-between gap-4 px-4 py-3 text-sm shadow-lg",
            KIND_CLASSES[toast.kind],
          ].join(" ")}
        >
          <span>{toast.message}</span>
          <div className="flex shrink-0 items-center gap-3">
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismissToast(toast.id);
                }}
                className="font-heading underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label={t("close")}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              ✕
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
