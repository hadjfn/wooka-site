import bcrypt from "bcryptjs";

/**
 * Coût bcrypt (nombre de rounds). 12 est le compromis standard recommandé
 * en 2026 pour un hachage serveur (≈250-300ms par hash sur du matériel
 * serveur classique) : suffisamment coûteux pour ralentir une attaque par
 * force brute en cas de fuite de la base, sans dégrader l'UX de connexion.
 * Configurable via env var pour pouvoir l'augmenter dans le temps sans
 * changer le code (les hashs existants restent valides quel que soit le
 * coût utilisé pour les vérifier : bcrypt encode le coût dans le hash lui-même).
 */
const DEFAULT_BCRYPT_SALT_ROUNDS = 12;

function resolveSaltRounds(): number {
  const raw = process.env.BCRYPT_SALT_ROUNDS;
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed >= 10 && parsed <= 15 ? parsed : DEFAULT_BCRYPT_SALT_ROUNDS;
}

/** Hash un mot de passe en clair. Ne JAMAIS logger ni persister le mot de passe en clair. */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, resolveSaltRounds());
}

/** Compare un mot de passe en clair à un hash bcrypt existant. */
export async function verifyPassword(plainPassword: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * Règles de robustesse minimales appliquées à l'inscription (voir
 * `src/server/services/auth.ts`) : au moins 8 caractères, une majuscule,
 * une minuscule et un chiffre. Volontairement pas de règle sur les
 * caractères spéciaux (frein UX disproportionné par rapport au gain de
 * sécurité réel — recommandation NIST 800-63B : privilégier la longueur).
 */
export const PASSWORD_MIN_LENGTH = 8;

export function isPasswordStrongEnough(password: string): boolean {
  if (password.length < PASSWORD_MIN_LENGTH) return false;
  if (!/[a-z]/.test(password)) return false;
  if (!/[A-Z]/.test(password)) return false;
  if (!/[0-9]/.test(password)) return false;
  return true;
}
