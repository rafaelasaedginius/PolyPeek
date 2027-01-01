import type { TransformMode } from '../core';
import { useAppStore } from '../state';

interface ToolItem {
  mode: TransformMode;
  label: string;
  shortcut: string;
}

const TOOL_ITEMS: ToolItem[] = [
  { mode: 'off', label: 'Select / Inspect', shortcut: 'Esc' },
  { mode: 'translate', label: 'Move', shortcut: 'G' },
  { mode: 'scale', label: 'Scale', shortcut: 'S' },
  { mode: 'rotate', label: 'Rotate', shortcut: 'R' },
];

function ToolIcon({ mode }: { mode: TransformMode }) {
  if (mode === 'off') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4.5 w-4.5"
        aria-hidden="true"
      >
        <path d="M5 3.5 18.5 12l-6.2 1.7L9.5 19.5 5 3.5Z" />
      </svg>
    );
  }

  if (mode === 'translate') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4.5 w-4.5"
        aria-hidden="true"
      >
        <path d="M12 3v18M3 12h18" />
        <path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />
      </svg>
    );
  }

  if (mode === 'scale') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4.5 w-4.5"
        aria-hidden="true"
      >
        <rect x="4" y="12" width="8" height="8" rx="1" />
        <path d="M4 9V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4" />
        <path d="m11 13 6-6M13 7h4v4" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4.5 w-4.5"
      aria-hidden="true"
    >
      <path d="M4.5 11a7.5 7.5 0 0 1 13.4-4.6" />
      <path d="M18 3.5v3.8h-3.8" />
      <path d="M19.5 13a7.5 7.5 0 0 1-13.4 4.6" />
      <path d="M6 20.5v-3.8h3.8" />
    </svg>
  );
}

export function LeftToolRail() {
  const document = useAppStore((state) => state.document);
  const transformMode = useAppStore((state) => state.transformMode);
  const setTransformMode = useAppStore((state) => state.setTransformMode);
  const undoCount = useAppStore((state) => state.transformHistory.length);
  const redoCount = useAppStore((state) => state.transformFuture.length);
  const undoTransform = useAppStore((state) => state.undoTransform);
  const redoTransform = useAppStore((state) => state.redoTransform);

  if (!document) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute top-1/2 left-3 z-20 -translate-y-1/2">
      <div
        role="toolbar"
        aria-orientation="vertical"
        aria-label="Transform tools"
        className="pointer-events-auto flex flex-col items-center gap-1 rounded-xl border border-border-subtle bg-surface/92 p-1.5 shadow-2xl backdrop-blur-md"
      >
        {TOOL_ITEMS.map((item) => {
          const isActive = transformMode === item.mode;
          return (
            <button
              key={item.mode}
              type="button"
              aria-label={`${item.label} (${item.shortcut})`}
              aria-pressed={isActive}
              title={`${item.label} (${item.shortcut})`}
              onClick={() => setTransformMode(item.mode)}
              className={`group relative flex h-10 w-10 items-center justify-center rounded-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                isActive
                  ? 'bg-accent text-accent-ink shadow-sm shadow-accent/30'
                  : 'text-ink-muted hover:bg-surface-raised hover:text-ink'
              }`}
            >
              <ToolIcon mode={item.mode} />
              {item.mode !== 'off' ? (
                <span
                  className={`pointer-events-none absolute right-0.5 bottom-0.5 font-mono text-[8px] font-bold leading-none ${
                    isActive ? 'text-accent-ink/80' : 'text-ink-subtle group-hover:text-ink-muted'
                  }`}
                >
                  {item.shortcut}
                </span>
              ) : null}
            </button>
          );
        })}

        <div className="my-0.5 h-px w-6 bg-border-subtle" aria-hidden="true" />

        <button
          type="button"
          disabled={undoCount === 0}
          aria-label="Undo transform (Ctrl+Z)"
          title={`Undo (Ctrl+Z) · ${undoCount}/20`}
          onClick={undoTransform}
          className="flex h-9 w-10 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-35"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M9 14 4 9l5-5" />
            <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
          </svg>
        </button>

        <button
          type="button"
          disabled={redoCount === 0}
          aria-label="Redo transform (Ctrl+Shift+Z)"
          title={`Redo (Ctrl+Shift+Z) · ${redoCount}`}
          onClick={redoTransform}
          className="flex h-9 w-10 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-35"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m15 14 5-5-5-5" />
            <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
          </svg>
        </button>
      </div>
    </div>
  );
}
