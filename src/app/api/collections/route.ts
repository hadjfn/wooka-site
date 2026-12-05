import { NextResponse } from "next/server";
import { listCollections } from "@/server/services/catalog";
import { resolveLocaleFromSearchParams } from "@/server/http/locale";

/** `GET /api/collections?locale=` — lecture publique, non paginée (peu de collections). */
export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const locale = resolveLocaleFromSearchParams(searchParams);

  const collections = await listCollections(locale);
  return NextResponse.json({ items: collections }, { status: 200 });
}
