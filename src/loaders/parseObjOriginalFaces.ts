import type { OriginalMeshFaces } from '../core';

interface RawObjBucket {
  meshName: string;
  faces: number[][];
}

function splitObjLogicalLines(objText: string): string[] {
  const rawLines = objText.split(/\r?\n/);
  const logicalLines: string[] = [];
  let buffer = '';

  for (const rawLine of rawLines) {
    const trimmedEnd = rawLine.trimEnd();
    if (trimmedEnd.endsWith('\\')) {
      buffer += `${trimmedEnd.slice(0, -1)} `;
      continue;
    }
    if (buffer.length > 0) {
      logicalLines.push(`${buffer}${rawLine}`);
      buffer = '';
    } else {
      logicalLines.push(rawLine);
    }
  }

  if (buffer.length > 0) {
    logicalLines.push(buffer);
  }

  return logicalLines;
}

function compactObjBucket(
  bucket: RawObjBucket,
  globalVertices: readonly number[],
): OriginalMeshFaces | null {
  if (bucket.faces.length === 0) {
    return null;
  }

  const indexRemap = new Map<number, number>();
  const localCoords: number[] = [];
  const localFaces: number[][] = [];

  for (const globalFace of bucket.faces) {
    const remappedFace: number[] = [];
    for (const globalIdx of globalFace) {
      let localIdx = indexRemap.get(globalIdx);
      if (localIdx === undefined) {
        localIdx = localCoords.length / 3;
        indexRemap.set(globalIdx, localIdx);
        const base = globalIdx * 3;
        localCoords.push(
          globalVertices[base] ?? 0,
          globalVertices[base + 1] ?? 0,
          globalVertices[base + 2] ?? 0,
        );
      }
      remappedFace.push(localIdx);
    }
    if (remappedFace.length >= 3) {
      localFaces.push(remappedFace);
    }
  }

  if (localFaces.length === 0) {
    return null;
  }

  return {
    meshName: bucket.meshName,
    vertexPositions: new Float32Array(localCoords),
    faces: localFaces,
  };
}

export function parseObjOriginalFaces(objText: string): OriginalMeshFaces[] {
  const lines = splitObjLogicalLines(objText);
  const globalVertices: number[] = [];
  const buckets: RawObjBucket[] = [];
  let currentBucket: RawObjBucket = { meshName: '', faces: [] };

  const startBucket = (name: string) => {
    if (currentBucket.faces.length > 0) {
      buckets.push(currentBucket);
      currentBucket = { meshName: name, faces: [] };
    } else {
      currentBucket.meshName = name;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) {
      continue;
    }

    if (line.startsWith('v ') || line.startsWith('v\t')) {
      const parts = line.split(/\s+/);
      const x = Number(parts[1]);
      const y = Number(parts[2]);
      const z = Number(parts[3]);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        globalVertices.push(x, y, z);
      }
      continue;
    }

    if (line.startsWith('o ') || line.startsWith('o\t')) {
      const name = line.slice(1).trim();
      startBucket(name);
      continue;
    }

    if (line.startsWith('g ') || line.startsWith('g\t')) {
      const name = line.slice(1).trim();
      if (name.length > 0) {
        startBucket(name);
      }
      continue;
    }

    if (line.startsWith('f ') || line.startsWith('f\t')) {
      const tokens = line.slice(1).trim().split(/\s+/);
      const vertexCount = globalVertices.length / 3;
      const face: number[] = [];

      for (const token of tokens) {
        const slashIdx = token.indexOf('/');
        const vertexToken = slashIdx >= 0 ? token.slice(0, slashIdx) : token;
        const parsed = Number.parseInt(vertexToken, 10);
        if (!Number.isFinite(parsed) || parsed === 0) {
          continue;
        }
        const resolved = parsed < 0 ? vertexCount + parsed : parsed - 1;
        if (resolved >= 0 && resolved < vertexCount) {
          face.push(resolved);
        }
      }

      if (face.length >= 3) {
        currentBucket.faces.push(face);
      }
    }
  }

  if (currentBucket.faces.length > 0) {
    buckets.push(currentBucket);
  }

  const results: OriginalMeshFaces[] = [];
  for (const bucket of buckets) {
    const compacted = compactObjBucket(bucket, globalVertices);
    if (compacted) {
      results.push(compacted);
    }
  }

  return results;
}
