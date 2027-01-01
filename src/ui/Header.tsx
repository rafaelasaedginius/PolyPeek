import { useAppStore } from '../state';
import { SampleModelMenu } from './SampleModelMenu';

interface HeaderProps {
  onPickFiles: () => void;
}

export function Header({ onPickFiles }: HeaderProps) {
  const document = useAppStore((state) => state.document);
  const isPanelOpen = useAppStore((state) => state.isPanelOpen);
  const togglePanel = useAppStore((state) => state.togglePanel);
  const resetSession = useAppStore((state) => state.resetSession);

  return (
    <header className="relative z-40 flex h-15 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-surface/95 px-4 backdrop-blur sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={resetSession}
          aria-label="Back to PolyPeek home"
          className="flex min-w-0 items-center gap-2.5 rounded-lg py-1 pr-1.5 text-left transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent/40 bg-accent/15 text-accent">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
              <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" />
            </svg>
          </div>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <span className="font-display text-lg font-normal tracking-wider text-ink">
              PolyPeek
            </span>
            <span className="hidden text-xs text-ink-subtle sm:inline">Drop, spin, inspect.</span>
          </div>
        </button>
      </div>

      {document ? (
        <div className="hidden min-w-0 items-center gap-2 rounded-md border border-border-subtle bg-surface-raised px-2.5 py-1 text-xs md:flex">
          <span className="truncate font-medium text-ink">{document.file.name}</span>
          <span className="shrink-0 rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-accent">
            {document.file.format}
          </span>
        </div>
      ) : null}

      <div className="flex shrink-0 items-center gap-2">
        <SampleModelMenu label="Samples" variant="header" align="right" />

        <button
          type="button"
          onClick={onPickFiles}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-surface-raised px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent/50 hover:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className="h-3.5 w-3.5 text-accent"
            aria-hidden="true"
          >
            <path d="M12 16V4m0 0-4 4m4-4 4 4" />
            <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
          <span>Open Files</span>
        </button>

        <button
          type="button"
          onClick={togglePanel}
          aria-expanded={isPanelOpen}
          aria-label={isPanelOpen ? 'Collapse inspector panel' : 'Expand inspector panel'}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            isPanelOpen
              ? 'border-accent/45 bg-accent/15 text-accent'
              : 'border-border-subtle bg-surface-raised text-ink-muted hover:border-border-strong hover:text-ink'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className="h-3.5 w-3.5"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M15 4v16" />
          </svg>
          <span className="hidden sm:inline">Inspector</span>
        </button>
      </div>
    </header>
  );
}
