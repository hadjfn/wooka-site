import { prisma } from "@/lib/prisma";
import { sendEmail } from "./mailer";
import { escapeHtml } from "@/lib/legal/request";
export async function acknowledgeRequest(id: string) {
  const row = await prisma.customerRequest.findUniqueOrThrow({ where: { id } });
  if (row.acknowledgedAt) return true;
  const sent = await sendEmail({
    to: row.email,
    subject: `Wooka — accusé de réception ${row.id}`,
    text: row.receiptText,
    html: `<pre style="white-space:pre-wrap;font-family:sans-serif">${escapeHtml(row.receiptText)}</pre>`,
    idempotencyKey: `request-${row.id}`,
  });
  if (sent)
    await prisma.customerRequest.update({
      where: { id },
      data: { acknowledgedAt: new Date() },
    });
  return sent;
}
