import type { BufferGeometry } from 'three';
import type { OriginalMeshFaces } from '../core';

function quantizeCoord(value: number): number {
  return Math.round(value * 10000);
}

function makeSpatialEdgeKey(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): string {
  const qa = `${quantizeCoord(ax)},${quantizeCoord(ay)},${quantizeCoord(az)}`;
  const qb = `${quantizeCoord(bx)},${quantizeCoord(by)},${quantizeCoord(bz)}`;
  return qa < qb ? `${qa}|${qb}` : `${qb}|${qa}`;
}

export function buildEdgesFromOriginalFaces(meshFaces: OriginalMeshFaces): Float32Array {
  const { vertexPositions, faces } = meshFaces;
  const vertexCount = Math.floor(vertexPositions.length / 3);
  if (vertexCount === 0 || faces.length === 0) {
    return new Float32Array(0);
  }

  const seenEdges = new Set<number>();
  const coords: number[] = [];

  for (const face of faces) {
    const len = face.length;
    if (len < 2) {
      continue;
    }

    for (let i = 0; i < len; i += 1) {
      const a = face[i];
      const b = face[(i + 1) % len];
      if (
        a === undefined ||
        b === undefined ||
        a === b ||
        a < 0 ||
        b < 0 ||
        a >= vertexCount ||
        b >= vertexCount
      ) {
        continue;
      }

      const low = a < b ? a : b;
      const high = a < b ? b : a;
      const edgeKey = low * vertexCount + high;
      if (seenEdges.has(edgeKey)) {
        continue;
      }
      seenEdges.add(edgeKey);

      const aOffset = a * 3;
      const bOffset = b * 3;
      coords.push(
        vertexPositions[aOffset] ?? 0,
        vertexPositions[aOffset + 1] ?? 0,
        vertexPositions[aOffset + 2] ?? 0,
        vertexPositions[bOffset] ?? 0,
        vertexPositions[bOffset + 1] ?? 0,
        vertexPositions[bOffset + 2] ?? 0,
      );
    }
  }

  return new Float32Array(coords);
}

export function buildEdgesFromBufferGeometry(geometry: BufferGeometry): Float32Array {
  const positionAttr = geometry.getAttribute('position');
  if (!positionAttr || positionAttr.count < 3) {
    return new Float32Array(0);
  }

  const indexAttr = geometry.getIndex();
  const seenSpatialEdges = new Set<string>();
  const coords: number[] = [];

  const emitEdge = (a: number, b: number) => {
    if (a === b) {
      return;
    }
    const ax = positionAttr.getX(a);
    const ay = positionAttr.getY(a);
    const az = positionAttr.getZ(a);
    const bx = positionAttr.getX(b);
    const by = positionAttr.getY(b);
    const bz = positionAttr.getZ(b);
    if (ax === bx && ay === by && az === bz) {
      return;
    }

    const key = makeSpatialEdgeKey(ax, ay, az, bx, by, bz);
    if (seenSpatialEdges.has(key)) {
      return;
    }
    seenSpatialEdges.add(key);
    coords.push(ax, ay, az, bx, by, bz);
  };

  if (indexAttr) {
    const triCount = Math.floor(indexAttr.count / 3);
    for (let t = 0; t < triCount; t += 1) {
      const i0 = indexAttr.getX(t * 3);
      const i1 = indexAttr.getX(t * 3 + 1);
      const i2 = indexAttr.getX(t * 3 + 2);
      emitEdge(i0, i1);
      emitEdge(i1, i2);
      emitEdge(i2, i0);
    }
  } else {
    const triCount = Math.floor(positionAttr.count / 3);
    for (let t = 0; t < triCount; t += 1) {
      const base = t * 3;
      emitEdge(base, base + 1);
      emitEdge(base + 1, base + 2);
      emitEdge(base + 2, base);
    }
  }

  return new Float32Array(coords);
}
