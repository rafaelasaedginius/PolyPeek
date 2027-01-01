import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { useAppStore } from '../state';
import { SampleModelMenu } from './SampleModelMenu';

interface DropZoneProps {
  onPickFiles: () => void;
  showEmptyCard?: boolean;
  children?: ReactNode;
}

const FORMAT_BADGES = ['GLB', 'FBX', 'OBJ'] as const;

export function DropZone({ onPickFiles, showEmptyCard = true, children }: DropZoneProps) {
  const status = useAppStore((state) => state.status);
  const document = useAppStore((state) => state.document);
  const openFiles = useAppStore((state) => state.openFiles);

  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    const droppedFiles = Array.from(event.dataTransfer.files);
    if (droppedFiles.length > 0) {
      void openFiles(droppedFiles);
    }
  };

  const shouldShowEmptyState = showEmptyCard && !document && status !== 'loading';
  const shouldShowLoadingOverlay = showEmptyCard && !document && status === 'loading';

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex h-full w-full flex-1 items-center justify-center overflow-hidden bg-[#2d3339]"
    >
      {children}

      {shouldShowLoadingOverlay ? (
        <div
          role="status"
          aria-live="polite"
          className="relative z-10 mx-4 flex w-full max-w-xs flex-col items-center rounded-2xl border border-border-strong bg-surface/92 px-6 py-7 text-center shadow-2xl backdrop-blur-md"
        >
          <span
            className="h-8 w-8 animate-spin rounded-full border-2 border-accent/25 border-t-accent"
            aria-hidden="true"
          />
          <p className="mt-4 font-display text-base font-normal tracking-wider text-ink">
            Loading 3D model...
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Parsing geometry and materials locally in your browser.
          </p>
        </div>
      ) : null}

      {shouldShowEmptyState ? (
        <div className="relative z-10 mx-4 w-full max-w-md rounded-2xl border border-border-subtle bg-surface/85 p-6 text-center shadow-2xl backdrop-blur-md sm:p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="h-6 w-6"
              aria-hidden="true"
            >
              <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
              <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" />
            </svg>
          </div>

          <h1 className="font-display text-2xl font-normal tracking-wider text-ink">
            Drop a 3D model to begin
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Drag and drop model files into the viewport, or choose multiple files with companion
            materials and textures.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            {FORMAT_BADGES.map((format) => (
              <span
                key={format}
                className="rounded-md border border-border-subtle bg-canvas px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide text-ink-muted"
              >
                {format}
              </span>
            ))}
            <span className="rounded-md border border-border-subtle/70 bg-canvas/60 px-2 py-0.5 font-mono text-[11px] text-ink-subtle">
              + MTL / PNG / JPG
            </span>
          </div>

          <div className="relative z-30 mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={onPickFiles}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Choose Files
            </button>
            <SampleModelMenu label="Load Sample" variant="card" />
          </div>

          <p className="mt-5 text-[11px] text-ink-subtle">
            Processed locally in your browser. No files are uploaded.
          </p>
        </div>
      ) : null}

      {isDragging ? (
        <div className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-accent bg-canvas/90 backdrop-blur-sm">
          <div className="rounded-xl border border-accent/35 bg-accent/15 p-3 text-accent">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="h-7 w-7"
              aria-hidden="true"
            >
              <path d="M12 16V4m0 0-4 4m4-4 4 4" />
              <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
          </div>
          <p className="mt-3 font-display text-lg font-normal tracking-wider text-ink">
            Drop 3D files to inspect
          </p>
          <p className="mt-1 font-mono text-xs text-ink-muted">
            GLB, FBX, OBJ with optional MTL and PNG/JPG textures
          </p>
        </div>
      ) : null}
    </div>
  );
}
