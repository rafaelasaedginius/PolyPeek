import type { ModelTransform, TransformAxisLock, TransformMode } from './types';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const MIN_ABS_SCALE = 0.01;

export const MAX_TRANSFORM_HISTORY = 20;

export function degToRad(degrees: number): number {
  return degrees * DEG_TO_RAD;
}

export function radToDeg(radians: number): number {
  return radians * RAD_TO_DEG;
}

export function roundTransformValue(value: number, decimals = 3): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function sanitizeScaleValue(value: number): number {
  if (!Number.isFinite(value)) {
    return 1;
  }
  if (Math.abs(value) < MIN_ABS_SCALE) {
    return value < 0 ? -MIN_ABS_SCALE : MIN_ABS_SCALE;
  }
  return roundTransformValue(value, 3);
}

export function cloneTransform(transform: ModelTransform): ModelTransform {
  return {
    position: [transform.position[0], transform.position[1], transform.position[2]],
    rotation: [transform.rotation[0], transform.rotation[1], transform.rotation[2]],
    scale: [transform.scale[0], transform.scale[1], transform.scale[2]],
  };
}

export function areTransformsEqual(a: ModelTransform, b: ModelTransform): boolean {
  return (
    Math.abs(a.position[0] - b.position[0]) < 1e-4 &&
    Math.abs(a.position[1] - b.position[1]) < 1e-4 &&
    Math.abs(a.position[2] - b.position[2]) < 1e-4 &&
    Math.abs(a.rotation[0] - b.rotation[0]) < 1e-4 &&
    Math.abs(a.rotation[1] - b.rotation[1]) < 1e-4 &&
    Math.abs(a.rotation[2] - b.rotation[2]) < 1e-4 &&
    Math.abs(a.scale[0] - b.scale[0]) < 1e-4 &&
    Math.abs(a.scale[1] - b.scale[1]) < 1e-4 &&
    Math.abs(a.scale[2] - b.scale[2]) < 1e-4
  );
}

export function isIdentityTransform(transform: ModelTransform): boolean {
  return (
    Math.abs(transform.position[0]) < 1e-4 &&
    Math.abs(transform.position[1]) < 1e-4 &&
    Math.abs(transform.position[2]) < 1e-4 &&
    Math.abs(transform.rotation[0]) < 1e-4 &&
    Math.abs(transform.rotation[1]) < 1e-4 &&
    Math.abs(transform.rotation[2]) < 1e-4 &&
    Math.abs(transform.scale[0] - 1) < 1e-4 &&
    Math.abs(transform.scale[1] - 1) < 1e-4 &&
    Math.abs(transform.scale[2] - 1) < 1e-4
  );
}

export type TransformShortcutAction =
  | { type: 'start-modal'; mode: Exclude<TransformMode, 'off'> }
  | { type: 'set-axis'; axisLock: TransformAxisLock }
  | { type: 'confirm-modal' }
  | { type: 'cancel' };

export function resolveTransformShortcut(
  rawKey: string,
  currentMode: TransformMode,
  currentAxisLock: TransformAxisLock,
  isModalTransform: boolean,
): TransformShortcutAction | null {
  const key = rawKey.toLowerCase();

  if (key === 'g') {
    return { type: 'start-modal', mode: 'translate' };
  }

  if (key === 's') {
    return { type: 'start-modal', mode: 'scale' };
  }

  if (key === 'r') {
    return { type: 'start-modal', mode: 'rotate' };
  }

  if (key === 'enter' && isModalTransform) {
    return { type: 'confirm-modal' };
  }

  if (key === 'escape') {
    if (currentMode === 'off' && !isModalTransform) {
      return null;
    }
    return { type: 'cancel' };
  }

  if ((key === 'x' || key === 'y' || key === 'z') && currentMode !== 'off') {
    return {
      type: 'set-axis',
      axisLock: currentAxisLock === key ? 'all' : key,
    };
  }

  return null;
}
