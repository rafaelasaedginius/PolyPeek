import { LoadingManager } from 'three';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import type { ModelDocument, ModelMetadata } from '../core';
import {
  createCompanionTextureLookup,
  createHeadlessTextureHandler,
  extractBasename,
  isEmbeddedOrBlobUrl,
  labelMatchedTextures,
  MISSING_TEXTURE_DATA_URI,
  type CompanionTextureLookup,
} from './companionTextures';
import { createModelDisposer } from './dispose';
import { ensureVertexNormals } from './normalizeGeometry';
import { parseObjOriginalFaces } from './parseObjOriginalFaces';
import type { LoaderContext, ModelLoaderAdapter } from './types';

const MTL_TEXTURE_DIRECTIVES = new Set([
  'map_ka',
  'map_kd',
  'map_ks',
  'map_ke',
  'map_ns',
  'map_d',
  'map_bump',
  'bump',
  'disp',
  'decal',
  'refl',
  'norm',
  'map_pr',
  'map_pm',
  'map_ps',
]);

const MTL_OPTION_ARITY: Record<string, number> = {
  '-blendu': 1,
  '-blendv': 1,
  '-boost': 1,
  '-cc': 1,
  '-clamp': 1,
  '-imfchan': 1,
  '-bm': 1,
  '-texres': 1,
  '-type': 1,
  '-mm': 2,
  '-o': 3,
  '-s': 3,
  '-t': 3,
};

function hasObjVertices(objText: string): boolean {
  return /^\s*v\s+-?\d/m.test(objText);
}

function extractObjMetadata(objText: string): ModelMetadata {
  const lines = objText.split(/\r?\n/, 25);
  let generator: string | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed.startsWith('#')) {
      continue;
    }
    const content = trimmed.replace(/^#+\s*/, '').trim();
    if (!content) {
      continue;
    }
    if (/(blender|maya|3ds\s*max|cinema\s*4d|houdini|zbrush|modo|rhino|sketchup|exported)/i.test(content)) {
      generator = content;
      break;
    }
  }

  return {
    generator,
    version: null,
    upAxis: null,
    units: null,
  };
}

function extractMtlReferences(objText: string): string[] {
  const refs: string[] = [];
  const seen = new Set<string>();
  const lines = objText.split(/\r?\n/);

  for (const rawLine of lines) {
    const match = /^\s*mtllib\s+(.+)$/i.exec(rawLine);
    const value = match?.[1]?.trim();
    if (!value) {
      continue;
    }
    const basename = extractBasename(value);
    const key = basename.toLowerCase();
    if (basename && !seen.has(key)) {
      seen.add(key);
      refs.push(basename);
    }
  }

  return refs;
}

function extractMtlTexturePath(rawArgs: string): string {
  const tokens = rawArgs.trim().split(/\s+/);
  let index = 0;

  while (index < tokens.length) {
    const token = tokens[index];
    if (!token) {
      break;
    }
    const optionKey = token.toLowerCase();
    const arity = MTL_OPTION_ARITY[optionKey];
    if (arity !== undefined) {
      index += 1;
      for (let arg = 0; arg < arity && index < tokens.length; arg += 1) {
        const candidate = tokens[index];
        if (!candidate || (arg > 0 && !/^[+-]?\d*\.?\d+([eE][+-]?\d+)?$/.test(candidate))) {
          break;
        }
        index += 1;
      }
      continue;
    }
    break;
  }

  return tokens.slice(index).join(' ').trim();
}

function sanitizeMtlText(mtlText: string, lookup: CompanionTextureLookup): string {
  const lines = mtlText.split(/\r?\n/);
  const output: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const spaceIndex = trimmed.search(/\s/);
    if (spaceIndex > 0) {
      const directive = trimmed.slice(0, spaceIndex).toLowerCase();
      if (MTL_TEXTURE_DIRECTIVES.has(directive)) {
        const args = trimmed.slice(spaceIndex + 1);
        const texturePath = extractMtlTexturePath(args);
        if (texturePath && !isEmbeddedOrBlobUrl(texturePath) && !lookup.hasTexture(texturePath)) {
          lookup.recordMissing(texturePath);
          continue;
        }
      }
    }
    output.push(line);
  }

  return output.join('\n');
}

