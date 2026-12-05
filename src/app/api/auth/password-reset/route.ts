import { z } from "zod";
import {
  requestPasswordReset,
  resetPassword,
} from "@/server/services/password-reset";
import { toErrorResponse } from "@/server/http/error-response";
const requestSchema = z.object({
  email: z.string().trim().email().max(254),
  locale: z.enum(["fr", "en"]).default("fr"),
});
const resetSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(8).max(72),
});
async function bodyOf(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return null;
  const raw = await request.text();
  if (raw.length > 4096) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await bodyOf(request));
  if (!parsed.success)
    return Response.json({ error: "Demande invalide." }, { status: 400 });
  try {
    await requestPasswordReset(parsed.data.email, parsed.data.locale);
  } catch {
    console.error("[password-reset] Request could not be processed");
  }
  // Same response for unknown accounts and mail errors: never disclose account existence.
  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function PATCH(request: Request) {
  const parsed = resetSchema.safeParse(await bodyOf(request));
  if (!parsed.success)
    return Response.json(
      { error: "Lien ou mot de passe invalide." },
      { status: 400 },
    );
  try {
    await resetPassword(parsed.data.token, parsed.data.password);
    return Response.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
