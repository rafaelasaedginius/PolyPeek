import { Loader, LoadingManager, Material, Object3D, Texture } from 'three';

export const MISSING_TEXTURE_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

const TEXTURE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg']);

const MATERIAL_TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'bumpMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'specularMap',
  'displacementMap',
  'lightMap',
] as const;

export function extractBasename(rawPath: string): string {
  const cleaned = rawPath
    .trim()
    .replace(/^["']|["']$/g, '')
    .split(/[?#]/)[0] ?? '';
  const normalized = cleaned.replace(/\\/g, '/');
  const lastSlash = normalized.lastIndexOf('/');
  const basename = lastSlash >= 0 ? normalized.slice(lastSlash + 1) : normalized;
  try {
    return decodeURIComponent(basename);
  } catch {
    return basename;
  }
}

export function isEmbeddedOrBlobUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return trimmed.startsWith('blob:') || trimmed.startsWith('data:');
}

export interface CompanionTextureLookup {
  hasTexture: (referencePath: string) => boolean;
  resolveTextureUrl: (referencePath: string) => string | null;
  getMatchedFileName: (url: string) => string | null;
  recordMissing: (referencePath: string) => void;
  getMissingTextureWarnings: () => string[];
}

export function createCompanionTextureLookup(
  companionFiles: readonly File[],
  trackObjectUrl: (url: string) => string,
): CompanionTextureLookup {
  const filesByKey = new Map<string, File>();
  for (const file of companionFiles) {
    const basename = extractBasename(file.name);
    const dotIndex = basename.lastIndexOf('.');
    const ext = dotIndex >= 0 ? basename.slice(dotIndex + 1).toLowerCase() : '';
    if (TEXTURE_EXTENSIONS.has(ext)) {
      filesByKey.set(basename.toLowerCase(), file);
    }
  }

  const resolvedUrls = new Map<string, string>();
  const urlToFileName = new Map<string, string>();
  const missingByKey = new Map<string, string>();

  return {
    hasTexture(referencePath: string): boolean {
      const basename = extractBasename(referencePath);
      if (!basename) {
        return false;
      }
      return filesByKey.has(basename.toLowerCase());
    },

    resolveTextureUrl(referencePath: string): string | null {
      const basename = extractBasename(referencePath);
      if (!basename) {
        return null;
      }
      const key = basename.toLowerCase();
      const existingUrl = resolvedUrls.get(key);
      if (existingUrl) {
        return existingUrl;
      }
      const file = filesByKey.get(key);
      if (!file) {
        return null;
      }
      const url = trackObjectUrl(URL.createObjectURL(file));
      resolvedUrls.set(key, url);
      urlToFileName.set(url, extractBasename(file.name));
      return url;
    },

    getMatchedFileName(url: string): string | null {
      return urlToFileName.get(url) ?? null;
    },

    recordMissing(referencePath: string): void {
      const basename = extractBasename(referencePath);
      if (!basename) {
        return;
      }
      const key = basename.toLowerCase();
      if (!missingByKey.has(key)) {
        missingByKey.set(key, basename);
      }
    },

    getMissingTextureWarnings(): string[] {
      const missing = Array.from(missingByKey.values());
      if (missing.length === 0) {
        return [];
      }
      if (missing.length === 1) {
        return [`Missing texture: ${missing[0]}`];
      }
      return [`Missing textures: ${missing.join(', ')}`];
    },
  };
}

class HeadlessTextureLoader extends Loader<Texture> {
  load(
    url: string,
    onLoad?: (texture: Texture) => void,
  ): Texture {
    const resolved = this.manager.resolveURL(url);
    const texture = new Texture();
    texture.name = resolved;
    if (onLoad) {
      queueMicrotask(() => onLoad(texture));
    }
    return texture;
  }
}

export function createHeadlessTextureHandler(manager: LoadingManager): Loader<Texture> {
  return new HeadlessTextureLoader(manager);
}

export function labelMatchedTextures(
  root: Object3D,
  lookup: CompanionTextureLookup,
): void {
  root.traverse((node) => {
    const candidate = node as Object3D & { material?: Material | Material[] };
    const materials = Array.isArray(candidate.material)
      ? candidate.material
      : candidate.material
        ? [candidate.material]
        : [];

    for (const material of materials) {
      const record = material as unknown as Record<string, unknown>;
      for (const slot of MATERIAL_TEXTURE_SLOTS) {
        const value = record[slot];
        if (value instanceof Texture) {
          const image = value.image as { src?: string } | undefined;
          const matchedFromSrc = image?.src ? lookup.getMatchedFileName(image.src) : null;
          const matchedFromName = lookup.getMatchedFileName(value.name);
          const resolvedName = matchedFromSrc ?? matchedFromName;
          if (resolvedName) {
            value.name = resolvedName;
          }
        }
      }
    }
  });
}

export function detachMissingTextures(root: Object3D): void {
  const toDispose = new Set<Texture>();

  root.traverse((node) => {
    const candidate = node as Object3D & { material?: Material | Material[] };
    const materials = Array.isArray(candidate.material)
      ? candidate.material
      : candidate.material
        ? [candidate.material]
        : [];

    for (const material of materials) {
      const record = material as unknown as Record<string, unknown>;
      let mutated = false;
      for (const slot of MATERIAL_TEXTURE_SLOTS) {
        const value = record[slot];
        if (value instanceof Texture) {
          const image = value.image as { src?: string } | undefined;
          if (image?.src === MISSING_TEXTURE_DATA_URI) {
            record[slot] = null;
            toDispose.add(value);
            mutated = true;
          }
        }
      }
      if (mutated) {
        material.needsUpdate = true;
      }
    }
  });

  for (const texture of toDispose) {
    texture.dispose();
  }
}
