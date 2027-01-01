import {
  BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Texture,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { LARGE_FILE_WARNING_BYTES, type ModelDocument } from '../core';
import {
  createModelDisposer,
  createModelLoader,
  loadModel,
  loadSampleModel,
  SAMPLE_MODEL_FILENAME,
} from './index';

function pad4(value: number): number {
  return (value + 3) & ~3;
}

function createMinimalTriangleGlb(generator = 'TestExporter'): Uint8Array {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const indices = new Uint16Array([0, 1, 2]);
  const posBytes = new Uint8Array(positions.buffer);
  const idxBytes = new Uint8Array(indices.buffer);
  const idxOffset = pad4(posBytes.byteLength);
  const binLength = pad4(idxOffset + idxBytes.byteLength);
  const binBuffer = new Uint8Array(binLength);
  binBuffer.set(posBytes, 0);
  binBuffer.set(idxBytes, idxOffset);

  const json = {
    asset: { version: '2.0', generator },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'TriangleNode', mesh: 0 }],
    meshes: [
      {
        name: 'TriangleMesh',
        primitives: [{ attributes: { POSITION: 0 }, indices: 1 }],
      },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
      {
        bufferView: 1,
        componentType: 5123,
        count: 3,
        type: 'SCALAR',
      },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBytes.byteLength, target: 34962 },
      { buffer: 0, byteOffset: idxOffset, byteLength: idxBytes.byteLength, target: 34963 },
    ],
    buffers: [{ byteLength: binLength }],
  };

  const jsonEncoded = new TextEncoder().encode(JSON.stringify(json));
  const paddedJsonLength = pad4(jsonEncoded.byteLength);
  const jsonChunk = new Uint8Array(paddedJsonLength);
  jsonChunk.fill(0x20);
  jsonChunk.set(jsonEncoded, 0);

  const totalLength = 12 + 8 + paddedJsonLength + 8 + binLength;
  const output = new Uint8Array(totalLength);
  const view = new DataView(output.buffer);

  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLength, true);

  view.setUint32(12, paddedJsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  output.set(jsonChunk, 20);

  const binChunkStart = 20 + paddedJsonLength;
  view.setUint32(binChunkStart, binLength, true);
  view.setUint32(binChunkStart + 4, 0x004e4942, true);
  output.set(binBuffer, binChunkStart + 8);

  return output;
}

function createGlbFile(name: string, bytes: Uint8Array): File {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new File([copy.buffer], name, { type: 'model/gltf-binary' });
}

