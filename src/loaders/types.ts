import type { ModelDocument, ModelFormat } from '../core';

export interface LoaderContext {
  primaryFile: File;
  companionFiles: File[];
  warnings: string[];
  objectUrls: string[];
  trackObjectUrl: (url: string) => string;
}

export interface ModelLoaderAdapter {
  readonly format: ModelFormat;
  readonly extensions: readonly string[];
  load: (context: LoaderContext) => Promise<ModelDocument>;
}
