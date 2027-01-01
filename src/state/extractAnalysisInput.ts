import {
  Bone,
  Box3,
  BufferGeometry,
  Material,
  Mesh,
  Object3D,
  SkinnedMesh,
  Texture,
  Vector3,
} from 'three';
import type {
  BoundingBoxDimensions,
  MeshAnalysisInput,
  ModelDocument,
  TextureStatInfo,
  TriangulatedMeshInput,
} from '../core';

function isDisplayModeOverride(material: Material): boolean {
  return material.userData?.['isDisplayModeOverride'] === true;
}

function normalizeUvSetName(attributeName: string): string | null {
  if (attributeName === 'uv') {
    return 'UV0';
  }
  const match = /^uv(\d+)$/.exec(attributeName);
  if (match?.[1]) {
    return `UV${match[1]}`;
  }
  return null;
}

function extractTextureDimensions(texture: Texture): {
  width: number | null;
  height: number | null;
} {
  const image = (texture.image ?? texture.source?.data) as
    | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
    | undefined;

  if (!image) {
    return { width: null, height: null };
  }

  const width =
    typeof image.naturalWidth === 'number' && image.naturalWidth > 0
      ? image.naturalWidth
      : typeof image.width === 'number' && image.width > 0
        ? image.width
        : null;
  const height =
    typeof image.naturalHeight === 'number' && image.naturalHeight > 0
      ? image.naturalHeight
      : typeof image.height === 'number' && image.height > 0
        ? image.height
        : null;

  return { width, height };
}

