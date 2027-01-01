import {
  LARGE_FILE_WARNING_BYTES,
  LARGE_FILE_WARNING_MESSAGE,
  SUPPORTED_COMPANION_EXTENSIONS,
  SUPPORTED_MODEL_EXTENSIONS,
  type ModelDocument,
} from '../core';
import { fbxAdapter } from './fbxAdapter';
import { glbAdapter } from './glbAdapter';
import { objAdapter } from './objAdapter';
import type { LoaderContext, ModelLoaderAdapter } from './types';

function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot < 0) {
    return '';
  }
  return fileName.slice(lastDot + 1).toLowerCase();
}

export function createModelLoader(
  adapters: readonly ModelLoaderAdapter[],
): (files: File[]) => Promise<ModelDocument> {
  const adapterMap = new Map<string, ModelLoaderAdapter>();
  for (const adapter of adapters) {
    for (const extension of adapter.extensions) {
      adapterMap.set(extension.toLowerCase(), adapter);
    }
  }

  const primaryExtensions = new Set<string>(SUPPORTED_MODEL_EXTENSIONS);
  const companionExtensions = new Set<string>(SUPPORTED_COMPANION_EXTENSIONS);

  return async (files: File[]): Promise<ModelDocument> => {
    const primaryFiles: File[] = [];
    const companionFiles: File[] = [];

    for (const file of files) {
      const ext = getFileExtension(file.name);
      if (primaryExtensions.has(ext)) {
        primaryFiles.push(file);
      } else if (companionExtensions.has(ext)) {
        companionFiles.push(file);
      }
    }

    const primaryFile = primaryFiles[0];
    if (!primaryFile) {
      throw new Error('No supported 3D model found. Please choose a GLB, FBX, or OBJ file.');
    }

    const warnings: string[] = [];
    if (primaryFiles.length > 1) {
      const skippedNames = primaryFiles
        .slice(1)
        .map((file) => file.name)
        .join(', ');
      warnings.push(
        `Multiple 3D models detected. Loaded "${primaryFile.name}" and skipped: ${skippedNames}.`,
      );
    }

    const totalSizeBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (totalSizeBytes > LARGE_FILE_WARNING_BYTES) {
      warnings.push(LARGE_FILE_WARNING_MESSAGE);
    }

    const primaryExtension = getFileExtension(primaryFile.name);
    const adapter = adapterMap.get(primaryExtension);
    if (!adapter) {
      const supportedList = Array.from(adapterMap.keys())
        .map((ext) => ext.toUpperCase())
        .join(', ');
      throw new Error(
        `Format "${primaryExtension.toUpperCase()}" is not available yet. Currently supported: ${supportedList}.`,
      );
    }

    const objectUrls: string[] = [];
    const context: LoaderContext = {
      primaryFile,
      companionFiles,
      warnings,
      objectUrls,
      trackObjectUrl: (url: string) => {
        objectUrls.push(url);
        return url;
      },
    };

    try {
      return await adapter.load(context);
    } catch (error) {
      for (const url of objectUrls) {
        URL.revokeObjectURL(url);
      }
      throw error;
    }
  };
}

export const loadModel = createModelLoader([glbAdapter, objAdapter, fbxAdapter]);
