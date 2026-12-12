import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { createCollection, listCollectionsAdmin } from "@/server/services/admin-catalog";
import { toErrorResponse } from "@/server/http/error-response";
import { refreshCatalogCache } from "@/server/services/catalog-cache";

const collectionSchema = z.object({
  slug: z.string().trim().min(1).max(100),
  nameFr: z.string().trim().min(1).max(150),
  nameEn: z.string().trim().min(1).max(150),
  descriptionFr: z.string().trim().max(2000).nullable().optional(),
  descriptionEn: z.string().trim().max(2000).nullable().optional(),
});

/**
 * `GET /api/admin/collections`
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `AdminCollectionDTO[]`.
 */
export async function GET(): Promise<NextResponse> {
  try {
    await requireAdmin();
    const collections = await listCollectionsAdmin();
    return NextResponse.json(collections, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * `POST /api/admin/collections`
 * Body : `{ slug, nameFr, nameEn, descriptionFr?, descriptionEn? }`
 * Auth requise : oui, rôle ADMIN.
 * Réponse 201 : `AdminCollectionDTO`.
 * Erreurs : 400, 401, 403, 409 (slug déjà utilisé).
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    await requireAdmin();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
    }

    const parsed = collectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const collection = await createCollection(parsed.data);
    refreshCatalogCache();
    return NextResponse.json(collection, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
