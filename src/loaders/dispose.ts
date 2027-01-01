import { BufferGeometry, Material, Object3D, Texture } from 'three';

function collectMaterialTextures(material: Material, textures: Set<Texture>): void {
  const entries = Object.values(material as unknown as Record<string, unknown>);
  for (const value of entries) {
    if (value instanceof Texture) {
      textures.add(value);
    }
  }
}

export function disposeObject3D(root: Object3D): void {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();

  root.traverse((node) => {
    const candidate = node as Object3D & {
      geometry?: BufferGeometry;
      material?: Material | Material[];
    };

    if (candidate.geometry instanceof BufferGeometry) {
      geometries.add(candidate.geometry);
    }

    if (Array.isArray(candidate.material)) {
      for (const material of candidate.material) {
        if (material instanceof Material) {
          materials.add(material);
          collectMaterialTextures(material, textures);
        }
      }
    } else if (candidate.material instanceof Material) {
      materials.add(candidate.material);
      collectMaterialTextures(candidate.material, textures);
    }
  });

  for (const texture of textures) {
    texture.dispose();
  }
  for (const material of materials) {
    material.dispose();
  }
  for (const geometry of geometries) {
    geometry.dispose();
  }
}

export function createModelDisposer(root: Object3D, objectUrls: string[]): () => void {
  let isDisposed = false;

  return () => {
    if (isDisposed) {
      return;
    }
    isDisposed = true;
    disposeObject3D(root);
    for (const url of objectUrls) {
      URL.revokeObjectURL(url);
    }
  };
}
