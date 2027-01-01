import { describe, expect, it } from 'vitest';
import { analyzeMesh } from '../core';
import { parseObjOriginalFaces } from './parseObjOriginalFaces';

const QUAD_CUBE_OBJ = `o QuadCube
v -1 -1 1
v 1 -1 1
v 1 1 1
v -1 1 1
v -1 -1 -1
v 1 -1 -1
v 1 1 -1
v -1 1 -1
vt 0 0
vn 0 0 1
f 1/1/1 2/1/1 3/1/1 4/1/1
f 5//1 8//1 7//1 6//1
f 1/1 4/1 8/1 5/1
f 2 6 7 3
f 4 3 7 8
f 1 5 6 2
`;

describe('parseObjOriginalFaces', () => {
  it('parses a 6-quad OBJ cube into exact original faces yielding 8 vertices, 12 edges, and 6 quads', () => {
    const meshes = parseObjOriginalFaces(QUAD_CUBE_OBJ);

    expect(meshes.length).toBe(1);
    expect(meshes[0]!.meshName).toBe('QuadCube');
    expect(meshes[0]!.vertexPositions.length).toBe(8 * 3);
    expect(meshes[0]!.faces.length).toBe(6);
    expect(meshes[0]!.faces.every((face) => face.length === 4)).toBe(true);

    const stats = analyzeMesh({
      meshes: [],
      originalFaces: meshes,
      materialCount: 1,
      textures: [],
      uvSets: [],
      animationCount: 0,
      boneCount: 0,
      boundingBox: { width: 2, height: 2, depth: 2 },
    });

    expect(stats.meshCount).toBe(1);
    expect(stats.vertexCount).toBe(8);
    expect(stats.edgeCount).toBe(12);
    expect(stats.triangleCount).toBe(0);
    expect(stats.quadCount).toBe(6);
    expect(stats.ngonCount).toBe(0);
  });

  it('supports negative relative indices, n-gons, and backslash line continuations', () => {
    const objText = `o Mixed
v 0 0 0
v 1 0 0
v 1 1 0
v 0 1 0
f -4 -3 -2 -1
v 2 0 0
v 3 0 0
v 3.5 1 0
v 2.5 2 0
v 1.5 1 0
f 5 6 7 \\
  8 9
`;

    const meshes = parseObjOriginalFaces(objText);

    expect(meshes.length).toBe(1);
    expect(meshes[0]!.faces.length).toBe(2);
    expect(meshes[0]!.faces[0]!.length).toBe(4);
    expect(meshes[0]!.faces[1]!.length).toBe(5);
  });

  it('splits multi-object OBJ files into separate compact OriginalMeshFaces entries', () => {
    const multiObj = `o TriPart
v 0 0 0
v 1 0 0
v 0 1 0
f 1 2 3
o QuadPart
v 2 0 0
v 3 0 0
v 3 1 0
v 2 1 0
f 4 5 6 7
`;

    const meshes = parseObjOriginalFaces(multiObj);

    expect(meshes.length).toBe(2);
    expect(meshes[0]!.meshName).toBe('TriPart');
    expect(meshes[0]!.vertexPositions.length).toBe(3 * 3);
    expect(meshes[0]!.faces).toEqual([[0, 1, 2]]);

    expect(meshes[1]!.meshName).toBe('QuadPart');
    expect(meshes[1]!.vertexPositions.length).toBe(4 * 3);
    expect(meshes[1]!.faces).toEqual([[0, 1, 2, 3]]);
  });
});
