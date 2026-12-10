"use client";

import { JerseyBack } from "./JerseyBack";
import { useTranslations } from "next-intl";
import type { ProductImageDTO } from "@/server/dto/catalog";
import { MediaGallery } from "./MediaGallery";

import { useFlocking } from "./FlockingContext";
export function JerseyGallery({
  images,
  productName,
}: {
  images: ProductImageDTO[];
  productName: string;
}) {
  const t = useTranslations("Personalization");
  // A product page must first show the jersey itself. Personalisation remains
  // available through the explicit "Flocage et aperçu" tab (also opened by the
  // "Personnaliser mon flocage" button next to the cart button).
  const { name, setName, number, setNumber, preview, setPreview } =
    useFlocking();
  const validName = /^[A-Z0-9 -]*$/.test(name);
  const displayName = validName ? name.trim() : "";

  return (
    <div className="min-w-0 self-start">
      <div
        className="mb-4 grid grid-cols-2 gap-2"
        role="group"
        aria-label={t("viewLabel")}
      >
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={preview === value}
            onClick={() => setPreview(value)}
            className={`min-h-12 border-b-2 px-3 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${preview === value ? "border-primary text-primary" : "border-neutral-200 text-neutral-500"}`}
          >
            {value ? t("previewTab") : t("photosTab")}
          </button>
        ))}
      </div>
      {!preview ? (
        <MediaGallery images={images} productName={productName} />
      ) : (
        <section aria-label={t("previewTab")}>
          <form
            onSubmit={(event) => event.preventDefault()}
            aria-label={t("formTitle")}
            className="mb-4 border border-neutral-200 bg-[#faf8f7] p-4"
          >
            <h2 className="font-heading text-xl font-semibold">
              {t("formTitle")}
            </h2>
            <p className="bg-primary/10 text-primary mt-2 inline-flex rounded-full px-3 py-1 text-sm font-semibold">
              {t("freeFlocking")}
            </p>
            <p className="mt-1 text-xs leading-5 text-neutral-600">
              {t("liveHint")}
            </p>
            <div className="mt-4 grid grid-cols-[minmax(0,1fr)_100px] gap-4">
              <div>
                <label
                  htmlFor="flock-name"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t("nameLabel")}
                </label>
                <input
                  id="flock-name"
                  value={name}
                  maxLength={16}
                  onChange={(e) => setName(e.target.value.toUpperCase())}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="WOOKA"
                  aria-describedby="flock-name-help"
                  aria-invalid={!validName}
                  className="w-full border border-neutral-300 px-3 py-3 text-base focus:outline-2 focus:outline-[#960a13]"
                />
              </div>
              <div>
                <label
                  htmlFor="flock-number"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t("numberLabel")}
                </label>
                <input
                  id="flock-number"
                  value={number}
                  maxLength={2}
                  inputMode="numeric"
                  pattern="[0-9]{0,2}"
                  onChange={(e) =>
                    setNumber(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))
                  }
                  placeholder="10"
                  aria-describedby="flock-name-help"
                  className="w-full border border-neutral-300 px-3 py-3 text-base focus:outline-2 focus:outline-[#960a13]"
                />
              </div>
            </div>
            <p
              id="flock-name-help"
              className={`mt-2 text-xs leading-5 ${validName ? "text-neutral-500" : "text-primary"}`}
            >
              {t("inputHelp")}
            </p>
          </form>
          <JerseyBack
            name={displayName}
            number={number}
            alt={t("backAlt")}
            priority
          />
          <p className="mt-3 text-xs leading-5 text-neutral-600">
            {t("visualDisclaimer")}
          </p>
          <div className="mt-4 flex items-start justify-between gap-4 border-t border-neutral-200 pt-4">
            <div className="max-w-md text-xs leading-5 text-neutral-600">
              <p>{t("previewNotice")}</p>
              <p className="mt-2 font-semibold text-neutral-800">
                {t("noReturnNotice")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setName("");
                setNumber("");
              }}
              className="shrink-0 py-2 text-xs underline underline-offset-4 focus-visible:outline-2"
            >
              {t("reset")}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
