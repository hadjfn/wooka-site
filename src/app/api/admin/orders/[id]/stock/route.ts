import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/http/guards";
import { toErrorResponse } from "@/server/http/error-response";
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
    return NextResponse.json(await reserveMissingOrderStock(id, admin.id));
  } catch (error) {
    return toErrorResponse(error);
  }
}
