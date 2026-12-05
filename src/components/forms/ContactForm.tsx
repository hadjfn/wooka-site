"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PrivacyNotice } from "@/components/legal/PrivacyNotice";
import styles from "./ContactForm.module.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ContactFormState {
  name: string;
  firstName: string;
  email: string;
  subject: string;
  message: string;
}

const INITIAL_STATE: ContactFormState = {
  name: "",
  firstName: "",
  email: "",
  subject: "",
  message: "",
};

export function ContactForm() {
  const t = useTranslations("Contact");
  const en = useLocale() === "en";
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const submittingRef = useRef(false);
  const [values, setValues] = useState<ContactFormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<
    Partial<Record<keyof ContactFormState, string>>
  >({});
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (status === "success") successRef.current?.focus();
  }, [status]);

  function validate(
    field: keyof ContactFormState,
    value: string,
  ): string | undefined {
    const trimmed = value.trim();
    if (field === "name" && !trimmed) return t("errorName");
    if (field === "firstName" && !trimmed)
      return en
        ? "Please enter your first name."
        : "Merci de renseigner votre prénom.";
    if (field === "email" && !EMAIL_REGEX.test(trimmed)) return t("errorEmail");
    if (field === "subject" && !trimmed)
      return en
        ? "Please enter a subject."
        : "Merci de renseigner l’objet de votre message.";
    if (field === "message" && !trimmed) return t("errorMessage");
    return undefined;
  }

  function handleChange(field: keyof ContactFormState, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  function handleBlur(field: keyof ContactFormState) {
    setErrors((previous) => ({
      ...previous,
      [field]: validate(field, values[field]),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    const fields = Object.keys(INITIAL_STATE) as (keyof ContactFormState)[];
    const nextErrors = Object.fromEntries(
      fields.map((field) => [field, validate(field, values[field])]),
    );
    setErrors(nextErrors);
    const invalidField = fields.find((field) => nextErrors[field]);
    if (invalidField) {
      formRef.current
        ?.querySelector<HTMLElement>(`#contact-${invalidField}`)
        ?.focus();
      return;
    }

    submittingRef.current = true;
    setStatus("submitting");
    setSubmitError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${values.firstName.trim()} ${values.name.trim()}`,
          email: values.email.trim(),
          subject: values.subject.trim(),
          message: values.message.trim(),
        }),
      });
      if (response.ok) {
        setStatus("success");
      } else {
        setStatus("error");
        setSubmitError(
          response.status === 429
            ? en
              ? "Too many messages. Please wait before trying again."
              : "Trop de messages rapprochés. Veuillez patienter avant de réessayer."
            : en
              ? "Your message could not be sent. Please try again; your text has been kept."
              : "Votre message n’a pas pu être envoyé. Réessayez : votre texte a été conservé.",
        );
      }
    } catch {
      setStatus("error");
      setSubmitError(
        en
          ? "Unable to connect. Please try again; your text has been kept."
          : "Connexion impossible. Réessayez : votre texte a été conservé.",
      );
    } finally {
      submittingRef.current = false;
    }
  }

  function input(
    field: Exclude<keyof ContactFormState, "message">,
    label: string,
    options: { type?: string; autoComplete?: string; maxLength: number },
  ) {
    return (
      <div className={styles.field}>
        <label htmlFor={`contact-${field}`} className={styles.label}>
          {label} *
        </label>
        <input
          id={`contact-${field}`}
          name={field}
          type={options.type ?? "text"}
          autoComplete={options.autoComplete}
          maxLength={options.maxLength}
          required
          placeholder={`${label} *`}
          value={values[field]}
          disabled={status === "submitting"}
          onChange={(event) => handleChange(field, event.target.value)}
          onBlur={() => handleBlur(field)}
          aria-invalid={Boolean(errors[field])}
          aria-describedby={
            errors[field] ? `contact-${field}-error` : undefined
          }
          className={styles.input}
        />
        {errors[field] && (
          <p
            id={`contact-${field}-error`}
            role="alert"
            className={styles.error}
          >
            {errors[field]}
          </p>
        )}
      </div>
    );
  }

  if (status === "success") {
    return (
      <div role="status" className={styles.success}>
        <h2 ref={successRef} tabIndex={-1}>
          {t("successTitle")}
        </h2>
        <p>{t("successText")}</p>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className={styles.form}
      aria-busy={status === "submitting"}
    >
      {status === "error" && (
        <p role="alert" className={styles.submitError}>
          {submitError}
        </p>
      )}
      <div className={styles.row}>
        {input("name", en ? "Last name" : "Nom", {
          autoComplete: "family-name",
          maxLength: 100,
        })}
        {input("firstName", en ? "First name" : "Prénom", {
          autoComplete: "given-name",
          maxLength: 100,
        })}
      </div>
      {input("email", "Email", {
        type: "email",
        autoComplete: "email",
        maxLength: 254,
      })}
      {input("subject", en ? "Subject" : "Objet", { maxLength: 200 })}
      <div className={styles.field}>
        <div
          className={styles.messageBox}
          data-invalid={Boolean(errors.message)}
        >
          <label htmlFor="contact-message" className={styles.messageLabel}>
            {t("message")} *
          </label>
          <textarea
            id="contact-message"
            name="message"
            required
            rows={6}
            maxLength={3000}
            placeholder={en ? "Your message" : "Votre message"}
            value={values.message}
            disabled={status === "submitting"}
            onChange={(event) => handleChange("message", event.target.value)}
            onBlur={() => handleBlur("message")}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={
              errors.message ? "contact-message-error" : undefined
            }
            className={styles.message}
          />
        </div>
        {errors.message && (
          <p id="contact-message-error" role="alert" className={styles.error}>
            {errors.message}
          </p>
        )}
      </div>
      <p className={styles.mandatory}>
        * {en ? "Required fields" : "Champs obligatoires"}
      </p>
      <button
        type="submit"
        disabled={status === "submitting"}
        className={styles.submit}
      >
        {status === "submitting" ? t("submitting") : t("submit")}
      </button>
      <div className={styles.privacy}>
        <PrivacyNotice />
      </div>
    </form>
  );
}
