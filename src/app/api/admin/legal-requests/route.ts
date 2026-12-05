import { z } from "zod";
import { requireAdmin } from "@/server/http/guards";
import { prisma } from "@/lib/prisma";
import { acknowledgeRequest } from "@/server/services/legal-requests";
import { toErrorResponse } from "@/server/http/error-response";
export async function POST(request: Request) {
  try {
    await requireAdmin();
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin)
      return Response.json({ error: "Origine refusée." }, { status: 403 });
    const body = z
      .object({
        id: z.string().uuid(),
        action: z.enum(["acknowledge", "close", "reopen"]),
      })
      .safeParse(await request.json().catch(() => null));
    if (!body.success)
      return Response.json({ error: "Requête invalide." }, { status: 400 });
    const { id, action } = body.data;
    if (action === "acknowledge") {
      if (!(await acknowledgeRequest(id)))
        return Response.json(
          { error: "E-mail non envoyé. Vérifiez le transport et réessayez." },
          { status: 503 },
        );
    } else
      await prisma.customerRequest.update({
        where: { id },
        data: { closedAt: action === "close" ? new Date() : null },
      });
    return Response.json({ ok: true });
  } catch (e) {
    return toErrorResponse(e);
  }
}
