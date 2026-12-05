export interface CartItemDTO {
  id: string;
  variantId: string;
  flockName: string;
  flockNumber: string;
  productSlug: string;
  productName: string;
  size: string;
  color: string;
  quantity: number;
  unitPriceCents: number;
  currency: string;
  lineTotalCents: number;
  /** Stock actuellement disponible pour cette variante (contrôle d'affichage côté frontend). */
  availableStock: number;
  thumbnail: string | null;
}

export interface CartDTO {
  id: string;
  items: CartItemDTO[];
  itemCount: number;
  subtotalCents: number;
  currency: string;
}

export const EMPTY_CART: Omit<CartDTO, "id"> = {
  items: [],
  itemCount: 0,
  subtotalCents: 0,
  currency: "eur",
};
