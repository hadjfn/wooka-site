import type { ReactNode } from "react";

type BadgeTone = "primary" | "neutral" | "success" | "warning";

const TONE_CLASSES: Record<BadgeTone, string> = {
  primary: "bg-primary text-white",
  neutral: "bg-black text-white",
  success: "bg-green-700 text-white",
  warning: "bg-white text-black border border-black",
};

/**
 * Badge de statut transverse. Toujours texte + (icône optionnelle) — jamais
 * la couleur seule pour véhiculer l'information (cf. 00-overview.md).
 */
export function Badge({
  tone = "neutral",
  icon,
  children,
}: {
  tone?: BadgeTone;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span
      className={[
        "font-heading inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold tracking-wide uppercase",
        TONE_CLASSES[tone],
      ].join(" ")}
    >
      {icon}
      {children}
    </span>
  );
}
