ALTER TABLE "cart_items" ADD COLUMN "flockName" TEXT NOT NULL DEFAULT '', ADD COLUMN "flockNumber" TEXT NOT NULL DEFAULT '';
ALTER TABLE "order_items" ADD COLUMN "flockName" TEXT NOT NULL DEFAULT '', ADD COLUMN "flockNumber" TEXT NOT NULL DEFAULT '';
DROP INDEX "cart_items_cartId_variantId_key";
CREATE UNIQUE INDEX "cart_items_cartId_variantId_flockName_flockNumber_key" ON "cart_items"("cartId", "variantId", "flockName", "flockNumber");
