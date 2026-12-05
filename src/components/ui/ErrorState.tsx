/** État d'erreur générique réutilisable — jamais de code technique brut affiché. */
export function ErrorState({
  title,
  onRetry,
  retryLabel,
}: {
  title: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <p className="font-heading text-lg font-semibold uppercase">{title}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="font-heading border-border hover:bg-surface-alt border px-6 py-3 text-sm font-semibold tracking-wide uppercase transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
