import { BufferAttribute, BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { OriginalMeshFaces } from '../core';
import {
  buildEdgesFromBufferGeometry,
  buildEdgesFromOriginalFaces,
} from './topologyGeometry';

describe('topologyGeometry', () => {
  it('builds exactly 12 unique edges for a 6-quad cube with zero triangulation diagonals', () => {
    const cube: OriginalMeshFaces = {
      meshName: 'Cube',
      vertexPositions: new Float32Array([
        -1, -1, 1,
        1, -1, 1,
        1, 1, 1,
        -1, 1, 1,
        -1, -1, -1,
        1, -1, -1,
        1, 1, -1,
        -1, 1, -1,
      ]),
      faces: [
        [0, 1, 2, 3],
        [4, 7, 6, 5],
        [0, 3, 7, 4],
        [1, 5, 6, 2],
        [3, 2, 6, 7],
        [0, 4, 5, 1],
      ],
    };

    const segments = buildEdgesFromOriginalFaces(cube);

    expect(segments.length).toBe(12 * 6);
  });

  it('builds exact perimeter edges for an n-gon without internal diagonals', () => {
    const pentagon: OriginalMeshFaces = {
      meshName: 'Pentagon',
      vertexPositions: new Float32Array([
        0, 0, 0,
        1, 0, 0,
        1.5, 1, 0,
        0.5, 1.8, 0,
        -0.5, 1, 0,
      ]),
      faces: [[0, 1, 2, 3, 4]],
    };

    const segments = buildEdgesFromOriginalFaces(pentagon);

    expect(segments.length).toBe(5 * 6);
  });

  it('deduplicates shared triangle edges from an indexed BufferGeometry', () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array([
          0, 0, 0,
          1, 0, 0,
          1, 1, 0,
          0, 1, 0,
        ]),
        3,
      ),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);

    const segments = buildEdgesFromBufferGeometry(geometry);

    expect(segments.length).toBe(5 * 6);
    geometry.dispose();
  });

  it('deduplicates coincident shared edges on a non-indexed BufferGeometry', () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array([
          0, 0, 0,
          1, 0, 0,
          1, 1, 0,
          0, 0, 0,
          1, 1, 0,
          0, 1, 0,
        ]),
        3,
      ),
    );

    const segments = buildEdgesFromBufferGeometry(geometry);

    expect(segments.length).toBe(5 * 6);
    geometry.dispose();
  });
});
