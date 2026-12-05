import { NextResponse } from "next/server";
import type { OrderStatus } from "@prisma/client";
import { requireAdmin } from "@/server/http/guards";
import { listOrdersAdmin } from "@/server/services/admin-orders";
import { toErrorResponse } from "@/server/http/error-response";

const VALID_STATUSES = new Set<OrderStatus>([
  "PENDING",
  "PAID",
  "FAILED",
  "CANCELLED",
  "SHIPPED",
  "DELIVERED",
  "REFUNDED",
]);

function parseIntParam(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseDateParam(value: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * `GET /api/admin/orders?status=&search=&from=&to=&needsStockReview=&page=&pageSize=`
 *
 * Auth requise : oui, rôle ADMIN.
 * `search` filtre sur numéro de commande OU email (client connecté ou
 * invité) — utile pour retrouver une commande guest.
 * `needsStockReview=true` isole les commandes signalées "stock insuffisant
 * post-paiement" (voir order-fulfillment.ts) pour traitement manuel.
 *
 * Réponse 200 : `PaginatedResult<AdminOrderSummaryDTO>`.
 * Erreurs : 401 (non connecté), 403 (connecté mais pas ADMIN).
 */
export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const status = VALID_STATUSES.has(statusParam as OrderStatus) ? (statusParam as OrderStatus) : undefined;
    const needsStockReviewParam = searchParams.get("needsStockReview");

    const result = await listOrdersAdmin({
      status,
      search: searchParams.get("search") ?? undefined,
      from: parseDateParam(searchParams.get("from")),
      to: parseDateParam(searchParams.get("to")),
      needsStockReview: needsStockReviewParam === null ? undefined : needsStockReviewParam === "true",
      page: parseIntParam(searchParams.get("page")),
      pageSize: parseIntParam(searchParams.get("pageSize")),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
