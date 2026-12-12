import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/http/guards";
import { toErrorResponse } from "@/server/http/error-response";
import { refreshCatalogCache } from "@/server/services/catalog-cache";
import { reserveMissingOrderStock } from "@/server/services/admin-order-stock";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdmin();
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin)
      return NextResponse.json({ error: "Origine refusée." }, { status: 403 });
    const { id } = await params;
    const result = await reserveMissingOrderStock(id, admin.id);
    refreshCatalogCache();
    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
