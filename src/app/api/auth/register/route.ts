import { NextResponse } from "next/server";
import { z } from "zod";
import { registerCustomer } from "@/server/services/account";
import { toErrorResponse } from "@/server/http/error-response";

const registerSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(120),
});

/**
 * `POST /api/auth/register`
 *
 * Crée un compte client (role CUSTOMER uniquement). Body :
 * `{ "email": string, "password": string, "name": string }`.
 *
 * Ne connecte PAS automatiquement l'utilisateur — le frontend doit
 * enchaîner avec `signIn("credentials", { email, password })` juste après
 * un succès (voir justification dans src/server/services/account.ts).
 *
 * Réponse 201 : `PublicUserDTO` (jamais `passwordHash`).
 * Erreurs : 400 (validation — email invalide, mot de passe trop faible),
 * 409 (email déjà utilisé — message explicite, voir docs/ux/06-compte-client.md).
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const user = await registerCustomer(parsed.data);
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
