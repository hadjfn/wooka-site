"use client";
import { useTranslations } from "next-intl";
import { JerseyBack } from "./JerseyBack";
import type { Flocking } from "@/lib/flocking";
export function FlockingSummary({ flockName, flockNumber }: Partial<Flocking>) {
  const t = useTranslations("Personalization");
  if (!flockName && !flockNumber) return null;
  return (
    <div className="border-primary bg-surface-alt my-2 border-l-2 px-3 py-2 text-sm">
      <p className="font-semibold">{t("summaryTitle")}</p>
      {flockName && (
        <p>
          {t("nameLabel")} : <strong>{flockName}</strong>
        </p>
      )}
      {flockNumber && (
        <p>
          {t("numberLabel")} : <strong>{flockNumber}</strong>
        </p>
      )}
      <p className="text-foreground/70 mt-1 text-xs leading-5">
        {t("noReturnNotice")}
      </p>
      <details className="mt-2">
        <summary className="cursor-pointer underline underline-offset-4">
          {t("showPreview")}
        </summary>
        <div className="mt-2 w-full max-w-[280px]">
          <JerseyBack
            name={flockName}
            number={flockNumber}
            alt={t("backAlt")}
          />
          <p className="text-foreground/70 mt-2 text-xs leading-5">
            {t("visualDisclaimer")}
          </p>
        </div>
      </details>
    </div>
  );
}
