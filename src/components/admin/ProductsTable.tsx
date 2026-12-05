"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import type { AdminProductListItemDTO } from "@/server/dto/admin-catalog";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/lib/toast-context";
import { extractApiErrorMessage } from "@/lib/api-error";
import { ConfirmModal } from "@/components/admin/ConfirmModal";

/** Tableau de données produits back-office — vraie balise `<table>` sémantique. */
export function ProductsTable({ items }: { items: AdminProductListItemDTO[] }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const { showToast } = useToast();
  const [pendingArchiveId, setPendingArchiveId] = useState<string | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const triggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const productPendingArchive = items.find((item) => item.id === pendingArchiveId) ?? null;

  async function handleConfirmArchive() {
    if (!pendingArchiveId) return;
    setIsArchiving(true);
    try {
      const response = await fetch(`/api/admin/products/${pendingArchiveId}`, { method: "DELETE" });
      if (!response.ok) {
        showToast(await extractApiErrorMessage(response, t("productsArchiveError")), { kind: "error" });
      } else {
        showToast(t("productsArchiveSuccess"), { kind: "success" });
        router.refresh();
      }
    } catch {
      showToast(t("productsArchiveError"), { kind: "error" });
    } finally {
      setIsArchiving(false);
      setPendingArchiveId(null);
    }
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-border border-b text-left">
              <th scope="col" className="py-2 font-semibold">
                {t("productsColName")}
              </th>
              <th scope="col" className="py-2 font-semibold">
                {t("productsColVariants")}
              </th>
              <th scope="col" className="py-2 font-semibold">
                {t("productsColStock")}
              </th>
              <th scope="col" className="py-2 font-semibold">
                {t("productsColStatus")}
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                {t("productsColActions")}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((product) => (
              <tr key={product.id} className="border-border border-b align-top">
                <td className="py-3">
                  <Link href={`/admin/produits/${product.id}`} className="font-semibold hover:underline">
                    {product.nameFr}
                  </Link>
                </td>
                <td className="py-3">{product.variantCount}</td>
                <td className="py-3">
                  {product.totalStock}
                  {product.hasLowStock && (
                    <span
                      aria-label={t("productsLowStockAlert")}
                      title={t("productsLowStockAlert")}
                      className="text-primary ml-2"
                    >
                      ⚠
                    </span>
                  )}
                </td>
                <td className="py-3">
                  <Badge tone={product.status === "ACTIVE" ? "success" : "neutral"}>
                    {product.status === "ACTIVE" ? t("productsStatusActive") : t("productsStatusArchived")}
                  </Badge>
                </td>
                <td className="py-3 text-right">
                  <div className="flex justify-end gap-3">
                    <Link
                      href={`/admin/produits/${product.id}`}
                      className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                    >
                      {t("productsEdit")}
                    </Link>
                    {product.status === "ACTIVE" && (
                      <button
                        type="button"
                        ref={(node) => {
                          if (node) triggerRefs.current.set(product.id, node);
                        }}
                        onClick={() => setPendingArchiveId(product.id)}
                        className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                      >
                        {t("productsArchive")}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        isOpen={pendingArchiveId !== null}
        title={t("productsArchiveConfirmTitle")}
        description={
          productPendingArchive
            ? t("productsArchiveConfirmText", { name: productPendingArchive.nameFr })
            : undefined
        }
        confirmLabel={t("productsArchive")}
        isPending={isArchiving}
        onConfirm={handleConfirmArchive}
        onCancel={() => setPendingArchiveId(null)}
        triggerRef={{ current: pendingArchiveId ? (triggerRefs.current.get(pendingArchiveId) ?? null) : null }}
      />
    </>
  );
}
