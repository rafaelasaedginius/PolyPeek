import type { DisplayMode } from '../core';
import { useAppStore } from '../state';

const DISPLAY_MODES: { value: DisplayMode; label: string }[] = [
  { value: 'material', label: 'Material' },
  { value: 'solid', label: 'Solid' },
  { value: 'wireframe', label: 'Wireframe' },
  { value: 'topology', label: 'Topology' },
];

export function Toolbar() {
  const document = useAppStore((state) => state.document);
  const displayMode = useAppStore((state) => state.displayMode);
  const setDisplayMode = useAppStore((state) => state.setDisplayMode);
  const isGridVisible = useAppStore((state) => state.isGridVisible);
  const toggleGrid = useAppStore((state) => state.toggleGrid);
  const isAutoRotate = useAppStore((state) => state.isAutoRotate);
  const toggleAutoRotate = useAppStore((state) => state.toggleAutoRotate);
  const autoRotateSpeed = useAppStore((state) => state.autoRotateSpeed);
  const setAutoRotateSpeed = useAppStore((state) => state.setAutoRotateSpeed);
  const requestCameraReset = useAppStore((state) => state.requestCameraReset);

  const hasModel = document !== null;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-3">
      <div
        role="toolbar"
        aria-label="Viewport controls"
        className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border-subtle bg-surface/90 p-1.5 shadow-2xl backdrop-blur-md"
      >
        <div className="flex items-center gap-0.5" role="group" aria-label="Display mode">
          {DISPLAY_MODES.map((mode) => {
            const isActive = displayMode === mode.value;
            return (
              <button
                key={mode.value}
                type="button"
                disabled={!hasModel}
                aria-pressed={isActive}
                onClick={() => setDisplayMode(mode.value)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40 ${
                  isActive && hasModel
                    ? 'bg-accent font-semibold text-accent-ink'
                    : 'text-ink-muted hover:bg-surface-raised hover:text-ink'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        <div className="mx-1 h-5 w-px shrink-0 bg-border-subtle" aria-hidden="true" />

        <div className="flex items-center gap-0.5" role="group" aria-label="Scene toggles">
          <button
            type="button"
            aria-pressed={isGridVisible}
            onClick={toggleGrid}
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              isGridVisible
                ? 'bg-surface-raised text-ink'
                : 'text-ink-subtle hover:bg-surface-raised hover:text-ink-muted'
            }`}
          >
            Grid
          </button>

          <button
            type="button"
            disabled={!hasModel}
            aria-pressed={isAutoRotate}
            onClick={toggleAutoRotate}
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40 ${
              isAutoRotate && hasModel
                ? 'bg-surface-raised text-ink'
                : 'text-ink-subtle hover:bg-surface-raised hover:text-ink-muted'
            }`}
          >
            Auto Rotate
          </button>

          {isAutoRotate && hasModel ? (
            <div className="ml-0.5 flex items-center gap-1.5 rounded-lg border border-border-subtle bg-canvas/75 px-2 py-1">
              <input
                type="range"
                min={0.5}
                max={5}
                step={0.5}
                value={autoRotateSpeed}
                aria-label="Auto rotate speed"
                onChange={(event) => setAutoRotateSpeed(Number(event.target.value))}
                className="h-1 w-16 cursor-pointer accent-accent"
              />
              <span className="w-8 text-right font-mono text-[11px] text-ink-muted">
                {autoRotateSpeed.toFixed(1)}x
              </span>
            </div>
          ) : null}

          <button
            type="button"
            disabled={!hasModel}
            onClick={requestCameraReset}
            title="Reset camera framing"
            aria-label="Reset camera"
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted transition hover:bg-surface-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="h-3.5 w-3.5"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>Reset View</span>
          </button>
        </div>
      </div>
    </div>
  );
}
