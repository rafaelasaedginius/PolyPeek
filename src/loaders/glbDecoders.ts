import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  KTX2Loader,
  type KTX2LoaderWorkerConfig,
} from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const GLB_HEADER_BYTES = 12;
const GLB_CHUNK_HEADER_BYTES = 8;
const GLB_JSON_CHUNK_TYPE = 0x4e4f534a;

const DRACO_EXTENSION = 'KHR_draco_mesh_compression';
const MESHOPT_EXTENSION = 'EXT_meshopt_compression';
const KTX2_EXTENSION = 'KHR_texture_basisu';

let cachedKtx2Config: KTX2LoaderWorkerConfig | null = null;

function getNormalizedBaseUrl(): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  return baseUrl.replace(/\/$/, '');
}

export function getDracoDecoderPath(): string {
  return `${getNormalizedBaseUrl()}/decoders/draco/`;
}

export function getKtx2TranscoderPath(): string {
  return `${getNormalizedBaseUrl()}/decoders/basis/`;
}

export function extractGlbExtensions(buffer: ArrayBuffer): string[] {
  if (buffer.byteLength < GLB_HEADER_BYTES + GLB_CHUNK_HEADER_BYTES) {
    return [];
  }

  const view = new DataView(buffer);
  const chunkLength = view.getUint32(12, true);
  const chunkType = view.getUint32(16, true);
  if (chunkType !== GLB_JSON_CHUNK_TYPE) {
    return [];
  }

  const chunkStart = GLB_HEADER_BYTES + GLB_CHUNK_HEADER_BYTES;
  const chunkEnd = Math.min(chunkStart + chunkLength, buffer.byteLength);
  const jsonBytes = new Uint8Array(buffer, chunkStart, chunkEnd - chunkStart);

  try {
    const jsonText = new TextDecoder().decode(jsonBytes);
    const parsed = JSON.parse(jsonText) as {
      extensionsUsed?: unknown;
      extensionsRequired?: unknown;
    };
    const unique = new Set<string>();
    if (Array.isArray(parsed.extensionsUsed)) {
      for (const ext of parsed.extensionsUsed) {
        if (typeof ext === 'string') {
          unique.add(ext);
        }
      }
    }
    if (Array.isArray(parsed.extensionsRequired)) {
      for (const ext of parsed.extensionsRequired) {
        if (typeof ext === 'string') {
          unique.add(ext);
        }
      }
    }
    return Array.from(unique);
  } catch {
    return [];
  }
}

export function detectKtx2WorkerConfig(): KTX2LoaderWorkerConfig {
  if (cachedKtx2Config) {
    return cachedKtx2Config;
  }

  const fallback: KTX2LoaderWorkerConfig = {
    astcSupported: false,
    astcHDRSupported: false,
    etc1Supported: false,
    etc2Supported: false,
    dxtSupported: false,
    bptcSupported: false,
    pvrtcSupported: false,
  };

  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return fallback;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedKtx2Config = fallback;
      return fallback;
    }

    const astcExt = gl.getExtension('WEBGL_compressed_texture_astc') as
      | { getSupportedProfiles?: () => string[] }
      | null;
    const astcSupported = astcExt !== null;
    const astcHDRSupported = Boolean(
      astcExt?.getSupportedProfiles?.().includes('hdr'),
    );

    const config: KTX2LoaderWorkerConfig = {
      astcSupported,
      astcHDRSupported,
      etc1Supported: gl.getExtension('WEBGL_compressed_texture_etc1') !== null,
      etc2Supported: gl.getExtension('WEBGL_compressed_texture_etc') !== null,
      dxtSupported: gl.getExtension('WEBGL_compressed_texture_s3tc') !== null,
      bptcSupported: gl.getExtension('EXT_texture_compression_bptc') !== null,
      pvrtcSupported:
        gl.getExtension('WEBGL_compressed_texture_pvrtc') !== null ||
        gl.getExtension('WEBKIT_WEBGL_compressed_texture_pvrtc') !== null,
    };

    const loseContext = gl.getExtension('WEBGL_lose_context');
    loseContext?.loseContext();

    cachedKtx2Config = config;
    return config;
  } catch {
    return fallback;
  }
}

export async function configureGlbDecoders(
  loader: GLTFLoader,
  extensions: readonly string[],
): Promise<() => void> {
  const extensionSet = new Set(extensions);
  let dracoLoader: DRACOLoader | null = null;
  let ktx2Loader: KTX2Loader | null = null;

  if (extensionSet.has(DRACO_EXTENSION)) {
    dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(getDracoDecoderPath());
    loader.setDRACOLoader(dracoLoader);
  }

  if (extensionSet.has(MESHOPT_EXTENSION)) {
    await MeshoptDecoder.ready;
    loader.setMeshoptDecoder(MeshoptDecoder);
  }

  if (extensionSet.has(KTX2_EXTENSION)) {
    ktx2Loader = new KTX2Loader();
    ktx2Loader.setTranscoderPath(getKtx2TranscoderPath());
    ktx2Loader.workerConfig = detectKtx2WorkerConfig();
    loader.setKTX2Loader(ktx2Loader);
  }

  return () => {
    dracoLoader?.dispose();
    ktx2Loader?.dispose();
  };
}
