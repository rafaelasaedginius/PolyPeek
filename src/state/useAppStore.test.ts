import { describe, expect, it, vi } from 'vitest';
import type { Object3D } from 'three';
import { LARGE_FILE_WARNING_BYTES, type ModelDocument } from '../core';
import { createAppStore } from './useAppStore';

function createFakeDocument(name: string, warnings: string[] = []): {
  doc: ModelDocument;
  dispose: ReturnType<typeof vi.fn>;
} {
  const dispose = vi.fn();
  const doc: ModelDocument = {
    object: {} as Object3D,
    file: {
      name,
      format: 'glb',
      sizeBytes: 1024,
    },
    originalFaces: null,
    metadata: {
      generator: null,
      version: null,
      upAxis: null,
      units: null,
    },
    warnings,
    dispose,
  };
  return { doc, dispose };
}

function createFakeFile(name: string, sizeBytes = 1024): File {
  const file = new File(['x'], name);
  Object.defineProperty(file, 'size', { value: sizeBytes });
  return file;
}

describe('useAppStore', () => {
  it('starts on homepage idle with sensible viewer defaults', () => {
    const store = createAppStore();
    const state = store.getState();

    expect(state.activeView).toBe('home');
    expect(state.status).toBe('idle');
    expect(state.document).toBeNull();
    expect(state.displayMode).toBe('material');
    expect(state.isPanelOpen).toBe(true);
    expect(state.isGridVisible).toBe(true);
    expect(state.isAutoRotate).toBe(false);
    expect(state.error).toBeNull();
    expect(state.warnings).toEqual([]);
  });

  it('switches to viewer manually and returns home on reset', () => {
    const store = createAppStore();

    store.getState().enterViewer();
    expect(store.getState().activeView).toBe('viewer');

    store.getState().resetSession();
    expect(store.getState().activeView).toBe('home');
  });

  it('toggles panel, display mode, grid, and auto-rotate cleanly', () => {
    const store = createAppStore();

    store.getState().togglePanel();
    expect(store.getState().isPanelOpen).toBe(false);

    store.getState().setDisplayMode('wireframe');
    expect(store.getState().displayMode).toBe('wireframe');

    store.getState().toggleGrid();
    expect(store.getState().isGridVisible).toBe(false);

    store.getState().toggleAutoRotate();
    expect(store.getState().isAutoRotate).toBe(true);

    store.getState().setAutoRotateSpeed(3);
    expect(store.getState().autoRotateSpeed).toBe(3);

    expect(store.getState().cameraResetVersion).toBe(0);
    store.getState().requestCameraReset();
    expect(store.getState().cameraResetVersion).toBe(1);
  });

  it('reports an error when opening files with no supported 3D model', async () => {
    const loadFiles = vi.fn();
    const store = createAppStore({ loadFiles });

    await store.getState().openFiles([createFakeFile('notes.txt')]);

    expect(loadFiles).not.toHaveBeenCalled();
    expect(store.getState().activeView).toBe('home');
    expect(store.getState().status).toBe('error');
    expect(store.getState().error).toMatch(/GLB, FBX, or OBJ/i);
  });

  it('loads a model document and disposes the previous model on replacement', async () => {
    const first = createFakeDocument('first.glb', ['Missing texture: albedo.png']);
    const second = createFakeDocument('second.glb');
    const loadFiles = vi
      .fn<(files: File[]) => Promise<ModelDocument>>()
      .mockResolvedValueOnce(first.doc)
      .mockResolvedValueOnce(second.doc);
    const store = createAppStore({ loadFiles });

    await store.getState().openFiles([createFakeFile('first.glb')]);

    expect(store.getState().activeView).toBe('viewer');
    expect(store.getState().status).toBe('ready');
    expect(store.getState().document).toBe(first.doc);
    expect(store.getState().warnings).toEqual(['Missing texture: albedo.png']);
    expect(first.dispose).not.toHaveBeenCalled();

    await store.getState().openFiles([createFakeFile('second.glb')]);

    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(store.getState().document).toBe(second.doc);
    expect(store.getState().status).toBe('ready');
  });

  it('adds a large-file warning when total dropped file size exceeds 50 MiB', async () => {
    const loaded = createFakeDocument('huge.glb');
    const store = createAppStore({
      loadFiles: async () => loaded.doc,
    });

    await store.getState().openFiles([
      createFakeFile('huge.glb', LARGE_FILE_WARNING_BYTES + 1),
    ]);

    expect(store.getState().status).toBe('ready');
    expect(store.getState().warnings.some((warning) => /50 MiB/i.test(warning))).toBe(true);
  });

  it('disposes the active model when resetting the session', async () => {
    const loaded = createFakeDocument('cube.glb');
    const store = createAppStore({
      loadFiles: async () => loaded.doc,
    });

    await store.getState().openFiles([createFakeFile('cube.glb')]);
    store.getState().resetSession();

    expect(loaded.dispose).toHaveBeenCalledTimes(1);
    expect(store.getState().activeView).toBe('home');
    expect(store.getState().status).toBe('idle');
    expect(store.getState().document).toBeNull();
  });

  it('surfaces loader errors cleanly without crashing', async () => {
    const store = createAppStore({
      loadFiles: async () => {
        throw new Error('Corrupted binary header');
      },
    });

    await store.getState().openFiles([createFakeFile('broken.glb')]);

    expect(store.getState().status).toBe('error');
    expect(store.getState().error).toBe('Corrupted binary header');
  });

  it('populates mesh statistics asynchronously after loading a model and clears them on reset', async () => {
    const loaded = createFakeDocument('cube.glb');
    const store = createAppStore({
      loadFiles: async () => loaded.doc,
      analyzeDocument: async () => ({
        meshCount: 1,
        vertexCount: 8,
        edgeCount: 12,
        triangleCount: 0,
        quadCount: 6,
        ngonCount: 0,
        materialCount: 1,
        textures: [],
        uvSets: ['UV0'],
        animationCount: 0,
        boneCount: 0,
        boundingBox: { width: 2, height: 2, depth: 2 },
      }),
    });

    await store.getState().openFiles([createFakeFile('cube.glb')]);
    await Promise.resolve();

    expect(store.getState().isAnalyzing).toBe(false);
    expect(store.getState().statistics?.quadCount).toBe(6);
    expect(store.getState().statistics?.edgeCount).toBe(12);

    store.getState().resetSession();
    expect(store.getState().statistics).toBeNull();
    expect(store.getState().isAnalyzing).toBe(false);
  });

  it('passes selected sample format id through openSampleModel', async () => {
    const objSample = createFakeDocument('polypeek-sample.obj');
    const loadSample = vi.fn().mockResolvedValue(objSample.doc);
    const store = createAppStore({ loadSample });

    await store.getState().openSampleModel('obj');

    expect(loadSample).toHaveBeenCalledWith('obj');
    expect(store.getState().document).toBe(objSample.doc);
    expect(store.getState().status).toBe('ready');
  });

  it('manages transform mode, axis snap lock, numeric transform updates, and reset cleanly', () => {
    const store = createAppStore();

    store.getState().setTransformMode('translate');
    expect(store.getState().transformMode).toBe('translate');
    expect(store.getState().transformAxisLock).toBe('all');

    store.getState().setTransformAxisLock('z');
    expect(store.getState().transformAxisLock).toBe('z');

    store.getState().setTransformMode('rotate');
    expect(store.getState().transformMode).toBe('rotate');
    expect(store.getState().transformAxisLock).toBe('all');

    store.getState().setTransform({
      position: [1.5, -2, 3],
      rotation: [15, 30, 45],
      scale: [2, 2, 2],
    });
    expect(store.getState().transform.position).toEqual([1.5, -2, 3]);

    store.getState().resetTransform();
    expect(store.getState().transform).toEqual({
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
    });
    expect(store.getState().transformAxisLock).toBe('all');
  });

  it('supports undo and redo for transform edits capped at 20 history steps and modal cancel/confirm', () => {
    const store = createAppStore();

    for (let step = 1; step <= 25; step += 1) {
      store.getState().commitTransform({
        position: [step, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
      });
    }

    expect(store.getState().transform.position[0]).toBe(25);
    expect(store.getState().transformHistory.length).toBe(20);
    expect(store.getState().transformHistory[0]!.position[0]).toBe(5);

    store.getState().undoTransform();
    expect(store.getState().transform.position[0]).toBe(24);
    expect(store.getState().transformFuture.length).toBe(1);

    store.getState().redoTransform();
    expect(store.getState().transform.position[0]).toBe(25);
    expect(store.getState().transformFuture.length).toBe(0);

    store.getState().startModalTransform('translate');
    store.getState().setTransform({
      position: [99, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
    });
    store.getState().cancelModalTransform();
    expect(store.getState().transform.position[0]).toBe(25);
    expect(store.getState().isModalTransform).toBe(false);

    store.getState().startModalTransform('rotate');
    store.getState().setTransform({
      position: [25, 0, 0],
      rotation: [0, 0, 45],
      scale: [1, 1, 1],
    });
    store.getState().confirmModalTransform();
    expect(store.getState().transform.rotation[2]).toBe(45);
    expect(store.getState().isModalTransform).toBe(false);

    store.getState().undoTransform();
    expect(store.getState().transform.rotation[2]).toBe(0);
  });

  it('clears the active model and inspector while remaining in viewer via clearModel', async () => {
    const loaded = createFakeDocument('cube.glb', ['Sample warning']);
    const store = createAppStore({
      loadFiles: async () => loaded.doc,
      analyzeDocument: async () => ({
        meshCount: 1,
        vertexCount: 8,
        edgeCount: 12,
        triangleCount: 0,
        quadCount: 6,
        ngonCount: 0,
        materialCount: 1,
        textures: [],
        uvSets: ['UV0'],
        animationCount: 0,
        boneCount: 0,
        boundingBox: { width: 2, height: 2, depth: 2 },
      }),
    });

    await store.getState().openFiles([createFakeFile('cube.glb')]);
    await Promise.resolve();
    store.getState().commitTransform({
      position: [1, 2, 3],
      rotation: [0, 0, 15],
      scale: [2, 2, 2],
    });

    store.getState().clearModel();

    expect(loaded.dispose).toHaveBeenCalledTimes(1);
    expect(store.getState().activeView).toBe('viewer');
    expect(store.getState().status).toBe('idle');
    expect(store.getState().document).toBeNull();
    expect(store.getState().statistics).toBeNull();
    expect(store.getState().warnings).toEqual([]);
    expect(store.getState().transformHistory).toEqual([]);
    expect(store.getState().transform).toEqual({
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
    });
  });
});
