import { analyzeMesh, type MeshAnalysisInput, type MeshStatistics } from '../core';
import type {
  AnalysisWorkerRequest,
  AnalysisWorkerResponse,
} from '../core/analysisWorker';

interface PendingRequest {
  resolve: (stats: MeshStatistics) => void;
  reject: (reason: Error) => void;
}

let sharedWorker: Worker | null = null;
let workerUnavailable = false;
let nextRequestId = 1;
const pendingRequests = new Map<number, PendingRequest>();

function getOrCreateWorker(): Worker | null {
  if (workerUnavailable || typeof Worker === 'undefined') {
    return null;
  }
  if (sharedWorker) {
    return sharedWorker;
  }

  try {
    const worker = new Worker(new URL('../core/analysisWorker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<AnalysisWorkerResponse>) => {
      const { id, result, error } = event.data;
      const pending = pendingRequests.get(id);
      if (!pending) {
        return;
      }
      pendingRequests.delete(id);
      if (error || !result) {
        pending.reject(new Error(error ?? 'Mesh analysis worker failed.'));
      } else {
        pending.resolve(result);
      }
    };

    worker.onerror = () => {
      workerUnavailable = true;
      sharedWorker = null;
      for (const [id, pending] of pendingRequests) {
        pendingRequests.delete(id);
        pending.reject(new Error('Mesh analysis worker encountered an error.'));
      }
    };

    sharedWorker = worker;
    return worker;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

export async function runMeshAnalysis(input: MeshAnalysisInput): Promise<MeshStatistics> {
  const worker = getOrCreateWorker();
  if (!worker) {
    return analyzeMesh(input);
  }

  const id = nextRequestId++;
  return new Promise<MeshStatistics>((resolve, reject) => {
    pendingRequests.set(id, { resolve, reject });
    const message: AnalysisWorkerRequest = { id, input };
    worker.postMessage(message);
  }).catch(() => analyzeMesh(input));
}
