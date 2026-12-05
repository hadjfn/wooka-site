import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { withdrawalSchema, withdrawalReceipt } from "@/lib/legal/request";
import { legalConfig } from "@/lib/legal/config";
import { acknowledgeRequest } from "@/server/services/legal-requests";
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return Response.json(
      { error: "Origine refusée." },
      { status: 403, headers },
    );
  try {
    const raw = await request.text();
    if (raw.length > 10000)
      return Response.json(
        { error: "Déclaration trop longue." },
        { status: 413, headers },
      );
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return Response.json(
        { error: "Format invalide." },
        { status: 400, headers },
      );
    }
    const result = withdrawalSchema.safeParse(body);
    if (!result.success)
      return Response.json(
        {
          error:
            "Vérifiez les champs obligatoires et confirmez votre rétractation.",
        },
        { status: 400, headers },
      );
    const data = result.data;
    let row = await prisma.customerRequest.findUnique({
      where: { requestKey: data.requestKey },
    });
    if (
      row &&
      (row.email !== data.email ||
        row.name !== data.name ||
        row.reference !== data.reference ||
        row.message !== data.message)
    )
      return Response.json(
        {
          error:
            "La déclaration a changé. Rechargez la page pour en créer une nouvelle.",
        },
        { status: 409, headers },
      );
    if (!row) {
      const recent = await prisma.customerRequest.count({
        where: {
          email: data.email,
          receivedAt: { gte: new Date(Date.now() - 3600000) },
        },
      });
      if (recent >= 10)
        return Response.json(
          {
            error: `Trop de demandes rapprochées. Vous pouvez aussi notifier votre rétractation à ${legalConfig().email}.`,
          },
          { status: 429, headers },
        );
      const id = randomUUID(),
        receivedAt = new Date();
      row = await prisma.customerRequest.upsert({
        where: { requestKey: data.requestKey },
        update: {},
        create: {
          id,
          requestKey: data.requestKey,
          kind: "WITHDRAWAL",
          name: data.name,
          email: data.email,
          reference: data.reference,
          message: data.message,
          receivedAt,
          receiptText: withdrawalReceipt(data, id, receivedAt),
        },
      });
      if (
        row.email !== data.email ||
        row.name !== data.name ||
        row.reference !== data.reference ||
        row.message !== data.message
      )
        return Response.json(
          { error: "Déclaration déjà enregistrée avec un autre contenu." },
          { status: 409, headers },
        );
    }
    // The receipt is durable in the database even if email delivery is temporarily unavailable.
    const emailSent = await acknowledgeRequest(row.id).catch(() => false);
    return Response.json(
      {
        id: row.id,
        receivedAt: row.receivedAt,
        receipt: row.receiptText,
        emailSent,
      },
      { status: 201, headers },
    );
  } catch {
    return Response.json(
      {
        error: `Enregistrement indisponible. Envoyez votre déclaration à ${legalConfig().email} pour notifier votre rétractation sans attendre.`,
      },
      { status: 503, headers },
    );
  }
}
