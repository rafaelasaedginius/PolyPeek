import { create } from 'zustand';
import {
  LARGE_FILE_WARNING_BYTES,
  LARGE_FILE_WARNING_MESSAGE,
  SUPPORTED_MODEL_EXTENSIONS,
  createIdentityTransform,
  type AppStatus,
  type AppView,
  type DisplayMode,
  type MeshStatistics,
  type ModelDocument,
  type ModelTransform,
  type SampleModelId,
  type TransformMode,
} from '../core';
import { loadModel, loadSampleModel } from '../loaders';
import {
  extractAnalysisInput,
  subscribePendingTextureLoads,
} from './extractAnalysisInput';
import { runMeshAnalysis } from './runMeshAnalysis';

export interface AppStoreDependencies {
  loadFiles?: (files: File[]) => Promise<ModelDocument>;
  loadSample?: (sampleId?: SampleModelId) => Promise<ModelDocument>;
  analyzeDocument?: (document: ModelDocument) => Promise<MeshStatistics>;
}

export interface AppStoreState {
  activeView: AppView;
  status: AppStatus;
  document: ModelDocument | null;
  statistics: MeshStatistics | null;
  isAnalyzing: boolean;
  displayMode: DisplayMode;
  isPanelOpen: boolean;
  isGridVisible: boolean;
  isAutoRotate: boolean;
  autoRotateSpeed: number;
  cameraResetVersion: number;
  transformMode: TransformMode;
  transform: ModelTransform;
  warnings: string[];
  error: string | null;
  enterViewer: () => void;
  openFiles: (files: File[]) => Promise<void>;
  openSampleModel: (sampleId?: SampleModelId) => Promise<void>;
  resetSession: () => void;
  togglePanel: () => void;
  setPanelOpen: (open: boolean) => void;
  setDisplayMode: (mode: DisplayMode) => void;
  toggleGrid: () => void;
  toggleAutoRotate: () => void;
  setAutoRotateSpeed: (speed: number) => void;
  requestCameraReset: () => void;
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

async function defaultAnalyzeDocument(document: ModelDocument): Promise<MeshStatistics> {
  const input = extractAnalysisInput(document);
  return runMeshAnalysis(input);
}

export function createAppStore(deps: AppStoreDependencies = {}) {
  const loadFiles = deps.loadFiles ?? loadModel;
  const loadSample = deps.loadSample ?? loadSampleModel;
  const analyzeDocument = deps.analyzeDocument ?? defaultAnalyzeDocument;
  let activeRequestId = 0;
  let unsubscribeTextures: (() => void) | null = null;

  const clearTextureSubscription = () => {
    unsubscribeTextures?.();
    unsubscribeTextures = null;
  };

  return create<AppStoreState>((set, get) => {
    const startDocumentAnalysis = (doc: ModelDocument, requestId: number) => {
      clearTextureSubscription();
      unsubscribeTextures = subscribePendingTextureLoads(doc.object, (textures) => {
        if (requestId !== activeRequestId) {
          return;
        }
        set((state) => {
          if (!state.statistics) {
            return state;
          }
          return {
            statistics: {
              ...state.statistics,
              textures,
            },
          };
        });
      });

      void analyzeDocument(doc)
        .then((statistics) => {
          if (requestId !== activeRequestId) {
            return;
          }
          set({
            statistics,
            isAnalyzing: false,
          });
        })
        .catch(() => {
          if (requestId !== activeRequestId) {
            return;
          }
          set({
            isAnalyzing: false,
          });
        });
    };

    return {
      activeView: 'home',
      status: 'idle',
      document: null,
      statistics: null,
      isAnalyzing: false,
      displayMode: 'material',
      isPanelOpen: true,
      isGridVisible: true,
      isAutoRotate: false,
      autoRotateSpeed: 1.5,
      cameraResetVersion: 0,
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
          preWarnings.push(LARGE_FILE_WARNING_MESSAGE);
        }

        const requestId = ++activeRequestId;
        clearTextureSubscription();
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
            statistics: null,
            isAnalyzing: true,
            transform: createIdentityTransform(),
            transformMode: 'off',
            warnings: mergeWarnings(preWarnings, nextDocument.warnings),
            error: null,
          });

          startDocumentAnalysis(nextDocument, requestId);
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

      openSampleModel: async (sampleId: SampleModelId = 'glb') => {
        const requestId = ++activeRequestId;
        clearTextureSubscription();
        set({
          activeView: 'viewer',
          status: 'loading',
          error: null,
          warnings: [],
        });

        try {
          const nextDocument = await loadSample(sampleId);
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
            statistics: null,
            isAnalyzing: true,
            transform: createIdentityTransform(),
            transformMode: 'off',
            warnings: nextDocument.warnings,
            error: null,
          });

          startDocumentAnalysis(nextDocument, requestId);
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
        clearTextureSubscription();
        const previousDocument = get().document;
        if (previousDocument) {
          previousDocument.dispose();
        }
        set({
          activeView: 'home',
          status: 'idle',
          document: null,
          statistics: null,
          isAnalyzing: false,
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

      requestCameraReset: () =>
        set((state) => ({ cameraResetVersion: state.cameraResetVersion + 1 })),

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
    };
  });
}

export const useAppStore = createAppStore();
