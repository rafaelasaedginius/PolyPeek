import { PropertyBinding } from 'three';
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import type { OriginalMeshFaces } from '../core';

const FBX_BINARY_MAGIC = 'Kaydara FBX Binary  \0';
const FBX_MIN_BINARY_BYTES = 27;

interface ParsedGeometryRecord {
  id: string;
  name: string;
  vertices: Float32Array;
  faces: number[][];
}

function isBinaryFbxBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < FBX_MIN_BINARY_BYTES) {
    return false;
  }
  const bytes = new Uint8Array(buffer, 0, FBX_BINARY_MAGIC.length);
  for (let i = 0; i < FBX_BINARY_MAGIC.length; i += 1) {
    if (bytes[i] !== FBX_BINARY_MAGIC.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

function sanitizeFbxNodeName(rawName: string): string {
  let clean = rawName;
  const nullSep = clean.indexOf('\x00\x01');
  if (nullSep >= 0) {
    clean = clean.slice(0, nullSep);
  }
  const scopeSep = clean.indexOf('::');
  if (scopeSep >= 0) {
    clean = clean.slice(scopeSep + 2);
  }
  clean = clean.trim();
  return clean.length > 0 ? PropertyBinding.sanitizeNodeName(clean) : '';
}

export function decodeFbxPolygonVertexIndices(indices: ArrayLike<number>): number[][] {
  const faces: number[][] = [];
  let currentFace: number[] = [];

  for (let i = 0; i < indices.length; i += 1) {
    const raw = indices[i];
    if (raw === undefined) {
      continue;
    }
    if (raw < 0) {
      currentFace.push(raw ^ -1);
      if (currentFace.length >= 3) {
        faces.push(currentFace);
      }
      currentFace = [];
    } else {
      currentFace.push(raw);
    }
  }

  return faces;
}

function bindGeometriesToModels(
  geometries: Map<string, ParsedGeometryRecord>,
  models: Map<string, string>,
  geoToModels: Map<string, string[]>,
): OriginalMeshFaces[] | null {
  const results: OriginalMeshFaces[] = [];

  for (const [geoId, geo] of geometries) {
    if (geo.vertices.length === 0 || geo.faces.length === 0) {
      continue;
    }

    const connectedModelIds = geoToModels.get(geoId);
    if (connectedModelIds && connectedModelIds.length > 0) {
      for (const modelId of connectedModelIds) {
        const modelName = models.get(modelId) ?? geo.name;
        results.push({
          meshName: modelName,
          vertexPositions: geo.vertices,
          faces: geo.faces,
        });
      }
    } else {
      results.push({
        meshName: geo.name,
        vertexPositions: geo.vertices,
        faces: geo.faces,
      });
    }
  }

  return results.length > 0 ? results : null;
}

function findMatchingBrace(text: string, openBraceIndex: number): number {
  let depth = 0;
  let inQuotes = false;

  for (let i = openBraceIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) {
      continue;
    }
    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }

  return -1;
}

function parseAsciiNumberArray(block: string, sectionName: string): number[] | null {
  const pattern = new RegExp(`${sectionName}:\\s*\\*\\d+\\s*\\{`);
  const match = pattern.exec(block);
  if (!match) {
    return null;
  }
  const openBrace = match.index + match[0].length - 1;
  const closeBrace = findMatchingBrace(block, openBrace);
  if (closeBrace < 0) {
    return null;
  }

  const inner = block.slice(openBrace + 1, closeBrace);
  const aMatch = /\ba:\s*([\s\S]*)/.exec(inner);
  const rawList = aMatch?.[1];
  if (!rawList) {
    return null;
  }

  const values: number[] = [];
  const numberRegex = /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  let numMatch = numberRegex.exec(rawList);
  while (numMatch !== null) {
    values.push(Number(numMatch[0]));
    numMatch = numberRegex.exec(rawList);
  }
  return values;
}

function parseAsciiFbxOriginalFaces(text: string): OriginalMeshFaces[] | null {
  const geometries = new Map<string, ParsedGeometryRecord>();
  const models = new Map<string, string>();
  const geoToModels = new Map<string, string[]>();

  const geoHeaderRegex = /Geometry:\s*(\d+)\s*,\s*"([^"]*)"\s*,\s*"Mesh"\s*\{/g;
  let geoMatch = geoHeaderRegex.exec(text);
  while (geoMatch !== null) {
    const id = geoMatch[1];
    const rawName = geoMatch[2] ?? '';
    const openBrace = geoMatch.index + geoMatch[0].length - 1;
    const closeBrace = findMatchingBrace(text, openBrace);
    if (id && closeBrace > openBrace) {
      const body = text.slice(openBrace + 1, closeBrace);
      const rawVertices = parseAsciiNumberArray(body, 'Vertices');
      const rawIndices = parseAsciiNumberArray(body, 'PolygonVertexIndex');
      if (rawVertices && rawIndices && rawVertices.length >= 9 && rawIndices.length >= 3) {
        geometries.set(id, {
          id,
          name: sanitizeFbxNodeName(rawName),
          vertices: new Float32Array(rawVertices),
          faces: decodeFbxPolygonVertexIndices(rawIndices),
        });
      }
      geoHeaderRegex.lastIndex = closeBrace + 1;
    }
    geoMatch = geoHeaderRegex.exec(text);
  }

  const modelHeaderRegex = /Model:\s*(\d+)\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\{/g;
  let modelMatch = modelHeaderRegex.exec(text);
  while (modelMatch !== null) {
    const id = modelMatch[1];
    const rawName = modelMatch[2] ?? '';
    if (id) {
      models.set(id, sanitizeFbxNodeName(rawName));
    }
    modelMatch = modelHeaderRegex.exec(text);
  }

  const connRegex = /C:\s*"OO"\s*,\s*(\d+)\s*,\s*(\d+)/g;
  let connMatch = connRegex.exec(text);
  while (connMatch !== null) {
    const childId = connMatch[1];
    const parentId = connMatch[2];
    if (childId && parentId && geometries.has(childId) && models.has(parentId)) {
      const existing = geoToModels.get(childId);
      if (existing) {
        existing.push(parentId);
      } else {
        geoToModels.set(childId, [parentId]);
      }
    }
    connMatch = connRegex.exec(text);
  }

  return bindGeometriesToModels(geometries, models, geoToModels);
}

