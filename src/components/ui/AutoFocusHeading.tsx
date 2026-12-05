"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

/**
 * H1 recevant le focus programmatique au montage — requis pour les pages
 * atteintes après une redirection externe (ex. retour Stripe Checkout), afin
 * que les utilisateurs clavier/lecteur d'écran comprennent immédiatement où
 * ils sont arrivés (cf. docs/ux/05-checkout-handoff.md).
 */
export function AutoFocusHeading({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <h1 ref={ref} tabIndex={-1} className={className}>
      {children}
    </h1>
  );
}
