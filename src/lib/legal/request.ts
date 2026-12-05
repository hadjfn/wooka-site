import { z } from "zod";
import { legalConfig } from "./config";
export const withdrawalSchema = z.object({
  requestKey: z.string().uuid(),
  name: z.string().trim().min(2).max(160),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  reference: z.string().trim().min(3).max(500),
  message: z.string().trim().max(2000).default(""),
  confirmed: z.literal(true),
  website: z.string().max(0).optional(),
});
export function withdrawalReceipt(
  data: { name: string; email: string; reference: string; message: string },
  id: string,
  receivedAt: Date,
) {
  const { email } = legalConfig();
  return `WOOKA SHOP — ACCUSÉ DE RÉCEPTION DE RÉTRACTATION\nRéférence de la déclaration : ${id}\nDate et heure de réception : ${receivedAt.toISOString()} (UTC)\n\nNom et prénom : ${data.name}\nCourriel pour l’accusé de réception : ${data.email}\nContrat / commande concerné : ${data.reference}\n\nDéclaration : Je vous notifie ma décision de me rétracter du contrat indiqué ci-dessus.\nPrécisions du consommateur : ${data.message || "Aucune"}\n\nVotre déclaration a été enregistrée. Cet accusé atteste de sa réception, sans préjuger de l’applicabilité du droit de rétractation. Aucun motif ni connexion à un compte n’est exigé. Conservez ce document. Les modalités de renvoi et remboursement figurent dans les CGV. Contact : ${email}.\n`;
}
export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
