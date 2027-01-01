import { describe, expect, it } from 'vitest';
import type { MeshAnalysisInput } from './types';
import { analyzeMesh } from './analyzeMesh';

function createBaseInput(overrides: Partial<MeshAnalysisInput> = {}): MeshAnalysisInput {
  return {
    meshes: [],
    originalFaces: null,
    materialCount: 1,
    textures: [],
    uvSets: ['UV0'],
    animationCount: 0,
    boneCount: 0,
    boundingBox: { width: 2, height: 2, depth: 2 },
    ...overrides,
  };
}

describe('analyzeMesh', () => {
  it('computes exact vertex, edge, triangle, quad, and n-gon counts for a 6-quad cube', () => {
    const input = createBaseInput({
      originalFaces: [
        {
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
        },
      ],
    });

    const stats = analyzeMesh(input);

    expect(stats.meshCount).toBe(1);
    expect(stats.vertexCount).toBe(8);
    expect(stats.edgeCount).toBe(12);
    expect(stats.triangleCount).toBe(0);
    expect(stats.quadCount).toBe(6);
    expect(stats.ngonCount).toBe(0);
  });

  it('classifies mixed triangles, quads, and n-gons while deduplicating shared edges and ignoring degenerate faces', () => {
    const input = createBaseInput({
      originalFaces: [
        {
          meshName: 'MixedMesh',
          vertexPositions: new Float32Array([
            0, 0, 0,
            1, 0, 0,
            1, 1, 0,
            0, 1, 0,
            2, 0.5, 0,
            0.5, 2, 0,
            -0.5, 1.5, 0,
          ]),
          faces: [
            [0, 1, 2, 3],
            [1, 4, 2],
            [3, 2, 5, 6, 0],
            [0, 0, 1],
            [1, 2],
          ],
        },
      ],
    });

    const stats = analyzeMesh(input);

    expect(stats.meshCount).toBe(1);
    expect(stats.vertexCount).toBe(7);
    expect(stats.edgeCount).toBe(9);
    expect(stats.triangleCount).toBe(1);
    expect(stats.quadCount).toBe(1);
    expect(stats.ngonCount).toBe(1);
  });

  it('aggregates statistics across multiple meshes with original faces without double-counting shared vertex tables', () => {
    const sharedVertices = new Float32Array([
      0, 0, 0,
      1, 0, 0,
      0, 1, 0,
      2, 0, 0,
      3, 0, 0,
      3, 1, 0,
      2, 1, 0,
    ]);
    const input = createBaseInput({
      originalFaces: [
        {
          meshName: 'TriangleA',
          vertexPositions: sharedVertices,
          faces: [[0, 1, 2]],
        },
        {
          meshName: 'QuadB',
          vertexPositions: sharedVertices,
          faces: [[3, 4, 5, 6]],
        },
      ],
    });

    const stats = analyzeMesh(input);

    expect(stats.meshCount).toBe(2);
    expect(stats.vertexCount).toBe(7);
    expect(stats.edgeCount).toBe(7);
    expect(stats.triangleCount).toBe(1);
    expect(stats.quadCount).toBe(1);
    expect(stats.ngonCount).toBe(0);
  });

  it('returns null for quadCount and ngonCount when originalFaces is null (GLB) and counts indexed triangles and unique edges', () => {
    const input = createBaseInput({
      originalFaces: null,
      meshes: [
        {
          name: 'IndexedPlane',
          vertexCount: 4,
          positions: new Float32Array([
            0, 0, 0,
            1, 0, 0,
            1, 1, 0,
            0, 1, 0,
          ]),
          indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
        },
      ],
      materialCount: 2,
      textures: [{ name: 'albedo.png', width: 1024, height: 1024 }],
      uvSets: ['UV0', 'UV1'],
      animationCount: 3,
      boneCount: 12,
      boundingBox: { width: 1, height: 1, depth: 0 },
    });

    const stats = analyzeMesh(input);

    expect(stats.meshCount).toBe(1);
    expect(stats.vertexCount).toBe(4);
    expect(stats.edgeCount).toBe(5);
    expect(stats.triangleCount).toBe(2);
    expect(stats.quadCount).toBeNull();
    expect(stats.ngonCount).toBeNull();
    expect(stats.materialCount).toBe(2);
    expect(stats.textures).toEqual([{ name: 'albedo.png', width: 1024, height: 1024 }]);
    expect(stats.uvSets).toEqual(['UV0', 'UV1']);
    expect(stats.animationCount).toBe(3);
    expect(stats.boneCount).toBe(12);
    expect(stats.boundingBox).toEqual({ width: 1, height: 1, depth: 0 });
  });

  it('counts triangles and deduplicates coincident edges on non-indexed triangulated meshes', () => {
    const input = createBaseInput({
      originalFaces: null,
      meshes: [
        {
          name: 'NonIndexedQuad',
          vertexCount: 6,
          positions: new Float32Array([
            0, 0, 0,
            1, 0, 0,
            1, 1, 0,
            0, 0, 0,
            1, 1, 0,
            0, 1, 0,
          ]),
          indices: null,
        },
      ],
    });

    const stats = analyzeMesh(input);

    expect(stats.meshCount).toBe(1);
    expect(stats.vertexCount).toBe(6);
    expect(stats.edgeCount).toBe(5);
    expect(stats.triangleCount).toBe(2);
    expect(stats.quadCount).toBeNull();
    expect(stats.ngonCount).toBeNull();
  });
});
