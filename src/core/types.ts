import type { Object3D } from 'three';

export type ModelFormat = 'glb' | 'obj' | 'fbx';

export type SampleModelId = ModelFormat;

export interface SampleModelOption {
  id: SampleModelId;
  label: string;
  format: ModelFormat;
  description: string;
}

export const SAMPLE_MODEL_OPTIONS: readonly SampleModelOption[] = [
  {
    id: 'glb',
    label: 'PolyPeek Artifact',
    format: 'glb',
    description: 'PBR metallic crystal & rings',
  },
  {
    id: 'obj',
    label: 'Orbital Astrolabe',
    format: 'obj',
    description: 'Quads, tris & n-gons + MTL',
  },
  {
    id: 'fbx',
    label: 'Recon Probe',
    format: 'fbx',
    description: 'Quad-thruster drone (FBX)',
  },
] as const;

export type DisplayMode = 'material' | 'solid' | 'wireframe' | 'topology';

export type TransformMode = 'off' | 'translate' | 'rotate' | 'scale';

export type TransformAxisLock = 'all' | 'x' | 'y' | 'z';

export type AppStatus = 'idle' | 'loading' | 'ready' | 'error';

export type AppView = 'home' | 'viewer';

export type Vec3Tuple = [number, number, number];

export interface ModelTransform {
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  scale: Vec3Tuple;
}

export interface OriginalMeshFaces {
  meshName: string;
  vertexPositions: Float32Array;
  faces: number[][];
}

export interface TriangulatedMeshInput {
  name: string;
  vertexCount: number;
  positions: Float32Array;
  indices: Uint32Array | null;
}

export interface TextureStatInfo {
  name: string;
  width: number | null;
  height: number | null;
}

export interface BoundingBoxDimensions {
  width: number;
  height: number;
  depth: number;
}

export interface MeshAnalysisInput {
  meshes: TriangulatedMeshInput[];
  originalFaces: OriginalMeshFaces[] | null;
  materialCount: number;
  textures: TextureStatInfo[];
  uvSets: string[];
  animationCount: number;
  boneCount: number;
  boundingBox: BoundingBoxDimensions;
}

export interface MeshStatistics {
  meshCount: number;
  vertexCount: number;
  edgeCount: number;
  triangleCount: number;
  quadCount: number | null;
  ngonCount: number | null;
  materialCount: number;
  textures: TextureStatInfo[];
  uvSets: string[];
  animationCount: number;
  boneCount: number;
  boundingBox: BoundingBoxDimensions;
}

export interface ModelFileInfo {
  name: string;
  format: ModelFormat;
  sizeBytes: number;
}

export interface ModelMetadata {
  generator: string | null;
  version: string | null;
  upAxis: string | null;
  units: string | null;
}

export interface ModelDocument {
  object: Object3D;
  file: ModelFileInfo;
  originalFaces: OriginalMeshFaces[] | null;
  metadata: ModelMetadata;
  warnings: string[];
  dispose: () => void;
}

export const LARGE_FILE_WARNING_BYTES = 50 * 1024 * 1024;

export const LARGE_FILE_WARNING_MESSAGE =
  'Total file size exceeds 50 MiB. Large models may take longer to load and impact performance.';

export const SUPPORTED_MODEL_EXTENSIONS = ['glb', 'fbx', 'obj'] as const;

export const SUPPORTED_COMPANION_EXTENSIONS = ['mtl', 'png', 'jpg', 'jpeg'] as const;

export const ACCEPTED_FILE_EXTENSIONS = [
  ...SUPPORTED_MODEL_EXTENSIONS,
  ...SUPPORTED_COMPANION_EXTENSIONS,
] as const;

export function createIdentityTransform(): ModelTransform {
  return {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
  };
}
