/**
 * Extrait un message d'erreur affichable depuis une réponse `/api/*`
 * en échec. Les handlers renvoient soit `{ error: string }` (erreurs
 * métier, voir `src/server/http/error-response.ts`), soit
 * `{ error: ZodFlattenedError }` (échec de validation) — on ne remonte
 * jamais un objet brut à l'écran, uniquement une chaîne.
 */
export async function extractApiErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "error" in body) {
      const error = (body as { error: unknown }).error;
      if (typeof error === "string" && error.length > 0) {
        return error;
      }
    }
  } catch {
    // Corps non-JSON ou vide : on retombe sur le message générique.
  }
  return fallback;
}