function extractTextureName(texture: Texture, fallbackIndex: number): string {
  if (texture.name && texture.name.trim().length > 0 && !texture.name.startsWith('blob:')) {
    return texture.name.trim();
  }
  const image = texture.image as { src?: string } | undefined;
  if (image?.src && !image.src.startsWith('data:') && !image.src.startsWith('blob:')) {
    const clean = image.src.split(/[?#]/)[0] ?? '';
    const lastSlash = Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\'));
    const basename = lastSlash >= 0 ? clean.slice(lastSlash + 1) : clean;
    if (basename) {
      return basename;
    }
  }
  return `Texture ${fallbackIndex}`;
}

function collectUniqueTextures(root: Object3D): Texture[] {
  const textures = new Set<Texture>();

  root.traverse((node) => {
    if (node.userData?.['isTopologyOverlay'] === true) {
      return;
    }
    const candidate = node as Object3D & { material?: Material | Material[] };
    const materials = Array.isArray(candidate.material)
      ? candidate.material
      : candidate.material
        ? [candidate.material]
        : [];

    for (const material of materials) {
      if (!(material instanceof Material) || isDisplayModeOverride(material)) {
        continue;
      }
      const values = Object.values(material as unknown as Record<string, unknown>);
      for (const value of values) {
        if (value instanceof Texture) {
          textures.add(value);
        }
      }
    }
  });

  return Array.from(textures);
}

export function collectTextureStats(root: Object3D): TextureStatInfo[] {
  if (typeof root.traverse !== 'function') {
    return [];
  }
  return collectUniqueTextures(root).map((texture, index) => {
    const { width, height } = extractTextureDimensions(texture);
    return {
      name: extractTextureName(texture, index + 1),
      width,
      height,
    };
  });
}

export function subscribePendingTextureLoads(
  root: Object3D,
  onUpdate: (textures: TextureStatInfo[]) => void,
): () => void {
  if (typeof root.traverse !== 'function') {
    return () => {};
  }

  const textures = collectUniqueTextures(root);
  const cleanups: (() => void)[] = [];

  for (const texture of textures) {
    const { width, height } = extractTextureDimensions(texture);
    if (width !== null && height !== null) {
      continue;
    }
    const image = texture.image as
      | {
          addEventListener?: (type: string, listener: () => void, opts?: { once?: boolean }) => void;
          removeEventListener?: (type: string, listener: () => void) => void;
        }
      | undefined;

    if (image && typeof image.addEventListener === 'function') {
      const handleLoad = () => {
        onUpdate(collectTextureStats(root));
      };
      image.addEventListener('load', handleLoad, { once: true });
      cleanups.push(() => {
        image.removeEventListener?.('load', handleLoad);
      });
    }
  }

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}

function extractGeometryInput(name: string, geometry: BufferGeometry): TriangulatedMeshInput {
  const positionAttr = geometry.getAttribute('position');
  const vertexCount = positionAttr ? positionAttr.count : 0;
  const indexAttr = geometry.getIndex();

  if (indexAttr) {
    const indices = new Uint32Array(indexAttr.count);
    for (let i = 0; i < indexAttr.count; i += 1) {
      indices[i] = indexAttr.getX(i);
    }
    return {
      name,
      vertexCount,
      positions: new Float32Array(0),
      indices,
    };
  }

  const positions = new Float32Array(vertexCount * 3);
  if (positionAttr) {
    for (let i = 0; i < vertexCount; i += 1) {
      positions[i * 3] = positionAttr.getX(i);
      positions[i * 3 + 1] = positionAttr.getY(i);
      positions[i * 3 + 2] = positionAttr.getZ(i);
    }
  }

  return {
    name,
    vertexCount,
    positions,
    indices: null,
  };
}

function computeBoundingDimensions(root: Object3D): BoundingBoxDimensions {
  if (typeof root.updateWorldMatrix !== 'function') {
    return { width: 0, height: 0, depth: 0 };
  }
  root.updateWorldMatrix(true, true);
  const box = new Box3().setFromObject(root);
  if (box.isEmpty()) {
    return { width: 0, height: 0, depth: 0 };
  }
  const size = box.getSize(new Vector3());
  return {
    width: size.x,
    height: size.y,
    depth: size.z,
  };
}

export function extractAnalysisInput(document: ModelDocument): MeshAnalysisInput {
  const root = document.object;
  if (typeof root.traverse !== 'function') {
    return {
      meshes: [],
      originalFaces: document.originalFaces,
      materialCount: 0,
      textures: [],
      uvSets: [],
      animationCount: 0,
      boneCount: 0,
      boundingBox: { width: 0, height: 0, depth: 0 },
    };
  }

  const meshes: TriangulatedMeshInput[] = [];
  const materials = new Set<Material>();
  const uvSetNames = new Set<string>();
  const bones = new Set<Bone>();

  root.traverse((node) => {
    if (node.userData?.['isTopologyOverlay'] === true) {
      return;
    }

    if (node instanceof Bone) {
      bones.add(node);
    }

    if (node instanceof SkinnedMesh && node.skeleton) {
      for (const bone of node.skeleton.bones) {
        bones.add(bone);
      }
    }

    if (node instanceof Mesh) {
      meshes.push(extractGeometryInput(node.name || `Mesh ${meshes.length + 1}`, node.geometry));

      for (const attrName of Object.keys(node.geometry.attributes)) {
        const uvName = normalizeUvSetName(attrName);
        if (uvName) {
          uvSetNames.add(uvName);
        }
      }

      const meshMaterials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of meshMaterials) {
        if (material instanceof Material && !isDisplayModeOverride(material)) {
          materials.add(material);
        }
      }
    }
  });

  const sortedUvSets = Array.from(uvSetNames).sort((a, b) => {
    const numA = Number(a.slice(2));
    const numB = Number(b.slice(2));
    return numA - numB;
  });

  const animationCount = Array.isArray(root.animations) ? root.animations.length : 0;

  return {
    meshes,
    originalFaces: document.originalFaces,
    materialCount: materials.size,
    textures: collectTextureStats(root),
    uvSets: sortedUvSets,
    animationCount,
    boneCount: bones.size,
    boundingBox: computeBoundingDimensions(root),
  };
}
