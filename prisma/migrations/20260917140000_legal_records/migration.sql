CREATE TABLE "customer_requests" (
 "id" TEXT NOT NULL, "requestKey" TEXT NOT NULL, "kind" TEXT NOT NULL,
 "name" TEXT NOT NULL, "email" TEXT NOT NULL, "reference" TEXT NOT NULL,
 "message" TEXT NOT NULL, "receiptText" TEXT NOT NULL,
 "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "acknowledgedAt" TIMESTAMP(3), "closedAt" TIMESTAMP(3),
 CONSTRAINT "customer_requests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "customer_requests_requestKey_key" ON "customer_requests"("requestKey");
CREATE INDEX "customer_requests_kind_closedAt_receivedAt_idx" ON "customer_requests"("kind", "closedAt", "receivedAt");
CREATE TABLE "checkout_agreements" (
 "id" TEXT NOT NULL, "stripeSessionId" TEXT, "cartId" TEXT NOT NULL,
 "version" TEXT NOT NULL, "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "termsText" TEXT NOT NULL, "cartSummary" TEXT NOT NULL, "confirmationSentAt" TIMESTAMP(3),
 CONSTRAINT "checkout_agreements_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "checkout_agreements_stripeSessionId_key" ON "checkout_agreements"("stripeSessionId");
CREATE INDEX "checkout_agreements_cartId_idx" ON "checkout_agreements"("cartId");
