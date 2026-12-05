"use client";
import { PrivacyNotice } from "@/components/legal/PrivacyNotice";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { AutoFocusHeading } from "@/components/ui/AutoFocusHeading";

interface FormState {
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  partnershipType: string;
  message: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL_STATE: FormState = {
  companyName: "",
  contactName: "",
  email: "",
  phone: "",
  partnershipType: "sponsoring",
  message: "",
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

/**
 * Formulaire de contact partenariat — validation au blur (pas au premier
 * caractère), consentement RGPD bloquant le CTA, message de succès
 * persistant (pas un toast) — cf. docs/ux/08-pages-contenu.md.
 */
export function PartnershipForm() {
  const t = useTranslations("Partners");
  const tCommon = useTranslations("Common");
  const [values, setValues] = useState<FormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const formRef = useRef<HTMLFormElement>(null);

  function validateField(
    field: keyof FormState,
    value: string | boolean,
  ): string | undefined {
    switch (field) {
      case "companyName":
        return typeof value === "string" && value.trim().length === 0
          ? t("errorCompanyName")
          : undefined;
      case "contactName":
        return typeof value === "string" && value.trim().length === 0
          ? t("errorContactName")
          : undefined;
      case "email":
        return typeof value === "string" && !EMAIL_REGEX.test(value)
          ? t("errorEmail")
          : undefined;
      case "message":
        return typeof value === "string" && value.trim().length === 0
          ? t("errorMessage")
          : undefined;
      default:
        return undefined;
    }
  }

  function handleBlur(field: keyof FormState) {
    const error = validateField(field, values[field]);
    setErrors((prev) => ({ ...prev, [field]: error }));
  }

  function handleChange<K extends keyof FormState>(
    field: K,
    value: FormState[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  const isFormValid =
    values.companyName.trim().length > 0 &&
    values.contactName.trim().length > 0 &&
    EMAIL_REGEX.test(values.email) &&
    values.message.trim().length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: FieldErrors = {
      companyName: validateField("companyName", values.companyName),
      contactName: validateField("contactName", values.contactName),
      email: validateField("email", values.email),
      message: validateField("message", values.message),
    };
    setErrors(nextErrors);

    if (!isFormValid || Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setStatus("submitting");
    try {
      const response = await fetch("/api/partner-contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        setStatus("error");
        return;
      }
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div role="status" className="border-border border p-8">
        <AutoFocusHeading className="font-heading text-xl font-bold uppercase">
          {t("successTitle")}
        </AutoFocusHeading>
        <p className="text-foreground mt-2">{t("successText")}</p>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col gap-5"
    >
      <p className="text-foreground/70 text-sm">{tCommon("requiredLegend")}</p>

      {status === "error" && (
        <div
          role="alert"
          className="bg-surface-alt flex flex-col gap-2 border border-black p-4"
        >
          <p className="font-semibold">{t("errorTitle")}</p>
          <p className="text-sm">{t("errorText")}</p>
        </div>
      )}

      <Field
        id="companyName"
        label={t("companyName")}
        required
        value={values.companyName}
        error={errors.companyName}
        onChange={(v) => handleChange("companyName", v)}
        onBlur={() => handleBlur("companyName")}
      />
      <Field
        id="contactName"
        label={t("contactName")}
        required
        value={values.contactName}
        error={errors.contactName}
        onChange={(v) => handleChange("contactName", v)}
        onBlur={() => handleBlur("contactName")}
      />
      <Field
        id="email"
        type="email"
        label={t("email")}
        required
        value={values.email}
        error={errors.email}
        onChange={(v) => handleChange("email", v)}
        onBlur={() => handleBlur("email")}
      />
      <Field
        id="phone"
        type="tel"
        label={t("phoneOptional")}
        value={values.phone}
        onChange={(v) => handleChange("phone", v)}
      />

      <fieldset>
        <legend className="font-heading mb-2 text-sm font-semibold uppercase">
          {t("partnershipType")}
        </legend>
        <div className="flex flex-col gap-2">
          {(["sponsoring", "supply", "event", "other"] as const).map((type) => (
            <label key={type} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="partnershipType"
                value={type}
                checked={values.partnershipType === type}
                onChange={() => handleChange("partnershipType", type)}
                className="h-4 w-4"
              />
              {t(`type${type.charAt(0).toUpperCase()}${type.slice(1)}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label
          htmlFor="message"
          className="font-heading mb-2 block text-sm font-semibold uppercase"
        >
          {t("message")} *
        </label>
        <textarea
          id="message"
          required
          rows={5}
          value={values.message}
          onChange={(event) => handleChange("message", event.target.value)}
          onBlur={() => handleBlur("message")}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "message-error" : undefined}
          className="border-border focus-visible:ring-primary w-full border px-3 py-2 text-base focus-visible:ring-2 focus-visible:outline-none"
        />
        {errors.message && (
          <p
            id="message-error"
            role="alert"
            className="text-primary mt-1 text-sm"
          >
            {errors.message}
          </p>
        )}
      </div>

      <PrivacyNotice />
      <Button
        type="submit"
        disabled={!isFormValid || status === "submitting"}
        className="self-start"
      >
        {status === "submitting" ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  required = false,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="font-heading mb-2 block text-sm font-semibold uppercase"
      >
        {label} {required && "*"}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="border-border focus-visible:ring-primary h-11 w-full border px-3 text-base focus-visible:ring-2 focus-visible:outline-none"
      />
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-primary mt-1 text-sm"
        >
          {error}
        </p>
      )}
    </div>
  );
}
