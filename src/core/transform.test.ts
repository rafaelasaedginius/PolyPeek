import { describe, expect, it } from 'vitest';
import {
  areTransformsEqual,
  cloneTransform,
  degToRad,
  isIdentityTransform,
  radToDeg,
  resolveTransformShortcut,
  roundTransformValue,
  sanitizeScaleValue,
} from './transform';
import { createIdentityTransform } from './types';

describe('transform helpers and Blender-style shortcuts', () => {
  it('converts degrees and radians accurately and rounds floating-point noise', () => {
    expect(degToRad(90)).toBeCloseTo(Math.PI / 2, 6);
    expect(radToDeg(Math.PI)).toBeCloseTo(180, 6);
    expect(roundTransformValue(-0.00001, 3)).toBe(0);
    expect(Object.is(roundTransformValue(-0, 2), 0)).toBe(true);
    expect(roundTransformValue(45.126, 2)).toBe(45.13);
  });

  it('clones and compares transforms accurately', () => {
    const original = createIdentityTransform();
    const copy = cloneTransform(original);
    expect(areTransformsEqual(original, copy)).toBe(true);
    copy.position[0] = 1.5;
    expect(areTransformsEqual(original, copy)).toBe(false);
    expect(isIdentityTransform(original)).toBe(true);
    expect(isIdentityTransform(copy)).toBe(false);
  });

  it('prevents degenerate zero scale values while preserving valid positive and negative scales', () => {
    expect(sanitizeScaleValue(0)).toBe(0.01);
    expect(sanitizeScaleValue(-0.0001)).toBe(-0.01);
    expect(sanitizeScaleValue(2.5)).toBe(2.5);
    expect(sanitizeScaleValue(-1)).toBe(-1);
  });

  it('resolves Blender modal G, S, R shortcuts, X/Y/Z axis locks, Enter confirm, and Escape cancel', () => {
    expect(resolveTransformShortcut('g', 'off', 'all', false)).toEqual({
      type: 'start-modal',
      mode: 'translate',
    });
    expect(resolveTransformShortcut('s', 'off', 'all', false)).toEqual({
      type: 'start-modal',
      mode: 'scale',
    });
    expect(resolveTransformShortcut('R', 'off', 'all', false)).toEqual({
      type: 'start-modal',
      mode: 'rotate',
    });

    expect(resolveTransformShortcut('z', 'translate', 'all', true)).toEqual({
      type: 'set-axis',
      axisLock: 'z',
    });
    expect(resolveTransformShortcut('z', 'translate', 'z', true)).toEqual({
      type: 'set-axis',
      axisLock: 'all',
    });
    expect(resolveTransformShortcut('Y', 'rotate', 'x', true)).toEqual({
      type: 'set-axis',
      axisLock: 'y',
    });

    expect(resolveTransformShortcut('Enter', 'translate', 'z', true)).toEqual({
      type: 'confirm-modal',
    });
    expect(resolveTransformShortcut('Enter', 'translate', 'z', false)).toBeNull();

    expect(resolveTransformShortcut('Escape', 'translate', 'z', true)).toEqual({
      type: 'cancel',
    });
    expect(resolveTransformShortcut('Escape', 'off', 'all', false)).toBeNull();
    expect(resolveTransformShortcut('x', 'off', 'all', false)).toBeNull();
  });
});
