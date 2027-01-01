import { BufferGeometry, Material, Object3D, Texture } from 'three';

function isDisplayModeOverride(material: Material): boolean {
  return material.userData['isDisplayModeOverride'] === true;
}

function collectMaterialTextures(material: Material, textures: Set<Texture>): void {
  const entries = Object.values(material as unknown as Record<string, unknown>);
  for (const value of entries) {
    if (value instanceof Texture) {
      textures.add(value);
    }
  }
}

function collectObjectResources(
  root: Object3D,
  geometries: Set<BufferGeometry>,
  materials: Set<Material>,
  textures: Set<Texture>,
): void {
  root.traverse((node) => {
    if (node.userData['isTopologyOverlay'] === true) {
      return;
    }

    const candidate = node as Object3D & {
      geometry?: BufferGeometry;
      material?: Material | Material[];
    };

    if (candidate.geometry instanceof BufferGeometry) {
      geometries.add(candidate.geometry);
    }

    if (Array.isArray(candidate.material)) {
      for (const material of candidate.material) {
        if (material instanceof Material && !isDisplayModeOverride(material)) {
          materials.add(material);
          collectMaterialTextures(material, textures);
        }
      }
    } else if (candidate.material instanceof Material && !isDisplayModeOverride(candidate.material)) {
      materials.add(candidate.material);
      collectMaterialTextures(candidate.material, textures);
    }
  });
}

function disposeResourceSets(
  geometries: Set<BufferGeometry>,
  materials: Set<Material>,
  textures: Set<Texture>,
): void {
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

export function disposeObject3D(root: Object3D): void {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();

  collectObjectResources(root, geometries, materials, textures);
  disposeResourceSets(geometries, materials, textures);
}

export function createModelDisposer(root: Object3D, objectUrls: string[]): () => void {
  const initialGeometries = new Set<BufferGeometry>();
  const initialMaterials = new Set<Material>();
  const initialTextures = new Set<Texture>();

  collectObjectResources(root, initialGeometries, initialMaterials, initialTextures);

  let isDisposed = false;

  return () => {
    if (isDisposed) {
      return;
    }
    isDisposed = true;
    collectObjectResources(root, initialGeometries, initialMaterials, initialTextures);
    disposeResourceSets(initialGeometries, initialMaterials, initialTextures);
    for (const url of objectUrls) {
      URL.revokeObjectURL(url);
    }
  };
}
