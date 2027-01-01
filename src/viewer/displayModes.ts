import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  LineBasicMaterial,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
} from 'three';
import type { DisplayMode, OriginalMeshFaces } from '../core';
import {
  buildEdgesFromBufferGeometry,
  buildEdgesFromOriginalFaces,
} from './topologyGeometry';

export interface DisplayModeController {
  apply: (mode: DisplayMode) => void;
  dispose: () => void;
}

function createSolidOverrideMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    name: 'PolyPeekSolidOverride',
    color: '#a9b3ba',
    roughness: 0.72,
    metalness: 0.05,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 1.5,
  });
  material.userData['isDisplayModeOverride'] = true;
  return material;
}

function createWireframeOverrideMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    name: 'PolyPeekWireframeOverride',
    color: '#72b5cf',
    wireframe: true,
    transparent: true,
    opacity: 0.9,
  });
  material.userData['isDisplayModeOverride'] = true;
  return material;
}

function createTopologyLineMaterial(): LineBasicMaterial {
  const material = new LineBasicMaterial({
    name: 'PolyPeekTopologyLineOverride',
    color: '#0e202b',
    transparent: true,
    opacity: 0.88,
    depthTest: true,
    depthWrite: false,
  });
  material.userData['isDisplayModeOverride'] = true;
  return material;
}

function buildLineSegmentsNode(
  positions: Float32Array,
  material: LineBasicMaterial,
): LineSegments | null {
  if (positions.length === 0) {
    return null;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  const lines = new LineSegments(geometry, material);
  lines.renderOrder = 2;
  lines.raycast = () => {};
  lines.userData['isTopologyOverlay'] = true;
  return lines;
}

export function createDisplayModeController(
  root: Object3D,
  originalFaces: OriginalMeshFaces[] | null = null,
): DisplayModeController {
  const originalMaterials = new Map<Mesh, Material | Material[]>();

  root.traverse((node) => {
    if (node instanceof Mesh) {
      originalMaterials.set(node, node.material);
    }
  });

  let solidMaterial: MeshStandardMaterial | null = null;
  let wireframeMaterial: MeshBasicMaterial | null = null;
  let topologyLineMaterial: LineBasicMaterial | null = null;
  let topologyOverlays: LineSegments[] | null = null;
  let isDisposed = false;

  const restoreOriginals = () => {
    for (const [mesh, original] of originalMaterials) {
      mesh.material = original;
    }
  };

  const ensureTopologyOverlays = () => {
    if (topologyOverlays !== null) {
      return topologyOverlays;
    }

    topologyLineMaterial = createTopologyLineMaterial();
    const created: LineSegments[] = [];

    if (originalFaces && originalFaces.length > 0) {
      const meshesByName = new Map<string, Mesh>();
      for (const mesh of originalMaterials.keys()) {
        if (mesh.name && !meshesByName.has(mesh.name)) {
          meshesByName.set(mesh.name, mesh);
        }
      }

      for (const entry of originalFaces) {
        const segments = buildEdgesFromOriginalFaces(entry);
        const lineNode = buildLineSegmentsNode(segments, topologyLineMaterial);
        if (!lineNode) {
          continue;
        }
        const host = meshesByName.get(entry.meshName) ?? root;
        host.add(lineNode);
        created.push(lineNode);
      }
    } else {
      for (const mesh of originalMaterials.keys()) {
        const segments = buildEdgesFromBufferGeometry(mesh.geometry);
        const lineNode = buildLineSegmentsNode(segments, topologyLineMaterial);
        if (!lineNode) {
          continue;
        }
        mesh.add(lineNode);
        created.push(lineNode);
      }
    }

    topologyOverlays = created;
    return created;
  };

  const setTopologyVisible = (visible: boolean) => {
    if (!topologyOverlays) {
      return;
    }
    for (const overlay of topologyOverlays) {
      overlay.visible = visible;
    }
  };

  return {
    apply(mode: DisplayMode): void {
      if (isDisposed) {
        return;
      }

      if (mode === 'material') {
        restoreOriginals();
        setTopologyVisible(false);
        return;
      }

      if (mode === 'wireframe') {
        if (!wireframeMaterial) {
          wireframeMaterial = createWireframeOverrideMaterial();
        }
        for (const mesh of originalMaterials.keys()) {
          mesh.material = wireframeMaterial;
        }
        setTopologyVisible(false);
        return;
      }

      if (!solidMaterial) {
        solidMaterial = createSolidOverrideMaterial();
      }
      for (const mesh of originalMaterials.keys()) {
        mesh.material = solidMaterial;
      }

      if (mode === 'topology') {
        ensureTopologyOverlays();
        setTopologyVisible(true);
      } else {
        setTopologyVisible(false);
      }
    },

    dispose(): void {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      restoreOriginals();

      if (topologyOverlays) {
        for (const overlay of topologyOverlays) {
          overlay.parent?.remove(overlay);
          overlay.geometry.dispose();
        }
        topologyOverlays = null;
      }

      solidMaterial?.dispose();
      wireframeMaterial?.dispose();
      topologyLineMaterial?.dispose();
      solidMaterial = null;
      wireframeMaterial = null;
      topologyLineMaterial = null;
      originalMaterials.clear();
    },
  };
}
