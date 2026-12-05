"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { sameFlocking, type Flocking } from "@/lib/flocking";
import type { CartDTO } from "@/server/dto/cart";

interface AddItemResult {
  ok: boolean;
  error?: string;
  status?: number;
}

interface CartContextValue {
  cart: CartDTO | null;
  itemCount: number;
  isLoading: boolean;
  error: string | null;
  isOpen: boolean;
  openCart: (trigger?: HTMLElement | null) => void;
  closeCart: () => void;
  refresh: () => Promise<void>;
  addItem: (
    variantId: string,
    quantity: number,
    flocking?: Flocking,
  ) => Promise<AddItemResult>;
  updateQuantity: (itemId: string, quantity: number) => Promise<AddItemResult>;
  removeItem: (itemId: string) => Promise<AddItemResult>;
  lastAddedItemId: string | null;
  triggerRef: React.MutableRefObject<HTMLElement | null>;
}

const CartContext = createContext<CartContextValue | null>(null);

async function fetchCart(): Promise<CartDTO> {
  const response = await fetch("/api/cart", { credentials: "same-origin" });
  if (!response.ok) {
    throw new Error("cart_fetch_failed");
  }
  return response.json();
}

/**
 * Store client du panier — appelle exclusivement les routes `/api/cart/*`
 * (jamais les services serveur directement, cf. brief : le panier est un
 * Client Component interactif). Monté une seule fois en layout racine pour
 * que le badge header et le drawer partagent le même état.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [lastAddedItemId, setLastAddedItemId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchCart();
      setCart(data);
    } catch {
      setError("cart_fetch_failed");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openCart = useCallback((trigger?: HTMLElement | null) => {
    if (trigger) triggerRef.current = trigger;
    setIsOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setIsOpen(false);
  }, []);

  const addItem = useCallback(
    async (
      variantId: string,
      quantity: number,
      flocking?: Flocking,
    ): Promise<AddItemResult> => {
      try {
        const response = await fetch("/api/cart/items", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId, quantity, ...flocking }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          return {
            ok: false,
            error: data?.error ?? "add_failed",
            status: response.status,
          };
        }
        setCart(data as CartDTO);
        const added = (data as CartDTO).items.find(
          (item) =>
            item.variantId === variantId && sameFlocking(item, flocking ?? {}),
        );
        setLastAddedItemId(added?.id ?? null);
        return { ok: true };
      } catch {
        return { ok: false, error: "network_error" };
      }
    },
    [],
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number): Promise<AddItemResult> => {
      try {
        const response = await fetch(`/api/cart/items/${itemId}`, {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          return {
            ok: false,
            error: data?.error ?? "update_failed",
            status: response.status,
          };
        }
        setCart(data as CartDTO);
        return { ok: true };
      } catch {
        return { ok: false, error: "network_error" };
      }
    },
    [],
  );

  const removeItem = useCallback(
    async (itemId: string): Promise<AddItemResult> => {
      try {
        const response = await fetch(`/api/cart/items/${itemId}`, {
          method: "DELETE",
          credentials: "same-origin",
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          return {
            ok: false,
            error: data?.error ?? "remove_failed",
            status: response.status,
          };
        }
        setCart(data as CartDTO);
        return { ok: true };
      } catch {
        return { ok: false, error: "network_error" };
      }
    },
    [],
  );

  const itemCount = cart?.itemCount ?? 0;

  const value = useMemo(
    () => ({
      cart,
      itemCount,
      isLoading,
      error,
      isOpen,
      openCart,
      closeCart,
      refresh,
      addItem,
      updateQuantity,
      removeItem,
      lastAddedItemId,
      triggerRef,
    }),
    [
      cart,
      itemCount,
      isLoading,
      error,
      isOpen,
      openCart,
      closeCart,
      refresh,
      addItem,
      updateQuantity,
      removeItem,
      lastAddedItemId,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error(
      "useCart doit être utilisé à l'intérieur de <CartProvider>.",
    );
  }
  return context;
}
