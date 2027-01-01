import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import {
  configureGlbDecoders,
  extractGlbExtensions,
  getDracoDecoderPath,
  getKtx2TranscoderPath,
} from './glbDecoders';

function createGlbBufferWithJson(jsonPayload: Record<string, unknown>): ArrayBuffer {
  const encoded = new TextEncoder().encode(JSON.stringify(jsonPayload));
  const paddedLength = (encoded.byteLength + 3) & ~3;
  const jsonChunk = new Uint8Array(paddedLength);
  jsonChunk.fill(0x20);
  jsonChunk.set(encoded, 0);

  const totalLength = 12 + 8 + paddedLength;
  const output = new Uint8Array(totalLength);
  const view = new DataView(output.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLength, true);
  view.setUint32(12, paddedLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  output.set(jsonChunk, 20);
  return output.buffer;
}

describe('GLB compressed decoder configuration', () => {
  it('points Draco and KTX2 decoders to self-hosted local paths without external CDNs', () => {
    const dracoPath = getDracoDecoderPath();
    const ktx2Path = getKtx2TranscoderPath();

    expect(dracoPath).toMatch(/\/decoders\/draco\/$/);
    expect(ktx2Path).toMatch(/\/decoders\/basis\/$/);
    expect(dracoPath).not.toMatch(/^https?:\/\//i);
    expect(ktx2Path).not.toMatch(/^https?:\/\//i);
  });

  it('extracts compression extensions from the GLB JSON chunk', () => {
    const buffer = createGlbBufferWithJson({
      asset: { version: '2.0' },
      extensionsUsed: ['KHR_draco_mesh_compression', 'EXT_meshopt_compression'],
      extensionsRequired: ['KHR_texture_basisu', 'KHR_draco_mesh_compression'],
    });

    const extensions = extractGlbExtensions(buffer);

    expect(extensions).toContain('KHR_draco_mesh_compression');
    expect(extensions).toContain('EXT_meshopt_compression');
    expect(extensions).toContain('KHR_texture_basisu');
    expect(extensions.length).toBe(3);
  });

  it('configures Draco, Meshopt, and KTX2 decoders on GLTFLoader and cleans up cleanly', async () => {
    const loader = new GLTFLoader();

    const cleanup = await configureGlbDecoders(loader, [
      'KHR_draco_mesh_compression',
      'EXT_meshopt_compression',
      'KHR_texture_basisu',
    ]);

    expect(loader.dracoLoader).not.toBeNull();
    expect(loader.ktx2Loader).not.toBeNull();
    expect(loader.meshoptDecoder).not.toBeNull();
    expect(loader.ktx2Loader?.transcoderPath).toBe(getKtx2TranscoderPath());
    expect(loader.ktx2Loader?.workerConfig).toBeDefined();

    cleanup();
  });

  it('does not attach heavy worker decoders when a GLB uses no compression extensions', async () => {
    const loader = new GLTFLoader();

    const cleanup = await configureGlbDecoders(loader, []);

    expect(loader.dracoLoader).toBeNull();
    expect(loader.ktx2Loader).toBeNull();
    expect(loader.meshoptDecoder).toBeNull();

    cleanup();
  });
});
