/**
 * Normalise un email avant toute comparaison/stockage : trim + lowercase.
 * Évite qu'un même utilisateur puisse créer deux comptes distincts
 * ("Jean@Mail.com" vs "jean@mail.com") ou que la casse fasse échouer une
 * connexion légitime.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
