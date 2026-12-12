import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { deleteCollection, updateCollection } from "@/server/services/admin-catalog";
import { toErrorResponse } from "@/server/http/error-response";
import { refreshCatalogCache } from "@/server/services/catalog-cache";

const updateCollectionSchema = z.object({
  slug: z.string().trim().min(1).max(100).optional(),
  nameFr: z.string().trim().min(1).max(150).optional(),
  nameEn: z.string().trim().min(1).max(150).optional(),
  descriptionFr: z.string().trim().max(2000).nullable().optional(),
  descriptionEn: z.string().trim().max(2000).nullable().optional(),
});

/**
 * `PATCH /api/admin/collections/[id]`
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminCollectionDTO`.
 * Erreurs : 400, 401, 403, 404, 409 (slug déjà utilisé).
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

    const parsed = updateCollectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const collection = await updateCollection(id, parsed.data);
    refreshCatalogCache();
    return NextResponse.json(collection, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * `DELETE /api/admin/collections/[id]`
 *
 * Suppression physique (une collection n'est qu'un regroupement, sans lien
 * de traçabilité commande contrairement à un produit — la table de
 * jointure `product_collections` est en cascade). Auth requise : oui, rôle ADMIN.
 * Réponse 204 (pas de contenu). Erreurs : 401, 403, 404.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;

  try {
    await requireAdmin();
    await deleteCollection(id);
    refreshCatalogCache();
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
