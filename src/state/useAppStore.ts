import { create } from 'zustand';
import {
  LARGE_FILE_WARNING_BYTES,
  SUPPORTED_MODEL_EXTENSIONS,
  createIdentityTransform,
  type AppStatus,
  type AppView,
  type DisplayMode,
  type ModelDocument,
  type ModelTransform,
  type TransformMode,
} from '../core';

export interface AppStoreDependencies {
  loadFiles?: (files: File[]) => Promise<ModelDocument>;
  loadSample?: () => Promise<ModelDocument>;
}

export interface AppStoreState {
  activeView: AppView;
  status: AppStatus;
  document: ModelDocument | null;
  displayMode: DisplayMode;
  isPanelOpen: boolean;
  isGridVisible: boolean;
  isAutoRotate: boolean;
  autoRotateSpeed: number;
  transformMode: TransformMode;
  transform: ModelTransform;
  warnings: string[];
  error: string | null;
  enterViewer: () => void;
  openFiles: (files: File[]) => Promise<void>;
  openSampleModel: () => Promise<void>;
  resetSession: () => void;
  togglePanel: () => void;
  setPanelOpen: (open: boolean) => void;
  setDisplayMode: (mode: DisplayMode) => void;
  toggleGrid: () => void;
  toggleAutoRotate: () => void;
  setAutoRotateSpeed: (speed: number) => void;
  setTransformMode: (mode: TransformMode) => void;
  setTransform: (transform: ModelTransform) => void;
  resetTransform: () => void;
  dismissError: () => void;
  dismissWarning: (index: number) => void;
}

function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot < 0) {
    return '';
  }
  return fileName.slice(lastDot + 1).toLowerCase();
}

function hasSupportedModelFile(files: File[]): boolean {
  const supported = new Set<string>(SUPPORTED_MODEL_EXTENSIONS);
  return files.some((file) => supported.has(getFileExtension(file.name)));
}

function mergeWarnings(first: string[], second: string[]): string[] {
  return Array.from(new Set([...first, ...second]));
}

async function defaultLoadFiles(): Promise<ModelDocument> {
  throw new Error('Model loader is not available yet.');
}

async function defaultLoadSample(): Promise<ModelDocument> {
  throw new Error('Sample model loader is not available yet.');
}

export function createAppStore(deps: AppStoreDependencies = {}) {
  const loadFiles = deps.loadFiles ?? defaultLoadFiles;
  const loadSample = deps.loadSample ?? defaultLoadSample;
  let activeRequestId = 0;

  return create<AppStoreState>((set, get) => ({
    activeView: 'home',
    status: 'idle',
    document: null,
    displayMode: 'material',
    isPanelOpen: true,
    isGridVisible: true,
    isAutoRotate: false,
    autoRotateSpeed: 1.5,
    transformMode: 'off',
    transform: createIdentityTransform(),
    warnings: [],
    error: null,

    enterViewer: () => set({ activeView: 'viewer', error: null }),

    openFiles: async (files: File[]) => {
      if (files.length === 0) {
        return;
      }

      if (!hasSupportedModelFile(files)) {
        set({
          status: 'error',
          error: 'No supported 3D model found. Please choose a GLB, FBX, or OBJ file.',
        });
        return;
      }

      const preWarnings: string[] = [];
      const totalSizeBytes = files.reduce((sum, file) => sum + file.size, 0);
      if (totalSizeBytes > LARGE_FILE_WARNING_BYTES) {
        preWarnings.push(
          'Total file size exceeds 50 MiB. Large models may take longer to load and impact performance.',
        );
      }

      const requestId = ++activeRequestId;
      set({
        activeView: 'viewer',
        status: 'loading',
        error: null,
        warnings: preWarnings,
      });

      try {
        const nextDocument = await loadFiles(files);
        if (requestId !== activeRequestId) {
          nextDocument.dispose();
          return;
        }

        const previousDocument = get().document;
        if (previousDocument) {
          previousDocument.dispose();
        }

        set({
          status: 'ready',
          document: nextDocument,
          transform: createIdentityTransform(),
          transformMode: 'off',
          warnings: mergeWarnings(preWarnings, nextDocument.warnings),
          error: null,
        });
      } catch (err) {
        if (requestId !== activeRequestId) {
          return;
        }
        const message = err instanceof Error ? err.message : 'Failed to load model.';
        set({
          status: 'error',
          error: message,
        });
      }
    },

    openSampleModel: async () => {
      const requestId = ++activeRequestId;
      set({
        activeView: 'viewer',
        status: 'loading',
        error: null,
        warnings: [],
      });

      try {
        const nextDocument = await loadSample();
        if (requestId !== activeRequestId) {
          nextDocument.dispose();
          return;
        }

        const previousDocument = get().document;
        if (previousDocument) {
          previousDocument.dispose();
        }

        set({
          status: 'ready',
          document: nextDocument,
          transform: createIdentityTransform(),
          transformMode: 'off',
          warnings: nextDocument.warnings,
          error: null,
        });
      } catch (err) {
        if (requestId !== activeRequestId) {
          return;
        }
        const message = err instanceof Error ? err.message : 'Failed to load sample model.';
        set({
          status: 'error',
          error: message,
        });
      }
    },

    resetSession: () => {
      activeRequestId += 1;
      const previousDocument = get().document;
      if (previousDocument) {
        previousDocument.dispose();
      }
      set({
        activeView: 'home',
        status: 'idle',
        document: null,
        displayMode: 'material',
        transformMode: 'off',
        transform: createIdentityTransform(),
        warnings: [],
        error: null,
      });
    },

    togglePanel: () => set((state) => ({ isPanelOpen: !state.isPanelOpen })),

    setPanelOpen: (open: boolean) => set({ isPanelOpen: open }),

    setDisplayMode: (mode: DisplayMode) => set({ displayMode: mode }),

    toggleGrid: () => set((state) => ({ isGridVisible: !state.isGridVisible })),

    toggleAutoRotate: () => set((state) => ({ isAutoRotate: !state.isAutoRotate })),

    setAutoRotateSpeed: (speed: number) => set({ autoRotateSpeed: speed }),

    setTransformMode: (mode: TransformMode) => set({ transformMode: mode }),

    setTransform: (transform: ModelTransform) => set({ transform }),

    resetTransform: () => set({ transform: createIdentityTransform() }),

    dismissError: () =>
      set((state) => ({
        error: null,
        status: state.document ? 'ready' : 'idle',
      })),

    dismissWarning: (index: number) =>
      set((state) => ({
        warnings: state.warnings.filter((_, i) => i !== index),
      })),
  }));
}

export const useAppStore = createAppStore();
