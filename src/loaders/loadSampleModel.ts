import type { ModelDocument, SampleModelId } from '../core';
import { loadModel } from './loadModel';

export const SAMPLE_MODEL_FILENAME = 'polypry-sample.glb';

interface SampleAssetEntry {
  urlPath: string;
  fileName: string;
  mimeType: string;
}

const SAMPLE_ASSET_MANIFEST: Record<SampleModelId, readonly SampleAssetEntry[]> = {
  glb: [
    {
      urlPath: 'models/sample.glb',
      fileName: SAMPLE_MODEL_FILENAME,
      mimeType: 'model/gltf-binary',
    },
  ],
  obj: [
    {
      urlPath: 'models/sample.obj',
      fileName: 'polypry-sample.obj',
      mimeType: 'text/plain',
    },
    {
      urlPath: 'models/sample.mtl',
      fileName: 'sample.mtl',
      mimeType: 'text/plain',
    },
  ],
  fbx: [
    {
      urlPath: 'models/sample.fbx',
      fileName: 'polypry-sample.fbx',
      mimeType: 'application/octet-stream',
    },
  ],
};

function resolvePublicAssetUrl(relativePath: string): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  return `${baseUrl.replace(/\/$/, '')}/${relativePath.replace(/^\//, '')}`;
}

export function getSampleModelUrl(sampleId: SampleModelId = 'glb'): string {
  const primary = SAMPLE_ASSET_MANIFEST[sampleId][0]!;
  return resolvePublicAssetUrl(primary.urlPath);
}

async function fetchSampleFile(entry: SampleAssetEntry): Promise<File> {
  const response = await fetch(resolvePublicAssetUrl(entry.urlPath));
  if (!response.ok) {
    throw new Error(`Failed to fetch sample asset "${entry.fileName}" (HTTP ${response.status}).`);
  }
  const buffer = await response.arrayBuffer();
  return new File([buffer], entry.fileName, { type: entry.mimeType });
}

export async function loadSampleModel(sampleId: SampleModelId = 'glb'): Promise<ModelDocument> {
  const entries = SAMPLE_ASSET_MANIFEST[sampleId];
  const files = await Promise.all(entries.map(fetchSampleFile));
  return loadModel(files);
}
