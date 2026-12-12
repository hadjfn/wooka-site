import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { archiveProduct, getProductAdmin, updateProduct } from "@/server/services/admin-catalog";
import { toErrorResponse } from "@/server/http/error-response";
import { refreshCatalogCache } from "@/server/services/catalog-cache";

const updateProductSchema = z.object({
  nameFr: z.string().trim().min(1).max(200).optional(),
  nameEn: z.string().trim().min(1).max(200).optional(),
  descriptionFr: z.string().trim().max(5000).nullable().optional(),
  descriptionEn: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  collectionSlugs: z.array(z.string()).optional(),
  images: z
    .array(
      z.object({
        url: z.string().url(),
        alt: z.string().trim().nullable(),
        position: z.number().int().min(0),
      }),
    )
    .optional(),
});

/**
 * `GET /api/admin/products/[id]`
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminProductDetailDTO`.
 * Erreurs : 401, 403, 404.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  try {
    await requireAdmin();
    const product = await getProductAdmin(id);
    return NextResponse.json(product, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * `PATCH /api/admin/products/[id]`
 * Body (tous champs optionnels) : `{ nameFr?, nameEn?, descriptionFr?, descriptionEn?, status?, collectionSlugs?, images? }`
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminProductDetailDTO`.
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
      return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
    }

    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const product = await updateProduct(id, parsed.data);
    refreshCatalogCache();
    return NextResponse.json(product, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * `DELETE /api/admin/products/[id]`
 *
 * Archive le produit (soft-delete : `status = ARCHIVED`, disparaît du
 * catalogue public, historique de commandes conservé intact — jamais de
 * suppression physique d'un produit déjà commandé, `OrderItem.variantId`
 * dépend de `ProductVariant` en `onDelete: Restrict`).
 *
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminProductDetailDTO` (statut ARCHIVED).
 * Erreurs : 401, 403, 404.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  try {
    await requireAdmin();
    const product = await archiveProduct(id);
    refreshCatalogCache();
    return NextResponse.json(product, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
