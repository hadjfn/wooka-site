import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { createProduct, listProductsAdmin } from "@/server/services/admin-catalog";
import { toErrorResponse } from "@/server/http/error-response";
import { refreshCatalogCache } from "@/server/services/catalog-cache";

const createProductSchema = z.object({
  slug: z.string().trim().min(1).max(160),
  nameFr: z.string().trim().min(1).max(200),
  nameEn: z.string().trim().min(1).max(200),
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
 * `GET /api/admin/products?search=&status=&page=&pageSize=`
 * Auth requise : oui, rôle ADMIN.
 * Réponse 200 : `PaginatedResult<AdminProductListItemDTO>`.
 */
export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");

    const result = await listProductsAdmin({
      search: searchParams.get("search") ?? undefined,
      status: statusParam === "ACTIVE" || statusParam === "ARCHIVED" ? statusParam : undefined,
      page: searchParams.get("page") ? Number.parseInt(searchParams.get("page")!, 10) : undefined,
      pageSize: searchParams.get("pageSize")
        ? Number.parseInt(searchParams.get("pageSize")!, 10)
        : undefined,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * `POST /api/admin/products`
 * Body : `{ slug, nameFr, nameEn, descriptionFr?, descriptionEn?, status?, collectionSlugs?, images? }`
 * Auth requise : oui, rôle ADMIN.
 * Réponse 201 : `AdminProductDetailDTO`.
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

    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const product = await createProduct(parsed.data);
    refreshCatalogCache();
    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
