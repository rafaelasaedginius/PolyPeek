import type { MeshStatistics, ModelMetadata } from '../core';
import { useAppStore } from '../state';
import { TransformSection } from './TransformSection';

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

function formatCount(value: number | null): string {
  if (value === null) {
    return 'N/A';
  }
  return value.toLocaleString('en-US');
}

function formatDimension(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  if (Math.abs(value) >= 100) {
    return value.toFixed(1);
  }
  if (Math.abs(value) >= 1) {
    return value.toFixed(2);
  }
  return value.toFixed(3);
}

function hasAnyMetadata(metadata: ModelMetadata): boolean {
  return (
    metadata.generator !== null ||
    metadata.version !== null ||
    metadata.upAxis !== null ||
    metadata.units !== null
  );
}

interface MetricTileProps {
  label: string;
  value: number | null;
}

function MetricTile({ label, value }: MetricTileProps) {
  const isUnavailable = value === null;
  return (
    <div className="rounded-lg border border-border-subtle/80 bg-canvas/55 px-2.5 py-2">
      <dt className="text-[11px] text-ink-subtle">{label}</dt>
      <dd
        className={`mt-0.5 font-mono text-sm font-medium tabular-nums ${
          isUnavailable ? 'text-ink-subtle' : 'text-ink'
        }`}
      >
        {formatCount(value)}
      </dd>
    </div>
  );
}

function GeometrySection({
  statistics,
  isAnalyzing,
}: {
  statistics: MeshStatistics | null;
  isAnalyzing: boolean;
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          Geometry
        </h3>
        {isAnalyzing ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-accent">
            <span
              className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-accent/30 border-t-accent"
              aria-hidden="true"
            />
            <span>Analyzing</span>
          </span>
        ) : null}
      </div>

      {statistics ? (
        <dl className="grid grid-cols-2 gap-2">
          <MetricTile label="Meshes" value={statistics.meshCount} />
          <MetricTile label="Vertices" value={statistics.vertexCount} />
          <MetricTile label="Edges" value={statistics.edgeCount} />
          <MetricTile label="Triangles" value={statistics.triangleCount} />
          <MetricTile label="Quads" value={statistics.quadCount} />
          <MetricTile label="N-gons" value={statistics.ngonCount} />
        </dl>
      ) : (
        <div className="rounded-xl border border-border-subtle bg-surface-raised/50 px-3 py-4 text-center text-xs text-ink-subtle">
          {isAnalyzing ? 'Computing mesh statistics...' : 'Geometry stats unavailable.'}
        </div>
      )}
    </section>
  );
}

