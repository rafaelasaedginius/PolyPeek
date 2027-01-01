import { useState, type KeyboardEvent } from 'react';
import {
  isIdentityTransform,
  roundTransformValue,
  sanitizeScaleValue,
  type TransformAxisLock,
  type Vec3Tuple,
} from '../core';
import { useAppStore } from '../state';

const AXIS_META: {
  index: 0 | 1 | 2;
  key: 'x' | 'y' | 'z';
  label: string;
  badgeClass: string;
}[] = [
  { index: 0, key: 'x', label: 'X', badgeClass: 'text-[#e05d5d]' },
  { index: 1, key: 'y', label: 'Y', badgeClass: 'text-[#5cb88a]' },
  { index: 2, key: 'z', label: 'Z', badgeClass: 'text-[#579eba]' },
];

function formatAxisNumber(value: number, decimals: number): string {
  const rounded = roundTransformValue(value, decimals);
  return String(rounded);
}

interface StackedAxisInputProps {
  groupLabel: string;
  axisLabel: string;
  badgeClass: string;
  value: number;
  step: number;
  decimals: number;
  unit?: string;
  isLocked: boolean;
  onCommit: (nextValue: number) => void;
}

function StackedAxisInput({
  groupLabel,
  axisLabel,
  badgeClass,
  value,
  step,
  decimals,
  unit,
  isLocked,
  onCommit,
}: StackedAxisInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = isFocused ? draft : formatAxisNumber(value, decimals);

  const commitDraft = () => {
    const trimmed = draft.trim().replace(',', '.');
    if (trimmed.length > 0) {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) {
        onCommit(parsed);
      }
    }
    setIsFocused(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft();
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsFocused(false);
      event.currentTarget.blur();
    }
  };

  return (
    <div className="flex items-center gap-2">
      <span className={`w-4 shrink-0 font-mono text-xs font-semibold ${badgeClass}`}>
        {axisLabel}
      </span>

      <div
        className={`flex flex-1 items-center overflow-hidden rounded-lg border bg-canvas/80 transition focus-within:border-accent ${
          isLocked ? 'border-accent/70 ring-1 ring-accent/35' : 'border-border-subtle'
        }`}
      >
        <button
          type="button"
          aria-label={`Decrease ${groupLabel} ${axisLabel} by ${step}`}
          onClick={() => onCommit(value - step)}
          className="flex h-7 w-6 shrink-0 items-center justify-center border-r border-border-subtle/70 text-xs text-ink-muted transition hover:bg-surface-raised hover:text-ink"
        >
          −
        </button>

        <div className="flex min-w-0 flex-1 items-center px-2">
          <input
            type="text"
            inputMode="decimal"
            value={displayValue}
            aria-label={`${groupLabel} ${axisLabel}`}
            onFocus={(event) => {
              setDraft(formatAxisNumber(value, decimals));
              setIsFocused(true);
              event.currentTarget.select();
            }}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitDraft}
            onKeyDown={handleKeyDown}
            className="w-full min-w-0 bg-transparent text-right font-mono text-xs text-ink tabular-nums outline-none"
          />
          {unit ? (
            <span className="ml-1 shrink-0 font-mono text-[10px] text-ink-subtle">{unit}</span>
          ) : null}
        </div>

        <button
          type="button"
          aria-label={`Increase ${groupLabel} ${axisLabel} by ${step}`}
          onClick={() => onCommit(value + step)}
          className="flex h-7 w-6 shrink-0 items-center justify-center border-l border-border-subtle/70 text-xs text-ink-muted transition hover:bg-surface-raised hover:text-ink"
        >
          +
        </button>
      </div>
    </div>
  );
}

interface VectorGroupProps {
  title: string;
  values: Vec3Tuple;
  step: number;
  decimals: number;
  unit?: string;
  activeAxisLock: TransformAxisLock;
  highlightLocked: boolean;
  onAxisCommit: (axisIndex: 0 | 1 | 2, nextValue: number) => void;
}

function VectorGroup({
  title,
  values,
  step,
  decimals,
  unit,
  activeAxisLock,
  highlightLocked,
  onAxisCommit,
}: VectorGroupProps) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-ink-muted">{title}</div>
      <div className="space-y-1.5">
        {AXIS_META.map((axis) => (
          <StackedAxisInput
            key={axis.key}
            groupLabel={title}
            axisLabel={axis.label}
            badgeClass={axis.badgeClass}
            value={values[axis.index]}
            step={step}
            decimals={decimals}
            unit={unit}
            isLocked={highlightLocked && activeAxisLock === axis.key}
            onCommit={(nextVal) => onAxisCommit(axis.index, nextVal)}
          />
        ))}
      </div>
    </div>
  );
}

export function TransformSection() {
  const transformMode = useAppStore((state) => state.transformMode);
  const transformAxisLock = useAppStore((state) => state.transformAxisLock);
  const transform = useAppStore((state) => state.transform);
  const commitTransform = useAppStore((state) => state.commitTransform);
  const resetTransform = useAppStore((state) => state.resetTransform);

  const isIdentity = isIdentityTransform(transform);

  const commitVectorAxis = (
    field: 'position' | 'scale' | 'rotation',
    axisIndex: 0 | 1 | 2,
    nextValue: number,
  ) => {
    const nextTuple: Vec3Tuple = [...transform[field]];
    nextTuple[axisIndex] =
      field === 'scale'
        ? sanitizeScaleValue(nextValue)
        : roundTransformValue(nextValue, field === 'rotation' ? 2 : 3);
    commitTransform({
      ...transform,
      [field]: nextTuple,
    });
  };

  return (
    <section className="space-y-2.5" aria-label="Model transform">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          Transform
        </h3>
        <button
          type="button"
          disabled={isIdentity}
          onClick={resetTransform}
          className="rounded px-2 py-0.5 text-[11px] text-ink-muted transition hover:bg-surface-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reset
        </button>
      </div>

      <div className="space-y-3.5 rounded-xl border border-border-subtle bg-surface-raised/70 p-3">
        <VectorGroup
          title="Position"
          values={transform.position}
          step={0.5}
          decimals={3}
          activeAxisLock={transformAxisLock}
          highlightLocked={transformMode === 'translate'}
          onAxisCommit={(index, value) => commitVectorAxis('position', index, value)}
        />
        <VectorGroup
          title="Scale"
          values={transform.scale}
          step={1}
          decimals={3}
          activeAxisLock={transformAxisLock}
          highlightLocked={transformMode === 'scale'}
          onAxisCommit={(index, value) => commitVectorAxis('scale', index, value)}
        />
        <VectorGroup
          title="Rotation"
          values={transform.rotation}
          step={5}
          decimals={2}
          unit="°"
          activeAxisLock={transformAxisLock}
          highlightLocked={transformMode === 'rotate'}
          onAxisCommit={(index, value) => commitVectorAxis('rotation', index, value)}
        />
      </div>
    </section>
  );
}
