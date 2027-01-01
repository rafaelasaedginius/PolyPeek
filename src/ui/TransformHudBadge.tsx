import type { TransformAxisLock, TransformMode } from '../core';
import { useAppStore } from '../state';

const MODE_LABELS: Record<Exclude<TransformMode, 'off'>, { name: string; key: string }> = {
  translate: { name: 'Move', key: 'G' },
  scale: { name: 'Scale', key: 'S' },
  rotate: { name: 'Rotate', key: 'R' },
};

const AXIS_BUTTONS: { value: TransformAxisLock; label: string; activeClass: string }[] = [
  { value: 'all', label: 'All', activeClass: 'border-accent/70 bg-accent/20 text-accent' },
  { value: 'x', label: 'X', activeClass: 'border-[#e05d5d]/80 bg-[#e05d5d]/25 text-[#f7a1a1]' },
  { value: 'y', label: 'Y', activeClass: 'border-[#5cb88a]/80 bg-[#5cb88a]/25 text-[#8ce0b5]' },
  { value: 'z', label: 'Z', activeClass: 'border-[#579eba]/80 bg-[#579eba]/25 text-[#90cee4]' },
];

export function TransformHudBadge() {
  const document = useAppStore((state) => state.document);
  const transformMode = useAppStore((state) => state.transformMode);
  const transformAxisLock = useAppStore((state) => state.transformAxisLock);
  const isModalTransform = useAppStore((state) => state.isModalTransform);
  const setTransformAxisLock = useAppStore((state) => state.setTransformAxisLock);
  const cancelModalTransform = useAppStore((state) => state.cancelModalTransform);

  if (!document || transformMode === 'off') {
    return null;
  }

  const modeMeta = MODE_LABELS[transformMode];
  const hint = isModalTransform
    ? 'Move mouse · Click/Enter apply · Right-Click/Esc cancel'
    : 'Press X/Y/Z to lock axis · Esc exit';

  return (
    <div className="pointer-events-none absolute top-3 left-3 z-20 flex max-w-[calc(100%-8.5rem)] items-center">
      <div
        role="status"
        className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-border-strong bg-surface/92 px-3 py-1.5 text-xs shadow-lg backdrop-blur-md"
      >
        <span className="font-medium text-ink">
          {modeMeta.name}
          {transformAxisLock !== 'all'
            ? ` (${modeMeta.key}${transformAxisLock.toUpperCase()})`
            : ` (${modeMeta.key})`}
        </span>

        <div className="flex items-center gap-1" role="group" aria-label="Axis snap lock">
          {AXIS_BUTTONS.map((axis) => {
            const active = transformAxisLock === axis.value;
            return (
              <button
                key={axis.value}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setTransformAxisLock(active && axis.value !== 'all' ? 'all' : axis.value)
                }
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                  active
                    ? axis.activeClass
                    : 'border-border-subtle bg-canvas/60 text-ink-muted hover:border-border-strong hover:text-ink'
                }`}
              >
                {axis.label}
              </button>
            );
          })}
        </div>

        <span className="hidden font-mono text-[10px] text-ink-subtle md:inline">{hint}</span>

        <button
          type="button"
          onClick={cancelModalTransform}
          className="rounded px-1.5 py-0.5 text-[11px] text-ink-muted transition hover:bg-surface-raised hover:text-ink"
        >
          Esc
        </button>
      </div>
    </div>
  );
}
