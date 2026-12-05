/** Accepte seulement un chemin local absolu, jamais une URL externe ou ambiguë. */
export function safeAccountRedirect(value?: string): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f]/.test(value)
  )
    return "/compte";
  return value;
}
