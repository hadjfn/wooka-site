import type { ReactNode } from "react";

/** État "vide" générique réutilisable (panier vide, PLP sans résultat, etc.). */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <h2 className="font-heading text-xl font-semibold uppercase">{title}</h2>
      {description && <p className="text-foreground max-w-md text-base">{description}</p>}
      {action}
    </div>
  );
}
