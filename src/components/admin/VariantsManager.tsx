"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { AdminVariantDTO } from "@/server/dto/admin-catalog";
import { LOW_STOCK_THRESHOLD } from "@/server/dto/catalog";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/lib/toast-context";
import { extractApiErrorMessage } from "@/lib/api-error";

/**
 * Gestion des variantes (taille/couleur/prix/stock) d'un produit existant.
 * Toute modification de prix sur une variante déjà synchronisée Stripe peut
 * échouer silencieusement côté Stripe (clé non configurée en dev) — l'API
 * renvoie alors `stripeSyncPending: true`, affiché ici comme avertissement
 * explicite (jamais un crash ni un message technique brut).
 */
export function VariantsManager({
  productId,
  variants,
}: {
  productId: string;
  variants: AdminVariantDTO[];
}) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const { showToast } = useToast();

  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [sku, setSku] = useState("");
  const [priceEuros, setPriceEuros] = useState("");
  const [stock, setStock] = useState("0");
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDrafts, setEditDrafts] = useState<
    Record<string, { priceEuros: string; stock: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  function startEdit(variant: AdminVariantDTO) {
    setEditingId(variant.id);
    setEditDrafts((prev) => ({
      ...prev,
      [variant.id]: {
        priceEuros: (variant.priceCents / 100).toFixed(2),
        stock: String(variant.stock),
      },
    }));
  }

  async function handleAddVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsAdding(true);
    setAddError(null);

    const priceCents = Math.round(
      Number.parseFloat(priceEuros.replace(",", ".")) * 100,
    );

    try {
      const response = await fetch(
        `/api/admin/products/${productId}/variants`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            size,
            color,
            sku,
            priceCents,
            stock: Number.parseInt(stock, 10) || 0,
          }),
        },
      );

      if (!response.ok) {
        setAddError(
          await extractApiErrorMessage(response, t("variantsAddError")),
        );
        return;
      }

      showToast(t("variantsAddSuccess"), { kind: "success" });
      setSize("");
      setColor("");
      setSku("");
      setPriceEuros("");
      setStock("0");
      router.refresh();
    } catch {
      setAddError(t("variantsAddError"));
    } finally {
      setIsAdding(false);
    }
  }

  async function handleSaveVariant(variantId: string) {
    const draft = editDrafts[variantId];
    if (!draft) return;

    setSavingId(variantId);
    const priceCents = Math.round(
      Number.parseFloat(draft.priceEuros.replace(",", ".")) * 100,
    );
    const stockValue = Number.parseInt(draft.stock, 10);

    try {
      const [variantResponse, stockResponse] = await Promise.all([
        fetch(`/api/admin/variants/${variantId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ priceCents }),
        }),
        fetch(`/api/admin/variants/${variantId}/stock`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stock: stockValue,
            expectedStock: variants.find((v) => v.id === variantId)?.stock,
          }),
        }),
      ]);

      if (!variantResponse.ok || !stockResponse.ok) {
        showToast(t("variantsSaveError"), { kind: "error" });
        return;
      }

      const variantData = (await variantResponse.json()) as AdminVariantDTO;
      if (variantData.stripeSyncPending) {
        showToast(t("variantsStripeSyncPending"), {
          kind: "info",
          durationMs: 8000,
        });
      } else {
        showToast(t("variantsSaved"), { kind: "success" });
      }
      setEditingId(null);
      router.refresh();
    } catch {
      showToast(t("variantsSaveError"), { kind: "error" });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-border border-b text-left">
              <th scope="col" className="py-2 font-semibold">
                {t("variantsSize")}
              </th>
              <th scope="col" className="py-2 font-semibold">
                {t("variantsColor")}
              </th>
              <th scope="col" className="py-2 font-semibold">
                {t("variantsSku")}
              </th>
              <th scope="col" className="py-2 font-semibold">
                {t("variantsPrice")}
              </th>
              <th scope="col" className="py-2 font-semibold">
                {t("variantsStock")}
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                {t("variantsColActions")}
              </th>
            </tr>
          </thead>
          <tbody>
            {variants.map((variant) => {
              const isEditing = editingId === variant.id;
              const draft = editDrafts[variant.id];
              const isLowStock = variant.stock <= LOW_STOCK_THRESHOLD;
              return (
                <tr
                  key={variant.id}
                  className={[
                    "border-border border-b",
                    isLowStock ? "bg-surface-alt" : "",
                  ].join(" ")}
                >
                  <td className="py-2">{variant.size}</td>
                  <td className="py-2">{variant.color}</td>
                  <td className="py-2 font-mono text-xs">{variant.sku}</td>
                  <td className="py-2">
                    {isEditing ? (
                      <input
                        aria-label={t("variantsPrice")}
                        value={draft?.priceEuros ?? ""}
                        onChange={(event) =>
                          setEditDrafts((prev) => ({
                            ...prev,
                            [variant.id]: {
                              ...prev[variant.id],
                              priceEuros: event.target.value,
                            },
                          }))
                        }
                        className="border-border h-9 w-24 border px-2 text-sm"
                      />
                    ) : (
                      `${(variant.priceCents / 100).toFixed(2)} €`
                    )}
                  </td>
                  <td className="py-2">
                    {isEditing ? (
                      <input
                        aria-label={t("variantsStock")}
                        value={draft?.stock ?? ""}
                        onChange={(event) =>
                          setEditDrafts((prev) => ({
                            ...prev,
                            [variant.id]: {
                              ...prev[variant.id],
                              stock: event.target.value,
                            },
                          }))
                        }
                        className="border-border h-9 w-20 border px-2 text-sm"
                      />
                    ) : (
                      <>
                        {variant.stock}
                        {isLowStock && (
                          <span
                            aria-label={t("variantsLowStock")}
                            title={t("variantsLowStock")}
                            className="text-primary ml-2"
                          >
                            ⚠
                          </span>
                        )}
                      </>
                    )}
                  </td>
                  <td className="py-2 text-right">
                    {isEditing ? (
                      <div className="flex justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => handleSaveVariant(variant.id)}
                          disabled={savingId === variant.id}
                          className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                        >
                          {savingId === variant.id ? t("saving") : t("save")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                        >
                          {t("cancel")}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(variant)}
                        className="font-heading text-xs font-semibold uppercase underline-offset-2 hover:underline"
                      >
                        {t("variantsEdit")}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={handleAddVariant}
        className="border-border mt-6 flex flex-wrap items-end gap-4 border p-4"
      >
        <p className="font-heading w-full text-sm font-semibold uppercase">
          {t("variantsAddTitle")}
        </p>

        {addError && (
          <p
            role="alert"
            className="bg-surface-alt w-full border border-black p-3 text-sm"
          >
            {addError}
          </p>
        )}

        <div>
          <label
            htmlFor="variant-size"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("variantsSize")} *
          </label>
          <input
            id="variant-size"
            required
            value={size}
            onChange={(event) => setSize(event.target.value)}
            className="border-border h-10 w-24 border px-2 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="variant-color"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("variantsColor")} *
          </label>
          <input
            id="variant-color"
            required
            value={color}
            onChange={(event) => setColor(event.target.value)}
            className="border-border h-10 w-32 border px-2 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="variant-sku"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("variantsSku")} *
          </label>
          <input
            id="variant-sku"
            required
            value={sku}
            onChange={(event) => setSku(event.target.value)}
            className="border-border h-10 w-32 border px-2 font-mono text-xs"
          />
        </div>
        <div>
          <label
            htmlFor="variant-price"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("variantsPrice")} *
          </label>
          <input
            id="variant-price"
            required
            value={priceEuros}
            onChange={(event) => setPriceEuros(event.target.value)}
            className="border-border h-10 w-24 border px-2 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="variant-stock"
            className="font-heading mb-1 block text-xs font-semibold uppercase"
          >
            {t("variantsStock")}
          </label>
          <input
            id="variant-stock"
            value={stock}
            onChange={(event) => setStock(event.target.value)}
            className="border-border h-10 w-20 border px-2 text-sm"
          />
        </div>
        <Button type="submit" variant="primary" disabled={isAdding}>
          {isAdding ? t("variantsAdding") : t("variantsAdd")}
        </Button>
      </form>
    </div>
  );
}
