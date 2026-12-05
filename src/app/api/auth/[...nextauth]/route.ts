import { handlers } from "@/auth";

/**
 * Monte toutes les routes Auth.js standard, en particulier :
 * - `POST /api/auth/callback/credentials` — connexion (Credentials provider).
 * - `POST /api/auth/signout` — déconnexion (invalide le cookie de session JWT).
 * - `GET /api/auth/session` — session courante (utilisée par le frontend Phase 6).
 *
 * Aucune logique métier ici : toute la configuration vit dans `src/auth.ts`.
 */
export const { GET, POST } = handlers;
