"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { AdminCollectionDTO, AdminProductDetailDTO } from "@/server/dto/admin-catalog";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/lib/toast-context";
import { extractApiErrorMessage } from "@/lib/api-error";

interface ImageDraft {
  url: string;
  alt: string;
  position: number;
}

/**
 * Formulaire création/édition produit. En cas d'échec réseau/serveur, le
 * formulaire conserve toutes les données saisies (jamais de perte de saisie,
 * cf. docs/ux/07-back-office-admin.md).
 *
 * Note média : pas d'upload de fichier réel (aucun endpoint d'upload livré
 * par le backend Phase 4) — placeholder assumé : URL d'image + texte
 * alternatif saisis manuellement. Un vrai composant `MediaUploader` (drag &
 * drop, upload objet de stockage) reste à spécifier avec backend-dev.
 */
export function ProductForm({
  mode,
  product,
  collections,
}: {
  mode: "create" | "edit";
  product?: AdminProductDetailDTO;
  collections: AdminCollectionDTO[];
}) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const { showToast } = useToast();

  const [slug, setSlug] = useState(product?.slug ?? "");
  const [nameFr, setNameFr] = useState(product?.nameFr ?? "");
  const [nameEn, setNameEn] = useState(product?.nameEn ?? "");
  const [descriptionFr, setDescriptionFr] = useState(product?.descriptionFr ?? "");
  const [descriptionEn, setDescriptionEn] = useState(product?.descriptionEn ?? "");
  const [status, setStatus] = useState<"ACTIVE" | "ARCHIVED">(product?.status ?? "ACTIVE");
  const [collectionSlugs, setCollectionSlugs] = useState<string[]>(product?.collectionSlugs ?? []);
  const [images, setImages] = useState<ImageDraft[]>(
    product?.images.map((image) => ({ url: image.url, alt: image.alt ?? "", position: image.position })) ?? [],
  );
  const [submitState, setStatusMessage] = useState<"idle" | "submitting" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function toggleCollection(collectionSlug: string) {
    setCollectionSlugs((prev) =>
      prev.includes(collectionSlug) ? prev.filter((slug_) => slug_ !== collectionSlug) : [...prev, collectionSlug],
    );
  }

  function addImage() {
    setImages((prev) => [...prev, { url: "", alt: "", position: prev.length }]);
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index).map((image, i) => ({ ...image, position: i })));
  }

  function updateImage(index: number, field: "url" | "alt", value: string) {
    setImages((prev) => prev.map((image, i) => (i === index ? { ...image, [field]: value } : image)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Alt text obligatoire avant publication (bloquant uniquement si le
    // produit est publié en statut ACTIF avec des images renseignées).
    if (status === "ACTIVE" && images.some((image) => image.url.trim().length > 0 && image.alt.trim().length === 0)) {
      setErrorMessage(t("productFormImageAlt") + " — " + t("requiredLegend"));
      setStatusMessage("error");
      return;
    }

    setStatusMessage("submitting");
    setErrorMessage(null);

    const validImages = images.filter((image) => image.url.trim().length > 0);
    const payload = {
      nameFr,
      nameEn,
      descriptionFr: descriptionFr.trim().length > 0 ? descriptionFr : null,
      descriptionEn: descriptionEn.trim().length > 0 ? descriptionEn : null,
      status,
      collectionSlugs,
      images: validImages.map((image, index) => ({ url: image.url, alt: image.alt || null, position: index })),
    };

    try {
      const response =
        mode === "create"
          ? await fetch("/api/admin/products", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...payload, slug }),
            })
          : await fetch(`/api/admin/products/${product?.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });

      if (!response.ok) {
        const fallback = response.status === 409 ? t("productFormErrorConflict") : t("productFormErrorGeneric");
        setErrorMessage(await extractApiErrorMessage(response, fallback));
        setStatusMessage("error");
        return;
      }

      const data = (await response.json()) as AdminProductDetailDTO;
      showToast(mode === "create" ? t("productFormSuccessCreate") : t("productFormSuccessUpdate"), {
        kind: "success",
      });

      if (mode === "create") {
        router.push(`/admin/produits/${data.id}`);
      } else {
        router.refresh();
      }
      setStatusMessage("idle");
    } catch {
      setErrorMessage(t("productFormErrorGeneric"));
      setStatusMessage("error");
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-8">
      <p className="text-foreground/70 text-sm">{t("requiredLegend")}</p>

      {submitState === "error" && errorMessage && (
        <p role="alert" className="bg-surface-alt border border-black p-4 text-sm">
          {errorMessage}
        </p>
      )}

      <fieldset className="border-border flex flex-col gap-5 border p-5">
        <legend className="font-heading px-2 text-sm font-semibold uppercase">{t("productFormSectionGeneral")}</legend>

        <div>
          <label htmlFor="product-name-fr" className="font-heading mb-2 block text-sm font-semibold uppercase">
            {t("productFormNameFr")} *
          </label>
          <input
            id="product-name-fr"
            required
            value={nameFr}
            onChange={(event) => setNameFr(event.target.value)}
            className="border-border h-11 w-full border px-3 text-base focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          />
        </div>

        <div>
          <label htmlFor="product-name-en" className="font-heading mb-2 block text-sm font-semibold uppercase">
            {t("productFormNameEn")} *
          </label>
          <input
            id="product-name-en"
            required
            value={nameEn}
            onChange={(event) => setNameEn(event.target.value)}
            className="border-border h-11 w-full border px-3 text-base focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          />
        </div>

        {mode === "create" && (
          <div>
            <label htmlFor="product-slug" className="font-heading mb-2 block text-sm font-semibold uppercase">
              {t("productFormSlug")} *
            </label>
            <input
              id="product-slug"
              required
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              className="border-border h-11 w-full border px-3 font-mono text-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            />
          </div>
        )}

        <div>
          <label htmlFor="product-description-fr" className="font-heading mb-2 block text-sm font-semibold uppercase">
            {t("productFormDescriptionFr")}
          </label>
          <textarea
            id="product-description-fr"
            rows={4}
            value={descriptionFr ?? ""}
            onChange={(event) => setDescriptionFr(event.target.value)}
            className="border-border w-full border px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          />
        </div>

        <div>
          <label htmlFor="product-description-en" className="font-heading mb-2 block text-sm font-semibold uppercase">
            {t("productFormDescriptionEn")}
          </label>
          <textarea
            id="product-description-en"
            rows={4}
            value={descriptionEn ?? ""}
            onChange={(event) => setDescriptionEn(event.target.value)}
            className="border-border w-full border px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          />
        </div>

        <fieldset>
          <legend className="font-heading mb-2 text-sm font-semibold uppercase">{t("productFormCollections")}</legend>
          <div className="flex flex-wrap gap-4">
            {collections.map((collection) => (
              <label key={collection.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={collectionSlugs.includes(collection.slug)}
                  onChange={() => toggleCollection(collection.slug)}
                  className="h-4 w-4"
                />
                {collection.nameFr}
              </label>
            ))}
            {collections.length === 0 && <p className="text-foreground/70 text-sm">—</p>}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-heading mb-2 text-sm font-semibold uppercase">{t("productFormStatus")}</legend>
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="status"
                checked={status === "ACTIVE"}
                onChange={() => setStatus("ACTIVE")}
                className="h-4 w-4"
              />
              {t("productFormStatusActive")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="status"
                checked={status === "ARCHIVED"}
                onChange={() => setStatus("ARCHIVED")}
                className="h-4 w-4"
              />
              {t("productFormStatusArchived")}
            </label>
          </div>
        </fieldset>
      </fieldset>

      <fieldset className="border-border flex flex-col gap-4 border p-5">
        <legend className="font-heading px-2 text-sm font-semibold uppercase">{t("productFormSectionImages")}</legend>

        {images.map((image, index) => (
          <div key={index} className="border-border flex flex-col gap-3 border p-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor={`image-url-${index}`}
                className="font-heading mb-1 block text-xs font-semibold uppercase"
              >
                {t("productFormImageUrl")}
              </label>
              <input
                id={`image-url-${index}`}
                value={image.url}
                onChange={(event) => updateImage(index, "url", event.target.value)}
                className="border-border h-10 w-full border px-3 text-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              />
            </div>
            <div className="flex-1">
              <label
                htmlFor={`image-alt-${index}`}
                className="font-heading mb-1 block text-xs font-semibold uppercase"
              >
                {t("productFormImageAlt")}
              </label>
              <input
                id={`image-alt-${index}`}
                value={image.alt}
                onChange={(event) => updateImage(index, "alt", event.target.value)}
                className="border-border h-10 w-full border px-3 text-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => removeImage(index)}
              aria-label={t("productFormImageRemove")}
              className="font-heading h-10 shrink-0 border border-black px-4 text-xs font-semibold uppercase hover:bg-black hover:text-white"
            >
              ✕
            </button>
          </div>
        ))}

        <Button type="button" variant="secondary" onClick={addImage} className="self-start">
          {t("productFormImageAdd")}
        </Button>
      </fieldset>

      <div className="flex gap-4">
        <Button type="submit" variant="primary" disabled={submitState === "submitting"}>
          {submitState === "submitting"
            ? t("productFormSaving")
            : mode === "create"
              ? t("productFormSubmitCreate")
              : t("productFormSubmitUpdate")}
        </Button>
        <Button type="button" variant="tertiary" onClick={() => router.push("/admin/produits")}>
          {t("productFormCancel")}
        </Button>
      </div>
    </form>
  );
}