describe('loadModel and GLB adapter', () => {
  it('loads a valid GLB file and returns a normalized ModelDocument', async () => {
    const bytes = createMinimalTriangleGlb('PolyPeekUnitFixture');
    const file = createGlbFile('triangle.GLB', bytes);

    const doc = await loadModel([file]);

    expect(doc.file).toEqual({
      name: 'triangle.GLB',
      format: 'glb',
      sizeBytes: bytes.byteLength,
    });
    expect(doc.originalFaces).toBeNull();
    expect(doc.metadata).toEqual({
      generator: 'PolyPeekUnitFixture',
      version: '2.0',
      upAxis: 'Y',
      units: 'm',
    });
    expect(doc.warnings).toEqual([]);

    let meshCount = 0;
    doc.object.traverse((node) => {
      if (node instanceof Mesh) {
        meshCount += 1;
      }
    });
    expect(meshCount).toBe(1);

    doc.dispose();
  });

  it('loads the sample GLB model through loadSampleModel and surfaces fetch errors', async () => {
    const bytes = createMinimalTriangleGlb('PolyPeek Sample Generator');
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(copy.buffer, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    try {
      const doc = await loadSampleModel();
      expect(doc.file.name).toBe(SAMPLE_MODEL_FILENAME);
      expect(doc.file.format).toBe('glb');
      expect(doc.metadata.generator).toBe('PolyPeek Sample Generator');
      doc.dispose();

      await expect(loadSampleModel()).rejects.toThrow(/404/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('loads OBJ+MTL sample bundle when sampleId is obj', async () => {
    const objText = 'mtllib sample.mtl\no Quad\nv 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nusemtl M\nf 1 2 3 4\n';
    const mtlText = 'newmtl M\nKd 0.3 0.6 0.8\n';
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(objText, { status: 200 }))
      .mockResolvedValueOnce(new Response(mtlText, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    try {
      const doc = await loadSampleModel('obj');
      expect(doc.file.format).toBe('obj');
      expect(doc.originalFaces).not.toBeNull();
      expect(doc.originalFaces![0]!.faces).toEqual([[0, 1, 2, 3]]);
      expect(doc.warnings).toEqual([]);
      doc.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('loads only the first primary model and emits a warning when multiple models are dropped', async () => {
    const first = createGlbFile('first.glb', createMinimalTriangleGlb('FirstGen'));
    const second = createGlbFile('second.glb', createMinimalTriangleGlb('SecondGen'));

    const doc = await loadModel([first, second]);

    expect(doc.file.name).toBe('first.glb');
    expect(doc.metadata.generator).toBe('FirstGen');
    expect(doc.warnings.some((warning) => /second\.glb/i.test(warning))).toBe(true);

    doc.dispose();
  });

  it('emits a warning when total file size exceeds 50 MiB', async () => {
    const bytes = createMinimalTriangleGlb();
    const file = createGlbFile('heavy.glb', bytes);
    Object.defineProperty(file, 'size', { value: LARGE_FILE_WARNING_BYTES + 1 });

    const doc = await loadModel([file]);

    expect(doc.warnings.some((warning) => /50 MiB/i.test(warning))).toBe(true);

    doc.dispose();
  });

  it('throws a clear error when no supported model file is provided', async () => {
    const textFile = new File(['hello'], 'readme.txt', { type: 'text/plain' });

    await expect(loadModel([textFile])).rejects.toThrow(/GLB, FBX, or OBJ/i);
  });

  it('throws a clear error when a GLB file has a corrupted binary header', async () => {
    const corrupted = new File([new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])], 'bad.glb');

    await expect(loadModel([corrupted])).rejects.toThrow(/corrupted|invalid/i);
  });

  it('supports extending format adapters through the strategy factory', async () => {
    const customDoc: ModelDocument = {
      object: new Group(),
      file: { name: 'cube.obj', format: 'obj', sizeBytes: 12 },
      originalFaces: null,
      metadata: { generator: null, version: null, upAxis: null, units: null },
      warnings: [],
      dispose: vi.fn(),
    };
    const loader = createModelLoader([
      {
        format: 'obj',
        extensions: ['obj'],
        load: async () => customDoc,
      },
    ]);

    const result = await loader([new File(['v 0 0 0'], 'cube.obj')]);

    expect(result).toBe(customDoc);
  });

  it('disposes geometries, materials, textures, and tracked Object URLs exactly once', () => {
    const group = new Group();
    const geometry = new BufferGeometry();
    const texture = new Texture();
    const material = new MeshStandardMaterial({ map: texture });
    const mesh = new Mesh(geometry, material);
    group.add(mesh);

    const geomDispose = vi.spyOn(geometry, 'dispose');
    const matDispose = vi.spyOn(material, 'dispose');
    const texDispose = vi.spyOn(texture, 'dispose');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const dispose = createModelDisposer(group, ['blob:mock-1', 'blob:mock-2']);

    dispose();
    dispose();

    expect(geomDispose).toHaveBeenCalledTimes(1);
    expect(matDispose).toHaveBeenCalledTimes(1);
    expect(texDispose).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledTimes(2);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-1');
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-2');

    revokeSpy.mockRestore();
  });

  it('still disposes original materials and textures if mesh material was temporarily overridden', () => {
    const group = new Group();
    const geometry = new BufferGeometry();
    const texture = new Texture();
    const originalMaterial = new MeshStandardMaterial({ map: texture });
    const overrideMaterial = new MeshStandardMaterial();
    overrideMaterial.userData['isDisplayModeOverride'] = true;

    const mesh = new Mesh(geometry, originalMaterial);
    group.add(mesh);

    const dispose = createModelDisposer(group, []);

    const origMatDispose = vi.spyOn(originalMaterial, 'dispose');
    const origTexDispose = vi.spyOn(texture, 'dispose');
    const overrideDispose = vi.spyOn(overrideMaterial, 'dispose');

    mesh.material = overrideMaterial;
    dispose();

    expect(origMatDispose).toHaveBeenCalledTimes(1);
    expect(origTexDispose).toHaveBeenCalledTimes(1);
    expect(overrideDispose).not.toHaveBeenCalled();
  });
});
