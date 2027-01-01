import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ModelDocument, ModelMetadata } from '../core';
import { createModelDisposer } from './dispose';
import { configureGlbDecoders, extractGlbExtensions } from './glbDecoders';
import { ensureVertexNormals } from './normalizeGeometry';
import type { LoaderContext, ModelLoaderAdapter } from './types';

const GLB_MAGIC = 0x46546c67;
const GLB_HEADER_BYTES = 12;

function validateGlbHeader(buffer: ArrayBuffer): void {
  if (buffer.byteLength < GLB_HEADER_BYTES) {
    throw new Error('Invalid or corrupted GLB file: file is smaller than a valid GLB header.');
  }

  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== GLB_MAGIC) {
    throw new Error('Invalid or corrupted GLB file: missing binary glTF header.');
  }

  const version = view.getUint32(4, true);
  if (version !== 2) {
    throw new Error(`Unsupported GLB version (${version}). Only glTF 2.0 binary files are supported.`);
  }
}

function extractGlbMetadata(asset: { generator?: string; version?: string } | undefined): ModelMetadata {
  return {
    generator: asset?.generator ?? null,
    version: asset?.version ?? null,
    upAxis: 'Y',
    units: 'm',
  };
}

export const glbAdapter: ModelLoaderAdapter = {
  format: 'glb',
  extensions: ['glb'],
  async load(context: LoaderContext): Promise<ModelDocument> {
    const buffer = await context.primaryFile.arrayBuffer();
    validateGlbHeader(buffer);

    const extensions = extractGlbExtensions(buffer);
    const loader = new GLTFLoader();
    const disposeDecoders = await configureGlbDecoders(loader, extensions);

    let gltf;
    try {
      gltf = await loader.parseAsync(buffer, '');
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unexpected parser error.';
      throw new Error(`Failed to parse GLB file "${context.primaryFile.name}": ${detail}`);
    } finally {
      disposeDecoders();
    }

    const root = gltf.scene;
    root.animations = gltf.animations;
    ensureVertexNormals(root);

    return {
      object: root,
      file: {
        name: context.primaryFile.name,
        format: 'glb',
        sizeBytes: context.primaryFile.size,
      },
      originalFaces: null,
      metadata: extractGlbMetadata(gltf.asset),
      warnings: [...context.warnings],
      dispose: createModelDisposer(root, [...context.objectUrls]),
    };
  },
};