function DimensionsSection({
  statistics,
  units,
}: {
  statistics: MeshStatistics;
  units: string | null;
}) {
  const { width, height, depth } = statistics.boundingBox;
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          Bounding Box
        </h3>
        {units ? (
          <span className="rounded bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
            {units}
          </span>
        ) : null}
      </div>

      <dl className="grid grid-cols-3 gap-2">
        <div className="rounded-lg border border-border-subtle/80 bg-canvas/55 px-2.5 py-2">
          <dt className="text-[11px] text-ink-subtle">Width (X)</dt>
          <dd className="mt-0.5 font-mono text-xs font-medium text-ink tabular-nums">
            {formatDimension(width)}
          </dd>
        </div>
        <div className="rounded-lg border border-border-subtle/80 bg-canvas/55 px-2.5 py-2">
          <dt className="text-[11px] text-ink-subtle">Depth (Y)</dt>
          <dd className="mt-0.5 font-mono text-xs font-medium text-ink tabular-nums">
            {formatDimension(depth)}
          </dd>
        </div>
        <div className="rounded-lg border border-border-subtle/80 bg-canvas/55 px-2.5 py-2">
          <dt className="text-[11px] text-ink-subtle">Height (Z)</dt>
          <dd className="mt-0.5 font-mono text-xs font-medium text-ink tabular-nums">
            {formatDimension(height)}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function AssetsSection({ statistics }: { statistics: MeshStatistics }) {
  return (
    <section className="space-y-2.5">
      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
        Scene Assets
      </h3>

      <dl className="space-y-2 rounded-xl border border-border-subtle bg-surface-raised/70 p-3 text-xs">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-muted">Materials</dt>
          <dd className="font-mono font-medium text-ink tabular-nums">
            {formatCount(statistics.materialCount)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-muted">Animations</dt>
          <dd className="font-mono font-medium text-ink tabular-nums">
            {formatCount(statistics.animationCount)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-muted">Bones</dt>
          <dd className="font-mono font-medium text-ink tabular-nums">
            {formatCount(statistics.boneCount)}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3 pt-1">
          <dt className="shrink-0 text-ink-muted">UV Sets</dt>
          <dd className="flex flex-wrap justify-end gap-1">
            {statistics.uvSets.length > 0 ? (
              statistics.uvSets.map((uvSet) => (
                <span
                  key={uvSet}
                  className="rounded border border-border-strong/70 bg-canvas/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent"
                >
                  {uvSet}
                </span>
              ))
            ) : (
              <span className="text-ink-subtle">None</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="rounded-xl border border-border-subtle bg-surface-raised/70 p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-ink-muted">Textures</span>
          <span className="font-mono text-[11px] font-medium text-ink tabular-nums">
            {statistics.textures.length}
          </span>
        </div>

        {statistics.textures.length > 0 ? (
          <ul className="mt-2 space-y-1.5 border-t border-border-subtle/70 pt-2">
            {statistics.textures.map((texture, index) => (
              <li
                key={`${texture.name}-${index}`}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <span className="truncate text-ink" title={texture.name}>
                  {texture.name}
                </span>
                <span className="shrink-0 font-mono text-ink-muted tabular-nums">
                  {texture.width !== null && texture.height !== null
                    ? `${texture.width} × ${texture.height}`
                    : '—'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-[11px] text-ink-subtle">No textures loaded.</p>
        )}
      </div>
    </section>
  );
}

function MetadataSection({ metadata }: { metadata: ModelMetadata }) {
  return (
    <section className="space-y-2.5">
      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
        Metadata
      </h3>

      {hasAnyMetadata(metadata) ? (
        <dl className="space-y-2 rounded-xl border border-border-subtle bg-surface-raised/70 p-3 text-xs">
          <div className="flex items-center justify-between gap-3">
            <dt className="shrink-0 text-ink-muted">Generator</dt>
            <dd
              className="truncate text-right font-medium text-ink"
              title={metadata.generator ?? undefined}
            >
              {metadata.generator ?? '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="shrink-0 text-ink-muted">Version</dt>
            <dd className="font-mono font-medium text-ink">{metadata.version ?? '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="shrink-0 text-ink-muted">Up Axis</dt>
            <dd className="font-mono font-medium text-ink">{metadata.upAxis ?? '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="shrink-0 text-ink-muted">Units</dt>
            <dd className="font-mono font-medium text-ink">{metadata.units ?? '—'}</dd>
          </div>
        </dl>
      ) : (
        <div className="rounded-xl border border-border-subtle bg-surface-raised/50 p-3 text-xs text-ink-subtle">
          No embedded metadata found.
        </div>
      )}
    </section>
  );
}

export function SidePanel() {
  const isPanelOpen = useAppStore((state) => state.isPanelOpen);
  const setPanelOpen = useAppStore((state) => state.setPanelOpen);
  const document = useAppStore((state) => state.document);
  const statistics = useAppStore((state) => state.statistics);
  const isAnalyzing = useAppStore((state) => state.isAnalyzing);
  const clearModel = useAppStore((state) => state.clearModel);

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
                onClick={clearModel}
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
            <div className="space-y-5">
              <section className="space-y-2.5">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                  File
                </h3>
                <dl className="space-y-2 rounded-xl border border-border-subtle bg-surface-raised/70 p-3 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="shrink-0 text-ink-muted">Name</dt>
                    <dd
                      className="truncate font-medium text-ink"
                      title={document.file.name}
                    >
                      {document.file.name}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="shrink-0 text-ink-muted">Format</dt>
                    <dd className="font-mono font-medium uppercase text-accent">
                      {document.file.format}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="shrink-0 text-ink-muted">Size</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {formatBytes(document.file.sizeBytes)}
                    </dd>
                  </div>
                </dl>
              </section>

              <TransformSection />

              <GeometrySection statistics={statistics} isAnalyzing={isAnalyzing} />

              {statistics ? (
                <>
                  <DimensionsSection
                    statistics={statistics}
                    units={document.metadata.units}
                  />
                  <AssetsSection statistics={statistics} />
                </>
              ) : null}

              <MetadataSection metadata={document.metadata} />
            </div>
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
