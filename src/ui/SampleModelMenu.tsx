import { useEffect, useRef, useState } from 'react';
import { SAMPLE_MODEL_OPTIONS, type SampleModelId } from '../core';
import { useAppStore } from '../state';

interface SampleModelMenuProps {
  label: string;
  variant?: 'hero' | 'card' | 'header';
  align?: 'left' | 'right';
}

export function SampleModelMenu({
  label,
  variant = 'hero',
  align = 'left',
}: SampleModelMenuProps) {
  const openSampleModel = useAppStore((state) => state.openSampleModel);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (sampleId: SampleModelId) => {
    setIsOpen(false);
    void openSampleModel(sampleId);
  };

  const buttonClasses =
    variant === 'header'
      ? 'inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-raised px-3 py-1.5 text-xs font-medium text-ink-muted transition hover:border-accent/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
      : variant === 'card'
        ? 'inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-raised px-4 py-2.5 text-sm font-medium text-ink transition hover:border-accent/45 hover:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto'
        : 'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface/85 px-5 py-2.5 text-sm font-medium text-ink backdrop-blur-sm transition hover:border-accent/50 hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto';

  const alignClasses = align === 'right' ? 'right-0' : 'left-0 sm:left-1/2 sm:-translate-x-1/2';

  return (
    <div
      ref={containerRef}
      className={`relative ${variant === 'header' ? 'inline-flex' : 'w-full sm:w-auto'}`}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={buttonClasses}
      >
        <span>{label}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`h-3.5 w-3.5 text-accent transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isOpen ? (
        <div
          role="menu"
          aria-label="Sample 3D models"
          className={`absolute top-full z-50 mt-2 w-60 rounded-xl border border-border-strong bg-surface/95 p-1.5 text-left shadow-2xl backdrop-blur-md ${alignClasses}`}
        >
          {SAMPLE_MODEL_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitem"
              onClick={() => handleSelect(option.id)}
              className="flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-ink">{option.label}</div>
                <div className="truncate text-[11px] text-ink-subtle">{option.description}</div>
              </div>
              <span className="shrink-0 rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-accent">
                {option.format}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
