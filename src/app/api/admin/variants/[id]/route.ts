import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { updateVariant } from "@/server/services/admin-catalog";
import { toErrorResponse } from "@/server/http/error-response";
import { refreshCatalogCache } from "@/server/services/catalog-cache";

const updateVariantSchema = z.object({
  size: z.string().trim().min(1).max(20).optional(),
  color: z.string().trim().min(1).max(40).optional(),
  sku: z.string().trim().min(1).max(60).optional(),
  priceCents: z.number().int().positive().optional(),
  currency: z.string().trim().length(3).optional(),
});

/**
 * `PATCH /api/admin/variants/[id]`
 *
 * Body (tous champs optionnels) : `{ size?, color?, sku?, priceCents?, currency? }`.
 * Toute modification de `priceCents`/`currency` sur une variante déjà
 * synchronisée Stripe déclenche `syncVariantToStripe` (nouveau Price,
 * ancien archivé — voir stripe-sync.ts). Best-effort : en cas d'échec
 * (ex. clé Stripe non configurée), la réponse inclut `stripeSyncPending: true`.
 *
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminVariantDTO`.
 * Erreurs : 400, 401, 403, 404, 409 (SKU/combinaison taille-couleur déjà utilisée).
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
      return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
    }

    const parsed = updateVariantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const variant = await updateVariant(id, parsed.data);
    refreshCatalogCache();
    return NextResponse.json(variant, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
