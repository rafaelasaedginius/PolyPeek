import { LoadingManager } from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import type { ModelDocument, ModelMetadata } from '../core';
import {
  createCompanionTextureLookup,
  detachMissingTextures,
  isEmbeddedOrBlobUrl,
  labelMatchedTextures,
  MISSING_TEXTURE_DATA_URI,
} from './companionTextures';
import { createModelDisposer } from './dispose';
import { ensureVertexNormals } from './normalizeGeometry';
import { parseFbxOriginalFaces } from './parseFbxOriginalFaces';
import type { LoaderContext, ModelLoaderAdapter } from './types';

const FBX_BINARY_MAGIC = 'Kaydara FBX Binary  \0';
const FBX_MIN_BINARY_BYTES = 27;

function isBinaryFbx(buffer: ArrayBuffer): boolean {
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

function formatFbxVersion(rawVersion: number): string {
  const major = Math.floor(rawVersion / 1000);
  const minor = Math.floor((rawVersion % 1000) / 100);
  return `${major}.${minor}`;
}

function formatUnitScaleFactor(scale: number): string {
  if (Math.abs(scale - 1) < 0.001) {
    return 'cm';
  }
  if (Math.abs(scale - 100) < 0.01) {
    return 'm';
  }
  if (Math.abs(scale - 0.1) < 0.001) {
    return 'mm';
  }
  if (Math.abs(scale - 2.54) < 0.01) {
    return 'in';
  }
  if (Math.abs(scale - 30.48) < 0.05) {
    return 'ft';
  }
  return `${scale} cm`;
}

function formatUpAxis(code: number): string | null {
  if (code === 0) {
    return 'X';
  }
  if (code === 1) {
    return 'Y';
  }
  if (code === 2) {
    return 'Z';
  }
  return null;
}

function extractAsciiFbxMetadata(text: string): ModelMetadata {
  const creatorMatch = /Creator:\s*"([^"]+)"/.exec(text);
  const versionMatch = /FBXVersion:\s*(\d+)/.exec(text);
  const upAxisMatch = /P:\s*"UpAxis",\s*"int",\s*"Integer",\s*"",\s*(-?\d+)/.exec(text);
  const unitMatch = /P:\s*"UnitScaleFactor",\s*"double",\s*"Number",\s*"",\s*([0-9.eE+-]+)/.exec(
    text,
  );

  const versionNum = versionMatch?.[1] ? Number(versionMatch[1]) : NaN;
  const upAxisNum = upAxisMatch?.[1] ? Number(upAxisMatch[1]) : NaN;
  const unitNum = unitMatch?.[1] ? Number(unitMatch[1]) : NaN;

  return {
    generator: creatorMatch?.[1]?.trim() || null,
    version: Number.isFinite(versionNum) ? formatFbxVersion(versionNum) : null,
    upAxis: Number.isFinite(upAxisNum) ? formatUpAxis(upAxisNum) : null,
    units: Number.isFinite(unitNum) ? formatUnitScaleFactor(unitNum) : null,
  };
}

function extractBinaryFbxMetadata(
  buffer: ArrayBuffer,
  unitScaleFactor: unknown,
): ModelMetadata {
  const view = new DataView(buffer);
  const rawVersion = view.getUint32(23, true);
  const units =
    typeof unitScaleFactor === 'number' && Number.isFinite(unitScaleFactor)
      ? formatUnitScaleFactor(unitScaleFactor)
      : null;

  return {
    generator: null,
    version: rawVersion > 0 ? formatFbxVersion(rawVersion) : null,
    upAxis: null,
    units,
  };
}

export const fbxAdapter: ModelLoaderAdapter = {
  format: 'fbx',
  extensions: ['fbx'],
  async load(context: LoaderContext): Promise<ModelDocument> {
    const buffer = await context.primaryFile.arrayBuffer();
    const binary = isBinaryFbx(buffer);
    let asciiText = '';

    if (!binary) {
      asciiText = new TextDecoder().decode(buffer);
      if (!asciiText.includes('FBXHeaderExtension')) {
        throw new Error(
          `Invalid or corrupted FBX file "${context.primaryFile.name}": unrecognized FBX header.`,
        );
      }
    }

    const warnings = [...context.warnings];
    const textureLookup = createCompanionTextureLookup(
      context.companionFiles,
      context.trackObjectUrl,
    );

    let parsedRoot: ReturnType<FBXLoader['parse']> | null = null;
    const manager = new LoadingManager();
    manager.setURLModifier((url: string) => {
      if (isEmbeddedOrBlobUrl(url)) {
        return url;
      }
      const resolved = textureLookup.resolveTextureUrl(url);
      if (resolved) {
        return resolved;
      }
      textureLookup.recordMissing(url);
      return MISSING_TEXTURE_DATA_URI;
    });
    manager.onLoad = () => {
      if (parsedRoot) {
        detachMissingTextures(parsedRoot);
        labelMatchedTextures(parsedRoot, textureLookup);
      }
    };

    const loader = new FBXLoader(manager);
    try {
      parsedRoot = loader.parse(buffer, '');
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unexpected FBX parser error.';
      throw new Error(`Failed to parse FBX file "${context.primaryFile.name}": ${detail}`);
    }

    ensureVertexNormals(parsedRoot);
    detachMissingTextures(parsedRoot);
    labelMatchedTextures(parsedRoot, textureLookup);
    warnings.push(...textureLookup.getMissingTextureWarnings());

    const metadata = binary
      ? extractBinaryFbxMetadata(buffer, parsedRoot.userData['unitScaleFactor'])
      : extractAsciiFbxMetadata(asciiText);

    const originalFaces = parseFbxOriginalFaces(buffer, binary ? undefined : asciiText);

    return {
      object: parsedRoot,
      file: {
        name: context.primaryFile.name,
        format: 'fbx',
        sizeBytes: context.primaryFile.size,
      },
      originalFaces,
      metadata,
      warnings,
      dispose: createModelDisposer(parsedRoot, [...context.objectUrls]),
    };
  },
};
