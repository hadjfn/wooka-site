/**
 * Logger minimal côté serveur.
 *
 * Volontairement pas de dépendance externe (pino/winston) à ce stade du
 * projet — juste un point d'indirection unique pour éviter les
 * `console.log` bruts dispersés dans le code, et pouvoir brancher un vrai
 * agrégateur de logs plus tard sans toucher aux appelants.
 *
 * Ne JAMAIS logger de secret (clé Stripe, mot de passe, token de session...).
 */
export const logger = {
  info(message: string, meta?: Record<string, unknown>): void {
    console.info(`[wooka] ${message}`, meta ?? "");
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    console.warn(`[wooka] ${message}`, meta ?? "");
  },
  error(message: string, meta?: Record<string, unknown>): void {
    console.error(`[wooka] ${message}`, meta ?? "");
  },
};
