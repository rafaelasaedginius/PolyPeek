import { useAppStore } from '../state';

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KiB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MiB`;
}

export function SidePanel() {
  const isPanelOpen = useAppStore((state) => state.isPanelOpen);
  const setPanelOpen = useAppStore((state) => state.setPanelOpen);
  const document = useAppStore((state) => state.document);
  const resetSession = useAppStore((state) => state.resetSession);

  if (!isPanelOpen) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        aria-label="Close inspector backdrop"
        onClick={() => setPanelOpen(false)}
        className="fixed inset-0 top-15 z-20 bg-black/55 backdrop-blur-[1px] lg:hidden"
      />
      <aside
        aria-label="Inspector"
        className="fixed top-15 right-0 bottom-0 z-30 flex w-80 max-w-[85vw] shrink-0 flex-col border-l border-border-subtle bg-surface/95 backdrop-blur-md lg:static lg:z-10 lg:w-80"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-border-subtle px-4">
          <h2 className="font-display text-sm font-normal tracking-widest text-ink-muted">
            Inspector
          </h2>
          <div className="flex items-center gap-2">
            {document ? (
              <button
                type="button"
                onClick={resetSession}
                className="rounded px-2 py-1 text-xs text-ink-muted transition hover:bg-surface-raised hover:text-ink"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Close inspector"
              className="rounded p-1 text-ink-muted transition hover:bg-surface-raised hover:text-ink lg:hidden"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {document ? (
            <section className="space-y-3">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                File
              </h3>
              <dl className="space-y-2 rounded-xl border border-border-subtle bg-surface-raised/70 p-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-muted">Name</dt>
                  <dd className="truncate font-medium text-ink">{document.file.name}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-muted">Format</dt>
                  <dd className="font-mono font-medium uppercase text-accent">
                    {document.file.format}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-muted">Size</dt>
                  <dd className="font-mono font-medium text-ink">
                    {formatBytes(document.file.sizeBytes)}
                  </dd>
                </div>
              </dl>
            </section>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <p className="text-sm font-medium text-ink">No model loaded</p>
              <p className="mt-1 text-xs text-ink-muted">
                Drop a GLB, FBX, or OBJ file to inspect its geometry, materials, and metadata.
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
