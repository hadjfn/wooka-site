"use client";

import { useCart } from "@/lib/cart-context";

export function ReturnToCartButton({
  children,
}: {
  children: React.ReactNode;
}) {
  const { openCart } = useCart();
  return (
    <button
      type="button"
      onClick={(event) => openCart(event.currentTarget)}
      className="font-heading bg-primary hover:bg-primary-hover px-6 py-3 text-sm font-semibold text-white uppercase"
    >
      {children}
    </button>
  );
}
