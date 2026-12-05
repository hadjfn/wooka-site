-- Preserve every Stripe attempt, including failed delayed payments followed by a retry.
DROP INDEX "orders_cartId_key";
CREATE INDEX "orders_cartId_idx" ON "orders"("cartId");
ALTER TABLE "orders" ADD COLUMN "fulfilledAt" TIMESTAMP(3);
UPDATE "orders" SET "fulfilledAt" = "createdAt"
WHERE EXISTS (SELECT 1 FROM "order_items" WHERE "order_items"."orderId" = "orders"."id");
ALTER TABLE "checkout_agreements"
ADD COLUMN "activeCartId" TEXT,
ADD COLUMN "checkoutKey" TEXT,
ADD COLUMN "checkoutPayload" JSONB;
CREATE UNIQUE INDEX "checkout_agreements_activeCartId_key" ON "checkout_agreements"("activeCartId");
CREATE UNIQUE INDEX "checkout_agreements_checkoutKey_key" ON "checkout_agreements"("checkoutKey");
ALTER TABLE "order_items" ADD COLUMN "stockReservedQuantity" INTEGER NOT NULL DEFAULT 0;
UPDATE "order_items" SET "stockReservedQuantity" = "quantity"
FROM "orders" WHERE "orders"."id" = "order_items"."orderId"
AND "orders"."fulfilledAt" IS NOT NULL AND NOT "orders"."needsStockReview";
ALTER TABLE "users" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