class FbxBinaryCursor {
  private readonly view: DataView;
  private readonly bytes: Uint8Array;
  private readonly decoder = new TextDecoder();
  offset = 0;

  constructor(buffer: ArrayBuffer) {
    this.view = new DataView(buffer);
    this.bytes = new Uint8Array(buffer);
  }

  get length(): number {
    return this.bytes.byteLength;
  }

  readUint8(): number {
    const value = this.view.getUint8(this.offset);
    this.offset += 1;
    return value;
  }

  readUint32(): number {
    const value = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return value;
  }

  readInt32(): number {
    const value = this.view.getInt32(this.offset, true);
    this.offset += 4;
    return value;
  }

  readInt64String(): string {
    const value = this.view.getBigInt64(this.offset, true);
    this.offset += 8;
    return value.toString();
  }

  readUint64Number(): number {
    const value = this.view.getBigUint64(this.offset, true);
    this.offset += 8;
    return Number(value);
  }

  readString(length: number): string {
    const slice = this.bytes.subarray(this.offset, this.offset + length);
    this.offset += length;
    return this.decoder.decode(slice);
  }

  readBytes(length: number): Uint8Array {
    const slice = this.bytes.subarray(this.offset, this.offset + length);
    this.offset += length;
    return slice;
  }
}

type BinaryPropValue = string | number | Float32Array | Int32Array | null;

