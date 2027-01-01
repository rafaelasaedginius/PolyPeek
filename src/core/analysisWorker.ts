import { analyzeMesh } from './analyzeMesh';
import type { MeshAnalysisInput, MeshStatistics } from './types';

export interface AnalysisWorkerRequest {
  id: number;
  input: MeshAnalysisInput;
}

export interface AnalysisWorkerResponse {
  id: number;
  result?: MeshStatistics;
  error?: string;
}

const workerScope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<AnalysisWorkerRequest>) => void) | null;
  postMessage: (message: AnalysisWorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<AnalysisWorkerRequest>) => {
  const { id, input } = event.data;
  try {
    const result = analyzeMesh(input);
    workerScope.postMessage({ id, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Mesh analysis failed.';
    workerScope.postMessage({ id, error: message });
  }
};
