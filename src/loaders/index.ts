export {
  createCompanionTextureLookup,
  detachMissingTextures,
  extractBasename,
  MISSING_TEXTURE_DATA_URI,
} from './companionTextures';
export { createModelDisposer, disposeObject3D } from './dispose';
export { fbxAdapter } from './fbxAdapter';
export { glbAdapter } from './glbAdapter';
export {
  configureGlbDecoders,
  detectKtx2WorkerConfig,
  extractGlbExtensions,
  getDracoDecoderPath,
  getKtx2TranscoderPath,
} from './glbDecoders';
export { createModelLoader, loadModel } from './loadModel';
export { getSampleModelUrl, loadSampleModel, SAMPLE_MODEL_FILENAME } from './loadSampleModel';
export { objAdapter } from './objAdapter';
export { decodeFbxPolygonVertexIndices, parseFbxOriginalFaces } from './parseFbxOriginalFaces';
export { parseObjOriginalFaces } from './parseObjOriginalFaces';
export type { LoaderContext, ModelLoaderAdapter } from './types';
