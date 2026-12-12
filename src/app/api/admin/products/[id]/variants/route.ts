import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { createVariant } from "@/server/services/admin-catalog";
import { toErrorResponse } from "@/server/http/error-response";
import { refreshCatalogCache } from "@/server/services/catalog-cache";

const createVariantSchema = z.object({
  size: z.string().trim().min(1).max(20),
  color: z.string().trim().min(1).max(40),
  sku: z.string().trim().min(1).max(60),
  priceCents: z.number().int().positive(),
  currency: z.string().trim().length(3).optional(),
  stock: z.number().int().min(0).optional(),
});

/**
 * `POST /api/admin/products/[id]/variants`
 * Body : `{ size, color, sku, priceCents, currency?, stock? }`
 * Auth requise : oui, rôle ADMIN.
 * Réponse 201 : `AdminVariantDTO`.
 * Erreurs : 400, 401, 403, 404 (produit introuvable), 409 (SKU ou combinaison taille/couleur déjà utilisée).
 */
export async function POST(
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
      return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
    }

    const parsed = createVariantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const variant = await createVariant({ productId: id, ...parsed.data });
    refreshCatalogCache();
    return NextResponse.json(variant, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
