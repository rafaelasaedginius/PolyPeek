import type {
  MeshAnalysisInput,
  MeshStatistics,
  OriginalMeshFaces,
  TriangulatedMeshInput,
} from './types';

function quantize(value: number): number {
  return Math.round(value * 10000);
}

function makeSpatialEdgeKey(
  positions: Float32Array,
  a: number,
  b: number,
): string | null {
  const ao = a * 3;
  const bo = b * 3;
  const ax = positions[ao] ?? 0;
  const ay = positions[ao + 1] ?? 0;
  const az = positions[ao + 2] ?? 0;
  const bx = positions[bo] ?? 0;
  const by = positions[bo + 1] ?? 0;
  const bz = positions[bo + 2] ?? 0;

  if (ax === bx && ay === by && az === bz) {
    return null;
  }

  const qa = `${quantize(ax)},${quantize(ay)},${quantize(az)}`;
  const qb = `${quantize(bx)},${quantize(by)},${quantize(bz)}`;
  return qa < qb ? `${qa}|${qb}` : `${qb}|${qa}`;
}

function cleanFaceIndices(face: readonly number[], vertexCount: number): number[] {
  const cleaned: number[] = [];
  for (const idx of face) {
    if (idx < 0 || idx >= vertexCount) {
      continue;
    }
    if (cleaned.length > 0 && cleaned[cleaned.length - 1] === idx) {
      continue;
    }
    cleaned.push(idx);
  }
  if (cleaned.length > 1 && cleaned[0] === cleaned[cleaned.length - 1]) {
    cleaned.pop();
  }
  return cleaned;
}

function analyzeOriginalFaces(originalFaces: readonly OriginalMeshFaces[]): {
  meshCount: number;
  vertexCount: number;
  edgeCount: number;
  triangleCount: number;
  quadCount: number;
  ngonCount: number;
} {
  let vertexCount = 0;
  let edgeCount = 0;
  let triangleCount = 0;
  let quadCount = 0;
  let ngonCount = 0;

  for (const mesh of originalFaces) {
    const definedVertices = Math.floor(mesh.vertexPositions.length / 3);
    if (definedVertices === 0) {
      continue;
    }

    const usedVertices = new Set<number>();
    const uniqueEdges = new Set<number>();

    for (const rawFace of mesh.faces) {
      const face = cleanFaceIndices(rawFace, definedVertices);
      const len = face.length;
      if (len < 3) {
        continue;
      }

      if (len === 3) {
        triangleCount += 1;
      } else if (len === 4) {
        quadCount += 1;
      } else {
        ngonCount += 1;
      }

      for (let i = 0; i < len; i += 1) {
        const a = face[i]!;
        const b = face[(i + 1) % len]!;
        usedVertices.add(a);
        if (a !== b) {
          const low = a < b ? a : b;
          const high = a < b ? b : a;
          uniqueEdges.add(low * definedVertices + high);
        }
      }
    }

    vertexCount += mesh.faces.length > 0 ? usedVertices.size : definedVertices;
    edgeCount += uniqueEdges.size;
  }

  return {
    meshCount: originalFaces.length,
    vertexCount,
    edgeCount,
    triangleCount,
    quadCount,
    ngonCount,
  };
}

function analyzeTriangulatedMeshes(meshes: readonly TriangulatedMeshInput[]): {
  meshCount: number;
  vertexCount: number;
  edgeCount: number;
  triangleCount: number;
} {
  let vertexCount = 0;
  let edgeCount = 0;
  let triangleCount = 0;

  for (const mesh of meshes) {
    vertexCount += mesh.vertexCount;
    if (mesh.vertexCount < 3) {
      continue;
    }

    if (mesh.indices !== null) {
      const stride = Math.max(mesh.vertexCount, 1);
      const uniqueEdges = new Set<number>();
      const triCount = Math.floor(mesh.indices.length / 3);

      for (let t = 0; t < triCount; t += 1) {
        const i0 = mesh.indices[t * 3]!;
        const i1 = mesh.indices[t * 3 + 1]!;
        const i2 = mesh.indices[t * 3 + 2]!;
        if (i0 === i1 || i1 === i2 || i2 === i0) {
          continue;
        }
        triangleCount += 1;

        const pairs: [number, number][] = [
          [i0, i1],
          [i1, i2],
          [i2, i0],
        ];
        for (const [a, b] of pairs) {
          const low = a < b ? a : b;
          const high = a < b ? b : a;
          uniqueEdges.add(low * stride + high);
        }
      }

      edgeCount += uniqueEdges.size;
    } else {
      const uniqueSpatialEdges = new Set<string>();
      const triCount = Math.floor(mesh.vertexCount / 3);

      for (let t = 0; t < triCount; t += 1) {
        const base = t * 3;
        const k0 = makeSpatialEdgeKey(mesh.positions, base, base + 1);
        const k1 = makeSpatialEdgeKey(mesh.positions, base + 1, base + 2);
        const k2 = makeSpatialEdgeKey(mesh.positions, base + 2, base);
        if (!k0 || !k1 || !k2) {
          continue;
        }
        triangleCount += 1;
        uniqueSpatialEdges.add(k0);
        uniqueSpatialEdges.add(k1);
        uniqueSpatialEdges.add(k2);
      }

      edgeCount += uniqueSpatialEdges.size;
    }
  }

  return {
    meshCount: meshes.length,
    vertexCount,
    edgeCount,
    triangleCount,
  };
}

export function analyzeMesh(input: MeshAnalysisInput): MeshStatistics {
  if (input.originalFaces !== null) {
    const counts = analyzeOriginalFaces(input.originalFaces);
    return {
      ...counts,
      materialCount: input.materialCount,
      textures: input.textures,
      uvSets: input.uvSets,
      animationCount: input.animationCount,
      boneCount: input.boneCount,
      boundingBox: input.boundingBox,
    };
  }

  const counts = analyzeTriangulatedMeshes(input.meshes);
  return {
    ...counts,
    quadCount: null,
    ngonCount: null,
    materialCount: input.materialCount,
    textures: input.textures,
    uvSets: input.uvSets,
    animationCount: input.animationCount,
    boneCount: input.boneCount,
    boundingBox: input.boundingBox,
  };
}
