import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "tertiary";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white border border-primary hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-black disabled:opacity-40 disabled:cursor-not-allowed",
  secondary:
    "bg-transparent text-foreground border border-black hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary disabled:opacity-40 disabled:cursor-not-allowed",
  tertiary:
    "bg-transparent text-foreground border-0 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary disabled:opacity-40 disabled:cursor-not-allowed px-0",
};

/**
 * Bouton transverse — angles nets (radius 0 forcé globalement), 3 niveaux
 * de hiérarchie visuelle (cf. docs/ux/00-overview.md). Un seul CTA
 * "primary" par écran/section attendu par le design system.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", fullWidth = false, className = "", type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={[
        "font-heading inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold tracking-wide uppercase outline-none transition-colors",
        VARIANT_CLASSES[variant],
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
});
