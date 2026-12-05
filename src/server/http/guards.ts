import { auth } from "@/auth";
import { ForbiddenError, UnauthorizedError } from "@/server/errors";
import type { Role } from "@prisma/client";

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
}

/** Lève `UnauthorizedError` (401) si aucune session valide. */
export async function requireUser(): Promise<AuthenticatedUser> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new UnauthorizedError("Authentification requise.");
  }
  return { id: session.user.id, email: session.user.email ?? "", role: session.user.role };
}

/**
 * Lève `UnauthorizedError` (401) si non connecté, `ForbiddenError` (403) si
 * connecté mais pas ADMIN. À appeler en tout premier dans CHAQUE handler
 * back-office (jamais de simple masquage frontend) — voir
 * docs/ux/07-back-office-admin.md : "Toutes les routes admin protégées par
 * un contrôle de rôle serveur".
 */
export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") {
    throw new ForbiddenError("Accès réservé aux administrateurs.");
  }
  return user;
}
