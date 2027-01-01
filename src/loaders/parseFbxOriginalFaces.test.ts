import { zlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import { describe, expect, it } from 'vitest';
import { analyzeMesh } from '../core';
import { parseFbxOriginalFaces } from './parseFbxOriginalFaces';

const ASCII_QUAD_CUBE_FBX = `; FBX 7.4.0 project file
FBXHeaderExtension:  {
	FBXVersion: 7400
}
Objects:  {
	Geometry: 1001, "Geometry::CubeGeo", "Mesh" {
		Vertices: *24 {
			a: -1,-1,1,1,-1,1,1,1,1,-1,1,1,-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1
		}
		PolygonVertexIndex: *24 {
			a: 0,1,2,-4,4,7,6,-6,0,3,7,-5,1,5,6,-3,3,2,6,-8,0,4,5,-2
		}
	}
	Model: 2001, "Model::CubeModel", "Mesh" {
		Version: 232
	}
}
Connections:  {
	C: "OO",2001,0
	C: "OO",1001,2001
}
`;

const ASCII_NGON_FBX = `; FBX 7.4.0 project file
FBXHeaderExtension:  {
	FBXVersion: 7400
}
Objects:  {
	Geometry: 10, "Geometry::PolyGeo", "Mesh" {
		Vertices: *18 {
			a: 0,0,0, 1,0,0, 1.5,1,0, 0.5,2,0, -0.5,1,0, 2,0,0
		}
		PolygonVertexIndex: *8 {
			a: 0,1,2,3,-5, 1,5,-3
		}
	}
	Model: 20, "Model::PolyMesh", "Mesh" {
		Version: 232
	}
}
Connections:  {
	C: "OO",10,20
}
`;

type BinaryProp =
  | { type: 'L'; value: bigint }
  | { type: 'S'; value: string }
  | { type: 'd'; values: number[]; compressed?: boolean }
  | { type: 'i'; values: number[]; compressed?: boolean };

interface BinaryNodeSpec {
  name: string;
  props?: BinaryProp[];
  children?: BinaryNodeSpec[];
}

function encodeBinaryProperty(prop: BinaryProp): Uint8Array {
  if (prop.type === 'L') {
    const buf = new Uint8Array(9);
    buf[0] = 'L'.charCodeAt(0);
    new DataView(buf.buffer).setBigInt64(1, prop.value, true);
    return buf;
  }
  if (prop.type === 'S') {
    const textBytes = new TextEncoder().encode(prop.value);
    const buf = new Uint8Array(5 + textBytes.byteLength);
    buf[0] = 'S'.charCodeAt(0);
    new DataView(buf.buffer).setUint32(1, textBytes.byteLength, true);
    buf.set(textBytes, 5);
    return buf;
  }

  const rawBytes =
    prop.type === 'd'
      ? new Uint8Array(new Float64Array(prop.values).buffer)
      : new Uint8Array(new Int32Array(prop.values).buffer);
  const payload = prop.compressed ? zlibSync(rawBytes) : rawBytes;
  const buf = new Uint8Array(1 + 12 + payload.byteLength);
  buf[0] = prop.type.charCodeAt(0);
  const view = new DataView(buf.buffer);
  view.setUint32(1, prop.values.length, true);
  view.setUint32(5, prop.compressed ? 1 : 0, true);
  view.setUint32(9, payload.byteLength, true);
  buf.set(payload, 13);
  return buf;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function buildBinaryFbx(version: number, rootNodes: BinaryNodeSpec[]): ArrayBuffer {
  const is64 = version >= 7500;
  const headerSize = is64 ? 25 : 13;

  function encodeNode(spec: BinaryNodeSpec, baseOffset: number): Uint8Array {
    const nameBytes = new TextEncoder().encode(spec.name);
    const propBytes = concatBytes((spec.props ?? []).map(encodeBinaryProperty));
    const childStart = baseOffset + headerSize + nameBytes.byteLength + propBytes.byteLength;

    const childChunks: Uint8Array[] = [];
    let cursor = childStart;
    if (spec.children && spec.children.length > 0) {
      for (const child of spec.children) {
        const encodedChild = encodeNode(child, cursor);
        childChunks.push(encodedChild);
        cursor += encodedChild.byteLength;
      }
      childChunks.push(new Uint8Array(headerSize));
      cursor += headerSize;
    }

    const endOffset = cursor;
    const nodeHeader = new Uint8Array(headerSize);
    const view = new DataView(nodeHeader.buffer);
    if (is64) {
      view.setBigUint64(0, BigInt(endOffset), true);
      view.setBigUint64(8, BigInt(spec.props?.length ?? 0), true);
      view.setBigUint64(16, BigInt(propBytes.byteLength), true);
      view.setUint8(24, nameBytes.byteLength);
    } else {
      view.setUint32(0, endOffset, true);
      view.setUint32(4, spec.props?.length ?? 0, true);
      view.setUint32(8, propBytes.byteLength, true);
      view.setUint8(12, nameBytes.byteLength);
    }

    return concatBytes([nodeHeader, nameBytes, propBytes, ...childChunks]);
  }

  const magic = new TextEncoder().encode('Kaydara FBX Binary  \0');
  const fileHeader = new Uint8Array(27);
  fileHeader.set(magic, 0);
  fileHeader[21] = 0x1a;
  fileHeader[22] = 0x00;
  new DataView(fileHeader.buffer).setUint32(23, version, true);

  const chunks: Uint8Array[] = [fileHeader];
  let cursor = fileHeader.byteLength;
  for (const node of rootNodes) {
    const encoded = encodeNode(node, cursor);
    chunks.push(encoded);
    cursor += encoded.byteLength;
  }
  chunks.push(new Uint8Array(headerSize));
  chunks.push(new Uint8Array(160));

  const bytes = concatBytes(chunks);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

describe('parseFbxOriginalFaces', () => {
  it('parses an ASCII FBX 6-quad cube into 8 vertices, 12 edges, and 6 quads', () => {
    const buffer = new TextEncoder().encode(ASCII_QUAD_CUBE_FBX).buffer;
    const meshes = parseFbxOriginalFaces(buffer);

    expect(meshes).not.toBeNull();
    expect(meshes!.length).toBe(1);
    expect(meshes![0]!.meshName).toBe('CubeModel');
    expect(meshes![0]!.faces.length).toBe(6);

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

    expect(stats.vertexCount).toBe(8);
    expect(stats.edgeCount).toBe(12);
    expect(stats.triangleCount).toBe(0);
    expect(stats.quadCount).toBe(6);
    expect(stats.ngonCount).toBe(0);
  });

  it('parses ASCII FBX n-gons and triangles accurately', () => {
    const buffer = new TextEncoder().encode(ASCII_NGON_FBX).buffer;
    const meshes = parseFbxOriginalFaces(buffer);

    expect(meshes).not.toBeNull();
    expect(meshes!.length).toBe(1);
    expect(meshes![0]!.meshName).toBe('PolyMesh');
    expect(meshes![0]!.faces).toEqual([
      [0, 1, 2, 3, 4],
      [1, 5, 2],
    ]);
  });

  it('parses zlib-compressed Binary FBX 7.4 quad cube accurately', () => {
    const cubeVertices = [
      -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1,
      -1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1,
    ];
    const cubeIndices = [
      0, 1, 2, -4, 4, 7, 6, -6, 0, 3, 7, -5,
      1, 5, 6, -3, 3, 2, 6, -8, 0, 4, 5, -2,
    ];

    const buffer = buildBinaryFbx(7400, [
      {
        name: 'Objects',
        children: [
          {
            name: 'Geometry',
            props: [
              { type: 'L', value: 100n },
              { type: 'S', value: 'CubeGeo\x00\x01Geometry' },
              { type: 'S', value: 'Mesh' },
            ],
            children: [
              { name: 'Vertices', props: [{ type: 'd', values: cubeVertices, compressed: true }] },
              {
                name: 'PolygonVertexIndex',
                props: [{ type: 'i', values: cubeIndices, compressed: true }],
              },
            ],
          },
          {
            name: 'Model',
            props: [
              { type: 'L', value: 200n },
              { type: 'S', value: 'BinaryCube\x00\x01Model' },
              { type: 'S', value: 'Mesh' },
            ],
          },
        ],
      },
      {
        name: 'Connections',
        children: [
          {
            name: 'C',
            props: [
              { type: 'S', value: 'OO' },
              { type: 'L', value: 100n },
              { type: 'L', value: 200n },
            ],
          },
        ],
      },
    ]);

    const meshes = parseFbxOriginalFaces(buffer);

    expect(meshes).not.toBeNull();
    expect(meshes!.length).toBe(1);
    expect(meshes![0]!.meshName).toBe('BinaryCube');
    expect(meshes![0]!.vertexPositions.length).toBe(24);
    expect(meshes![0]!.faces.length).toBe(6);
    expect(meshes![0]!.faces.every((face) => face.length === 4)).toBe(true);
  });

  it('parses Binary FBX 7.5 with 64-bit node offsets accurately', () => {
    const buffer = buildBinaryFbx(7500, [
      {
        name: 'Objects',
        children: [
          {
            name: 'Geometry',
            props: [
              { type: 'L', value: 10n },
              { type: 'S', value: 'QuadGeo\x00\x01Geometry' },
              { type: 'S', value: 'Mesh' },
            ],
            children: [
              {
                name: 'Vertices',
                props: [{ type: 'd', values: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0] }],
              },
              {
                name: 'PolygonVertexIndex',
                props: [{ type: 'i', values: [0, 1, 2, -4] }],
              },
            ],
          },
          {
            name: 'Model',
            props: [
              { type: 'L', value: 20n },
              { type: 'S', value: 'Quad75\x00\x01Model' },
              { type: 'S', value: 'Mesh' },
            ],
          },
        ],
      },
      {
        name: 'Connections',
        children: [
          {
            name: 'C',
            props: [
              { type: 'S', value: 'OO' },
              { type: 'L', value: 10n },
              { type: 'L', value: 20n },
            ],
          },
        ],
      },
    ]);

    const meshes = parseFbxOriginalFaces(buffer);

    expect(meshes).not.toBeNull();
    expect(meshes!.length).toBe(1);
    expect(meshes![0]!.meshName).toBe('Quad75');
    expect(meshes![0]!.faces).toEqual([[0, 1, 2, 3]]);
  });
});
