import { create } from 'zustand';
import {
  LARGE_FILE_WARNING_BYTES,
  LARGE_FILE_WARNING_MESSAGE,
  MAX_TRANSFORM_HISTORY,
  SUPPORTED_MODEL_EXTENSIONS,
  areTransformsEqual,
  cloneTransform,
  createIdentityTransform,
  type AppStatus,
  type AppView,
  type DisplayMode,
  type MeshStatistics,
  type ModelDocument,
  type ModelTransform,
  type SampleModelId,
  type TransformAxisLock,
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
  transformAxisLock: TransformAxisLock;
  isModalTransform: boolean;
  modalTransformStart: ModelTransform | null;
  transform: ModelTransform;
  transformHistory: ModelTransform[];
  transformFuture: ModelTransform[];
  warnings: string[];
  error: string | null;
  enterViewer: () => void;
  openFiles: (files: File[]) => Promise<void>;
  openSampleModel: (sampleId?: SampleModelId) => Promise<void>;
  clearModel: () => void;
  resetSession: () => void;
  togglePanel: () => void;
  setPanelOpen: (open: boolean) => void;
  setDisplayMode: (mode: DisplayMode) => void;
  toggleGrid: () => void;
  toggleAutoRotate: () => void;
  setAutoRotateSpeed: (speed: number) => void;
  requestCameraReset: () => void;
  setTransformMode: (mode: TransformMode) => void;
  setTransformAxisLock: (axisLock: TransformAxisLock) => void;
  startModalTransform: (mode: Exclude<TransformMode, 'off'>) => void;
  confirmModalTransform: () => void;
  cancelModalTransform: () => void;
  setTransform: (transform: ModelTransform) => void;
  commitTransform: (transform: ModelTransform) => void;
  recordTransformSnapshot: (previousTransform: ModelTransform) => void;
  undoTransform: () => void;
  redoTransform: () => void;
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

function pushBoundedHistory(
  stack: readonly ModelTransform[],
  entry: ModelTransform,
): ModelTransform[] {
  const next = [...stack, cloneTransform(entry)];
  if (next.length > MAX_TRANSFORM_HISTORY) {
    return next.slice(next.length - MAX_TRANSFORM_HISTORY);
  }
  return next;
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
      transformAxisLock: 'all',
      isModalTransform: false,
      modalTransformStart: null,
      transform: createIdentityTransform(),
      transformHistory: [],
      transformFuture: [],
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
            transformAxisLock: 'all',
            isModalTransform: false,
            modalTransformStart: null,
            transformHistory: [],
            transformFuture: [],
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
            transformAxisLock: 'all',
            isModalTransform: false,
            modalTransformStart: null,
            transformHistory: [],
            transformFuture: [],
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

      clearModel: () => {
        activeRequestId += 1;
        clearTextureSubscription();
        const previousDocument = get().document;
        if (previousDocument) {
          previousDocument.dispose();
        }
        set({
          status: 'idle',
          document: null,
          statistics: null,
          isAnalyzing: false,
          displayMode: 'material',
          transformMode: 'off',
          transformAxisLock: 'all',
          isModalTransform: false,
          modalTransformStart: null,
          transform: createIdentityTransform(),
          transformHistory: [],
          transformFuture: [],
          warnings: [],
          error: null,
        });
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
          transformAxisLock: 'all',
          isModalTransform: false,
          modalTransformStart: null,
          transform: createIdentityTransform(),
          transformHistory: [],
          transformFuture: [],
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

      setTransformMode: (mode: TransformMode) =>
        set((state) => {
          const restored =
            state.isModalTransform && state.modalTransformStart
              ? cloneTransform(state.modalTransformStart)
              : state.transform;
          return {
            transform: restored,
            transformMode: mode,
            transformAxisLock: 'all',
            isModalTransform: false,
            modalTransformStart: null,
          };
        }),

      setTransformAxisLock: (axisLock: TransformAxisLock) => set({ transformAxisLock: axisLock }),

      startModalTransform: (mode: Exclude<TransformMode, 'off'>) =>
        set((state) => {
          const base =
            state.isModalTransform && state.modalTransformStart
              ? cloneTransform(state.modalTransformStart)
              : cloneTransform(state.transform);
          return {
            transform: base,
            transformMode: mode,
            transformAxisLock: 'all',
            isModalTransform: true,
            modalTransformStart: base,
          };
        }),

      confirmModalTransform: () =>
        set((state) => {
          if (!state.isModalTransform) {
            return state;
          }
          const start = state.modalTransformStart;
          const nextHistory =
            start && !areTransformsEqual(start, state.transform)
              ? pushBoundedHistory(state.transformHistory, start)
              : state.transformHistory;
          const nextFuture =
            start && !areTransformsEqual(start, state.transform) ? [] : state.transformFuture;
          return {
            isModalTransform: false,
            modalTransformStart: null,
            transformAxisLock: 'all',
            transformHistory: nextHistory,
            transformFuture: nextFuture,
          };
        }),

      cancelModalTransform: () =>
        set((state) => {
          if (state.isModalTransform && state.modalTransformStart) {
            return {
              transform: cloneTransform(state.modalTransformStart),
              isModalTransform: false,
              modalTransformStart: null,
              transformAxisLock: 'all',
              transformMode: 'off',
            };
          }
          return {
            transformMode: 'off',
            transformAxisLock: 'all',
            isModalTransform: false,
            modalTransformStart: null,
          };
        }),

      setTransform: (transform: ModelTransform) => set({ transform }),

      commitTransform: (nextTransform: ModelTransform) =>
        set((state) => {
          if (areTransformsEqual(state.transform, nextTransform)) {
            return state;
          }
          return {
            transform: cloneTransform(nextTransform),
            transformHistory: pushBoundedHistory(state.transformHistory, state.transform),
            transformFuture: [],
          };
        }),

      recordTransformSnapshot: (previousTransform: ModelTransform) =>
        set((state) => {
          if (areTransformsEqual(previousTransform, state.transform)) {
            return state;
          }
          return {
            transformHistory: pushBoundedHistory(state.transformHistory, previousTransform),
            transformFuture: [],
          };
        }),

      undoTransform: () =>
        set((state) => {
          if (state.isModalTransform || state.transformHistory.length === 0) {
            return state;
          }
          const previous = state.transformHistory[state.transformHistory.length - 1]!;
          const nextHistory = state.transformHistory.slice(0, -1);
          const nextFuture = pushBoundedHistory(state.transformFuture, state.transform);
          return {
            transform: cloneTransform(previous),
            transformHistory: nextHistory,
            transformFuture: nextFuture,
          };
        }),

      redoTransform: () =>
        set((state) => {
          if (state.isModalTransform || state.transformFuture.length === 0) {
            return state;
          }
          const next = state.transformFuture[state.transformFuture.length - 1]!;
          const nextFuture = state.transformFuture.slice(0, -1);
          const nextHistory = pushBoundedHistory(state.transformHistory, state.transform);
          return {
            transform: cloneTransform(next),
            transformHistory: nextHistory,
            transformFuture: nextFuture,
          };
        }),

      resetTransform: () =>
        set((state) => {
          const identity = createIdentityTransform();
          const changed = !areTransformsEqual(state.transform, identity);
          return {
            transform: identity,
            transformAxisLock: 'all',
            isModalTransform: false,
            modalTransformStart: null,
            transformHistory: changed
              ? pushBoundedHistory(state.transformHistory, state.transform)
              : state.transformHistory,
            transformFuture: changed ? [] : state.transformFuture,
          };
        }),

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
