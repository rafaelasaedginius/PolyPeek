import { useAppStore } from '../state';

export function StatusBanners() {
  const status = useAppStore((state) => state.status);
  const error = useAppStore((state) => state.error);
  const warnings = useAppStore((state) => state.warnings);
  const dismissError = useAppStore((state) => state.dismissError);
  const dismissWarning = useAppStore((state) => state.dismissWarning);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex flex-col items-center gap-2 px-3">
      {status === 'loading' ? (
        <div
          role="status"
          className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-accent/35 bg-surface/95 px-4 py-2 text-xs font-medium text-ink shadow-lg backdrop-blur-md"
        >
          <span
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent/30 border-t-accent"
            aria-hidden="true"
          />
          <span>Loading model...</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="pointer-events-auto flex w-full max-w-lg items-start justify-between gap-3 rounded-xl border border-danger/40 bg-red-950/90 px-3.5 py-2.5 text-xs text-red-100 shadow-lg backdrop-blur-md"
        >
          <span className="leading-relaxed">{error}</span>
          <button
            type="button"
            onClick={dismissError}
            aria-label="Dismiss error"
            className="shrink-0 rounded p-0.5 text-red-300 transition hover:bg-red-500/20 hover:text-red-100"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-3.5 w-3.5"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      ) : null}

      {warnings.map((warning, index) => (
        <div
          key={`${warning}-${index}`}
          role="status"
          className="pointer-events-auto flex w-full max-w-lg items-start justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/90 px-3.5 py-2.5 text-xs text-amber-100 shadow-lg backdrop-blur-md"
        >
          <span className="leading-relaxed">{warning}</span>
          <button
            type="button"
            onClick={() => dismissWarning(index)}
            aria-label="Dismiss warning"
            className="shrink-0 rounded p-0.5 text-amber-300 transition hover:bg-amber-500/20 hover:text-amber-100"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-3.5 w-3.5"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
