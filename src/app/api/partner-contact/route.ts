import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { legalConfig } from "@/lib/legal/config";
import { randomUUID } from "node:crypto";

const partnerContactSchema = z.object({
  companyName: z.string().trim().min(1).max(3000),
  contactName: z.string().trim().min(1).max(3000),
  email: z.string().trim().email().max(254),
  phone: z.string().max(200).optional(),
  partnershipType: z.enum(["sponsoring", "supply", "event", "other"]),
  message: z.string().trim().min(1).max(3000),
});

export async function POST(request: Request): Promise<NextResponse> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Origine refusée." }, { status: 403 });
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 12000)
      return NextResponse.json(
        { error: "Message trop long." },
        { status: 413 },
      );
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400 },
    );
  }

  const parsed = partnerContactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const data = parsed.data;
    const recent = await prisma.customerRequest.count({
      where: {
        email: data.email,
        receivedAt: { gte: new Date(Date.now() - 3600000) },
      },
    });
    if (recent >= 10)
      return NextResponse.json(
        { error: "Trop de demandes rapprochées." },
        { status: 429 },
      );
    await prisma.customerRequest.create({
      data: {
        requestKey: randomUUID(),
        kind: "PARTNER-CONTACT",
        name: data.contactName,
        email: data.email,
        reference: data.companyName || "Contact",
        message: data.message,
        receiptText: JSON.stringify(data, null, 2),
      },
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: `Enregistrement impossible. Contactez ${legalConfig().email}.` },
      { status: 503 },
    );
  }
}
