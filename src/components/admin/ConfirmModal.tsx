"use client";

import { useRef } from "react";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useFocusTrap } from "@/lib/use-focus-trap";
import { Button } from "@/components/ui/Button";

/**
 * Modale de confirmation générique (archivage, suppression, changement de
 * statut...). Focus trap complet, `role="alertdialog"`, focus par défaut
 * sur "Annuler" — jamais sur l'action destructive (cf. docs/ux/07-back-office-admin.md).
 */
export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel,
  isPending = false,
  onConfirm,
  onCancel,
  triggerRef,
  children,
}: {
  isOpen: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
  children?: ReactNode;
}) {
  const t = useTranslations("Admin");
  const containerRef = useRef<HTMLDivElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useFocusTrap(containerRef, isOpen, onCancel, { returnFocusRef: triggerRef });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button type="button" aria-hidden="true" tabIndex={-1} onClick={onCancel} className="absolute inset-0 bg-black/50" />
      <div
        ref={containerRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="bg-surface relative z-10 flex w-full max-w-md flex-col gap-4 border border-black p-6 shadow-xl"
      >
        <h2 id="confirm-modal-title" className="font-heading text-lg font-bold uppercase">
          {title}
        </h2>
        {description && <div className="text-foreground text-sm">{description}</div>}
        {children}
        <div className="mt-2 flex justify-end gap-3">
          <Button ref={cancelButtonRef} variant="secondary" onClick={onCancel} autoFocus>
            {t("cancel")}
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={isPending}>
            {isPending ? t("saving") : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
