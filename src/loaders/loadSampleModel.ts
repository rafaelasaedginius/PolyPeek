import type { ModelDocument } from '../core';
import { loadModel } from './loadModel';

export const SAMPLE_MODEL_FILENAME = 'polypeek-sample.glb';

export function getSampleModelUrl(): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  return `${baseUrl.replace(/\/$/, '')}/models/sample.glb`;
}

export async function loadSampleModel(): Promise<ModelDocument> {
  const response = await fetch(getSampleModelUrl());
  if (!response.ok) {
    throw new Error(`Failed to fetch sample model (HTTP ${response.status}).`);
  }

  const buffer = await response.arrayBuffer();
  const sampleFile = new File([buffer], SAMPLE_MODEL_FILENAME, {
    type: 'model/gltf-binary',
  });

  return loadModel([sampleFile]);
}