function readBinaryProperty(cursor: FbxBinaryCursor): BinaryPropValue {
  const typeCode = String.fromCharCode(cursor.readUint8());

  switch (typeCode) {
    case 'Y':
      cursor.offset += 2;
      return null;
    case 'C':
      cursor.offset += 1;
      return null;
    case 'I':
      return cursor.readInt32();
    case 'F':
      cursor.offset += 4;
      return null;
    case 'D':
      cursor.offset += 8;
      return null;
    case 'L':
      return cursor.readInt64String();
    case 'S': {
      const len = cursor.readUint32();
      return cursor.readString(len);
    }
    case 'R': {
      const len = cursor.readUint32();
      cursor.offset += len;
      return null;
    }
    case 'd':
    case 'f':
    case 'i':
    case 'l':
    case 'b':
    case 'c': {
      const arrayLength = cursor.readUint32();
      const encoding = cursor.readUint32();
      const compressedLength = cursor.readUint32();
      const rawSlice = cursor.readBytes(compressedLength);

      if (typeCode !== 'd' && typeCode !== 'f' && typeCode !== 'i') {
        return null;
      }

      const inflated = encoding === 1 ? unzlibSync(rawSlice) : rawSlice;
      const view = new DataView(inflated.buffer, inflated.byteOffset, inflated.byteLength);

      if (typeCode === 'd') {
        const out = new Float32Array(arrayLength);
        for (let i = 0; i < arrayLength; i += 1) {
          out[i] = view.getFloat64(i * 8, true);
        }
        return out;
      }

      if (typeCode === 'f') {
        const out = new Float32Array(arrayLength);
        for (let i = 0; i < arrayLength; i += 1) {
          out[i] = view.getFloat32(i * 4, true);
        }
        return out;
      }

      const out = new Int32Array(arrayLength);
      for (let i = 0; i < arrayLength; i += 1) {
        out[i] = view.getInt32(i * 4, true);
      }
      return out;
    }
    default:
      throw new Error(`Unsupported FBX binary property type: ${typeCode}`);
  }
}

interface BinaryNodeHeader {
  endOffset: number;
  numProperties: number;
  propertyListLen: number;
  name: string;
}

function readBinaryNodeHeader(cursor: FbxBinaryCursor, is64Bit: boolean): BinaryNodeHeader | null {
  const minHeaderBytes = is64Bit ? 25 : 13;
  if (cursor.offset + minHeaderBytes > cursor.length) {
    return null;
  }

  const endOffset = is64Bit ? cursor.readUint64Number() : cursor.readUint32();
  const numProperties = is64Bit ? cursor.readUint64Number() : cursor.readUint32();
  const propertyListLen = is64Bit ? cursor.readUint64Number() : cursor.readUint32();
  const nameLen = cursor.readUint8();

  if (endOffset === 0) {
    return null;
  }

  const name = cursor.readString(nameLen);
  return { endOffset, numProperties, propertyListLen, name };
}

function parseBinaryGeometryNode(
  cursor: FbxBinaryCursor,
  endOffset: number,
  is64Bit: boolean,
): { vertices: Float32Array | null; faces: number[][] | null } {
  let vertices: Float32Array | null = null;
  let faces: number[][] | null = null;
  const nullRecordSize = is64Bit ? 25 : 13;

  while (cursor.offset + nullRecordSize <= endOffset) {
    const child = readBinaryNodeHeader(cursor, is64Bit);
    if (!child) {
      break;
    }

    if (child.name === 'Vertices' && child.numProperties >= 1) {
      const prop = readBinaryProperty(cursor);
      if (prop instanceof Float32Array) {
        vertices = prop;
      }
    } else if (child.name === 'PolygonVertexIndex' && child.numProperties >= 1) {
      const prop = readBinaryProperty(cursor);
      if (prop instanceof Int32Array) {
        faces = decodeFbxPolygonVertexIndices(prop);
      }
    }

    cursor.offset = child.endOffset;
  }

  return { vertices, faces };
}

