"use client";

import type { ReactNode } from "react";
import { ToastProvider } from "@/lib/toast-context";
import { CartProvider } from "@/lib/cart-context";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { ToastViewport } from "@/components/ui/ToastViewport";

/**
 * Regroupe tous les providers client transverses (panier, toasts) et monte
 * une seule fois les composants impératifs globaux (drawer panier, zone de
 * toasts) — évite toute duplication d'état entre pages.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <CartProvider>
        {children}
        <CartDrawer />
        <ToastViewport />
      </CartProvider>
    </ToastProvider>
  );
}
