import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { computeAxisViewPosition, computeModelFrame } from './framing';

describe('computeModelFrame', () => {
  it('returns a sensible default Z-up frame for an empty object with camera in front (-Y) and above (+Z)', () => {
    const empty = new Group();

    const frame = computeModelFrame(empty, 45, 1.6);

    expect(frame.target).toEqual([0, 0, 0]);
    expect(frame.minZ).toBe(0);
    expect(frame.position[0]).toBeGreaterThan(0);
    expect(frame.position[1]).toBeLessThan(0);
    expect(frame.position[2]).toBeGreaterThan(0);
    expect(frame.distance).toBeGreaterThan(0);
    expect(frame.near).toBeGreaterThan(0);
    expect(frame.far).toBeGreaterThan(frame.near);
    expect(frame.gridCellSize).toBeGreaterThan(0);
    expect(frame.gridSectionSize).toBeGreaterThan(frame.gridCellSize);
  });

  it('maps Y-up model bounds into Z-up world coordinates accurately', () => {
    const mesh = new Mesh(new BoxGeometry(2, 4, 6), new MeshBasicMaterial());
    mesh.position.set(10, 5, -4);

    const frame = computeModelFrame(mesh, 45, 1.5);

    expect(frame.target[0]).toBeCloseTo(10, 4);
    expect(frame.target[1]).toBeCloseTo(4, 4);
    expect(frame.target[2]).toBeCloseTo(5, 4);
    expect(frame.minZ).toBeCloseTo(3, 4);
    expect(frame.size[0]).toBeCloseTo(2, 4);
    expect(frame.size[1]).toBeCloseTo(6, 4);
    expect(frame.size[2]).toBeCloseTo(4, 4);

    const dx = frame.position[0] - frame.target[0];
    const dy = frame.position[1] - frame.target[1];
    const dz = frame.position[2] - frame.target[2];
    const actualDistance = Math.hypot(dx, dy, dz);
    expect(actualDistance).toBeCloseTo(frame.distance, 4);
    expect(frame.distance).toBeGreaterThan(frame.radius);
  });

  it('pulls the camera farther back on narrow portrait viewports to avoid horizontal clipping', () => {
    const mesh = new Mesh(new BoxGeometry(4, 2, 2), new MeshBasicMaterial());

    const desktopFrame = computeModelFrame(mesh, 45, 1.6);
    const mobileFrame = computeModelFrame(mesh, 45, 0.55);

    expect(mobileFrame.distance).toBeGreaterThan(desktopFrame.distance);
  });

  it('adapts near and far clipping planes for both tiny and huge models', () => {
    const tiny = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial());
    const huge = new Mesh(new BoxGeometry(2000, 2000, 2000), new MeshBasicMaterial());

    const tinyFrame = computeModelFrame(tiny, 45, 1.5);
    const hugeFrame = computeModelFrame(huge, 45, 1.5);

    expect(tinyFrame.near).toBeLessThan(tinyFrame.distance);
    expect(hugeFrame.far).toBeGreaterThan(hugeFrame.distance + hugeFrame.radius * 2);
    expect(hugeFrame.gridCellSize).toBeGreaterThan(tinyFrame.gridCellSize);
  });

  it('computes orthogonal Z-up axis views with -Y front, +X right, and +Z top', () => {
    const target: [number, number, number] = [1, 2, 3];
    const front = computeAxisViewPosition(target, 10, [0, -1, 0]);
    const top = computeAxisViewPosition(target, 10, [0, 0, 1]);
    const right = computeAxisViewPosition(target, 10, [1, 0, 0]);

    expect(front).toEqual([1, -8, 3]);
    expect(top).toEqual([1, 2, 13]);
    expect(right).toEqual([11, 2, 3]);
  });
});