function parseBinaryFbxOriginalFaces(buffer: ArrayBuffer): OriginalMeshFaces[] | null {
  const cursor = new FbxBinaryCursor(buffer);
  cursor.offset = 23;
  const version = cursor.readUint32();
  const is64Bit = version >= 7500;
  const nullRecordSize = is64Bit ? 25 : 13;

  const geometries = new Map<string, ParsedGeometryRecord>();
  const models = new Map<string, string>();
  const rawConnections: [string, string][] = [];

  while (cursor.offset + nullRecordSize <= cursor.length) {
    const topNode = readBinaryNodeHeader(cursor, is64Bit);
    if (!topNode) {
      break;
    }

    if (topNode.name === 'Objects') {
      cursor.offset += topNode.propertyListLen;
      while (cursor.offset + nullRecordSize <= topNode.endOffset) {
        const objNode = readBinaryNodeHeader(cursor, is64Bit);
        if (!objNode) {
          break;
        }

        if (objNode.name === 'Geometry' && objNode.numProperties >= 3) {
          const propsStart = cursor.offset;
          const idProp = readBinaryProperty(cursor);
          const nameProp = readBinaryProperty(cursor);
          const typeProp = readBinaryProperty(cursor);
          cursor.offset = propsStart + objNode.propertyListLen;

          if (typeProp === 'Mesh' && idProp !== null) {
            const id = String(idProp);
            const rawName = typeof nameProp === 'string' ? nameProp : '';
            const { vertices, faces } = parseBinaryGeometryNode(cursor, objNode.endOffset, is64Bit);
            if (vertices && faces && vertices.length >= 9 && faces.length > 0) {
              geometries.set(id, {
                id,
                name: sanitizeFbxNodeName(rawName),
                vertices,
                faces,
              });
            }
          }
        } else if (objNode.name === 'Model' && objNode.numProperties >= 2) {
          const idProp = readBinaryProperty(cursor);
          const nameProp = readBinaryProperty(cursor);
          if (idProp !== null) {
            const id = String(idProp);
            const rawName = typeof nameProp === 'string' ? nameProp : '';
            models.set(id, sanitizeFbxNodeName(rawName));
          }
        }

        cursor.offset = objNode.endOffset;
      }
    } else if (topNode.name === 'Connections') {
      cursor.offset += topNode.propertyListLen;
      while (cursor.offset + nullRecordSize <= topNode.endOffset) {
        const connNode = readBinaryNodeHeader(cursor, is64Bit);
        if (!connNode) {
          break;
        }
        if (connNode.name === 'C' && connNode.numProperties >= 3) {
          const kind = readBinaryProperty(cursor);
          const childId = readBinaryProperty(cursor);
          const parentId = readBinaryProperty(cursor);
          if (kind === 'OO' && childId !== null && parentId !== null) {
            rawConnections.push([String(childId), String(parentId)]);
          }
        }
        cursor.offset = connNode.endOffset;
      }
    }

    cursor.offset = topNode.endOffset;
  }

  const geoToModels = new Map<string, string[]>();
  for (const [childId, parentId] of rawConnections) {
    if (geometries.has(childId) && models.has(parentId)) {
      const existing = geoToModels.get(childId);
      if (existing) {
        existing.push(parentId);
      } else {
        geoToModels.set(childId, [parentId]);
      }
    }
  }

  return bindGeometriesToModels(geometries, models, geoToModels);
}

export function parseFbxOriginalFaces(
  buffer: ArrayBuffer,
  asciiText?: string,
): OriginalMeshFaces[] | null {
  try {
    if (isBinaryFbxBuffer(buffer)) {
      return parseBinaryFbxOriginalFaces(buffer);
    }
    const text = asciiText ?? new TextDecoder().decode(buffer);
    return parseAsciiFbxOriginalFaces(text);
  } catch {
    return null;
  }
}
