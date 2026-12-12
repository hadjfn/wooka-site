import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { adjustVariantStock } from "@/server/services/admin-catalog";
import { toErrorResponse } from "@/server/http/error-response";
import { refreshCatalogCache } from "@/server/services/catalog-cache";

const adjustStockSchema = z.object({
  stock: z.number().int().min(0).max(2147483647),
  expectedStock: z.number().int().min(0).max(2147483647).optional(),
  reason: z.string().trim().max(300).optional(),
});

/**
 * `PATCH /api/admin/variants/[id]/stock`
 *
 * Ajustement manuel de la quantité en stock (endpoint distinct de
 * `PATCH /api/admin/variants/[id]` pour séparer clairement "édition produit"
 * et "opération d'inventaire", cohérent avec le wireframe back-office).
 *
 * Body : `{ stock: number, reason?: string }` — `reason` est loggé
 * (traçabilité applicative) mais non persisté en base (voir
 * admin-catalog.ts pour la justification).
 *
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminVariantDTO`.
 * Erreurs : 400, 401, 403, 404.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;

  try {
    await requireAdmin();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Corps de requête JSON invalide." },
        { status: 400 },
      );
    }

    const parsed = adjustStockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const variant = await adjustVariantStock(id, parsed.data);
    refreshCatalogCache();
    return NextResponse.json(variant, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