function findMatchingMtlFiles(
  mtlRefs: readonly string[],
  companionFiles: readonly File[],
  warnings: string[],
): File[] {
  const companionMtls = companionFiles.filter((file) =>
    extractBasename(file.name).toLowerCase().endsWith('.mtl'),
  );

  if (mtlRefs.length === 0) {
    return companionMtls.slice(0, 1);
  }

  const mtlByKey = new Map<string, File>();
  for (const file of companionMtls) {
    mtlByKey.set(extractBasename(file.name).toLowerCase(), file);
  }

  const matched: File[] = [];
  const missing: string[] = [];

  for (const ref of mtlRefs) {
    const match = mtlByKey.get(ref.toLowerCase());
    if (match) {
      matched.push(match);
    } else {
      missing.push(ref);
    }
  }

  if (matched.length === 0 && companionMtls.length === 1 && companionMtls[0]) {
    matched.push(companionMtls[0]);
  } else if (missing.length > 0) {
    const label = missing.length === 1 ? 'Missing material file' : 'Missing material files';
    warnings.push(`${label}: ${missing.join(', ')}`);
  }

  return matched;
}

export const objAdapter: ModelLoaderAdapter = {
  format: 'obj',
  extensions: ['obj'],
  async load(context: LoaderContext): Promise<ModelDocument> {
    const objText = await context.primaryFile.text();
    if (!hasObjVertices(objText)) {
      throw new Error(
        `Invalid or empty OBJ file "${context.primaryFile.name}": no vertex definitions found.`,
      );
    }

    const warnings = [...context.warnings];
    const textureLookup = createCompanionTextureLookup(
      context.companionFiles,
      context.trackObjectUrl,
    );

    const manager = new LoadingManager();
    if (typeof document === 'undefined') {
      const headlessHandler = createHeadlessTextureHandler(manager);
      manager.addHandler(/\.(png|jpe?g)$/i, headlessHandler);
      manager.addHandler(/^blob:/i, headlessHandler);
    }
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

    const mtlRefs = extractMtlReferences(objText);
    const matchedMtls = findMatchingMtlFiles(mtlRefs, context.companionFiles, warnings);

    const objLoader = new OBJLoader(manager);
    if (matchedMtls.length > 0) {
      const mtlTexts = await Promise.all(matchedMtls.map((file) => file.text()));
      const combinedMtl = mtlTexts
        .map((text) => sanitizeMtlText(text, textureLookup))
        .join('\n');
      const mtlLoader = new MTLLoader(manager);
      mtlLoader.setMaterialOptions({ ignoreZeroRGBs: true });
      const materials = mtlLoader.parse(combinedMtl, '');
      materials.preload();
      objLoader.setMaterials(materials);
    }

    let root;
    try {
      root = objLoader.parse(objText);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unexpected OBJ parser error.';
      throw new Error(`Failed to parse OBJ file "${context.primaryFile.name}": ${detail}`);
    }

    ensureVertexNormals(root);
    labelMatchedTextures(root, textureLookup);
    warnings.push(...textureLookup.getMissingTextureWarnings());

    const originalFaces = parseObjOriginalFaces(objText);

    return {
      object: root,
      file: {
        name: context.primaryFile.name,
        format: 'obj',
        sizeBytes: context.primaryFile.size,
      },
      originalFaces: originalFaces.length > 0 ? originalFaces : null,
      metadata: extractObjMetadata(objText),
      warnings,
      dispose: createModelDisposer(root, [...context.objectUrls]),
    };
  },
};
