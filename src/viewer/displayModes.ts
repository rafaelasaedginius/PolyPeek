import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LineBasicMaterial,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshMatcapMaterial,
  Object3D,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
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

function createNeutralClayMatcapTexture(size = 128): DataTexture {
  const data = new Uint8Array(size * size * 4);

  const l1x = 0.18;
  const l1y = 0.42;
  const l1z = 0.89;
  const l1Len = Math.hypot(l1x, l1y, l1z);
  const k1x = l1x / l1Len;
  const k1y = l1y / l1Len;
  const k1z = l1z / l1Len;

  const l2x = -0.45;
  const l2y = -0.35;
  const l2z = 0.82;
  const l2Len = Math.hypot(l2x, l2y, l2z);
  const k2x = l2x / l2Len;
  const k2y = l2y / l2Len;
  const k2z = l2z / l2Len;

  for (let y = 0; y < size; y += 1) {
    const nyRaw = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x += 1) {
      const nxRaw = (x / (size - 1)) * 2 - 1;
      const r2 = nxRaw * nxRaw + nyRaw * nyRaw;

      let nx = nxRaw;
      let ny = nyRaw;
      let nz = 0;
      if (r2 >= 1) {
        const invR = 1 / Math.sqrt(r2);
        nx *= invR;
        ny *= invR;
      } else {
        nz = Math.sqrt(1 - r2);
      }

      const d1 = Math.max(0, nx * k1x + ny * k1y + nz * k1z);
      const d2 = Math.max(0, nx * k2x + ny * k2y + nz * k2z);
      const shade = Math.min(1, 0.34 + 0.46 * d1 + 0.14 * d2);

      const r = Math.round(shade * 238);
      const g = Math.round(shade * 241);
      const b = Math.round(shade * 245);

      const offset = (y * size + x) * 4;
      data[offset] = r;
      data[offset + 1] = g;
      data[offset + 2] = b;
      data[offset + 3] = 255;
    }
  }

  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function createSolidOverrideMaterial(): {
  material: MeshMatcapMaterial;
  matcap: DataTexture;
} {
  const matcap = createNeutralClayMatcapTexture();
  const material = new MeshMatcapMaterial({
    name: 'PolyPeekSolidOverride',
    matcap,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 2.5,
    polygonOffsetUnits: 2.5,
  });
  material.userData['isDisplayModeOverride'] = true;
  return { material, matcap };
}

function createWireframeSurfaceMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    name: 'PolyPeekWireframeSurfaceOverride',
    colorWrite: false,
    depthWrite: false,
  });
  material.userData['isDisplayModeOverride'] = true;
  return material;
}

function createWireframeLineMaterial(): LineBasicMaterial {
  const material = new LineBasicMaterial({
    name: 'PolyPeekWireframeLineOverride',
    color: '#72b5cf',
    transparent: true,
    opacity: 0.9,
    depthTest: false,
    depthWrite: false,
  });
  material.userData['isDisplayModeOverride'] = true;
  return material;
}

function createTopologyLineMaterial(): LineBasicMaterial {
  const material = new LineBasicMaterial({
    name: 'PolyPeekTopologyLineOverride',
    color: '#0e202b',
    transparent: true,
    opacity: 0.92,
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

  let solidMaterial: MeshMatcapMaterial | null = null;
  let solidMatcap: DataTexture | null = null;
  let wireframeSurfaceMaterial: MeshBasicMaterial | null = null;
  let wireframeLineMaterial: LineBasicMaterial | null = null;
  let topologyLineMaterial: LineBasicMaterial | null = null;
  let edgeOverlays: LineSegments[] | null = null;
  let isDisposed = false;

  const restoreOriginals = () => {
    for (const [mesh, original] of originalMaterials) {
      mesh.material = original;
    }
  };

  const ensureSolidMaterial = (): MeshMatcapMaterial => {
    if (!solidMaterial) {
      const created = createSolidOverrideMaterial();
      solidMaterial = created.material;
      solidMatcap = created.matcap;
    }
    return solidMaterial;
  };

  const ensureEdgeOverlays = (initialMaterial: LineBasicMaterial): LineSegments[] => {
    if (edgeOverlays !== null) {
      return edgeOverlays;
    }

    const created: LineSegments[] = [];

    if (originalFaces && originalFaces.length > 0) {
      const meshesByName = new Map<string, Mesh[]>();
      for (const mesh of originalMaterials.keys()) {
        const list = meshesByName.get(mesh.name);
        if (list) {
          list.push(mesh);
        } else {
          meshesByName.set(mesh.name, [mesh]);
        }
      }

      for (const entry of originalFaces) {
        const segments = buildEdgesFromOriginalFaces(entry);
        const lineNode = buildLineSegmentsNode(segments, initialMaterial);
        if (!lineNode) {
          continue;
        }
        const candidates = meshesByName.get(entry.meshName);
        const matchedMesh = candidates && candidates.length > 0 ? candidates.shift() : undefined;
        const host = matchedMesh ?? root;
        host.add(lineNode);
        created.push(lineNode);
      }
    } else {
      for (const mesh of originalMaterials.keys()) {
        const segments = buildEdgesFromBufferGeometry(mesh.geometry);
        const lineNode = buildLineSegmentsNode(segments, initialMaterial);
        if (!lineNode) {
          continue;
        }
        mesh.add(lineNode);
        created.push(lineNode);
      }
    }

    edgeOverlays = created;
    return created;
  };

  const hideEdgeOverlays = () => {
    if (!edgeOverlays) {
      return;
    }
    for (const overlay of edgeOverlays) {
      overlay.visible = false;
    }
  };

  const showEdgeOverlaysWith = (lineMaterial: LineBasicMaterial) => {
    const overlays = ensureEdgeOverlays(lineMaterial);
    for (const overlay of overlays) {
      overlay.material = lineMaterial;
      overlay.visible = true;
    }
  };

  return {
    apply(mode: DisplayMode): void {
      if (isDisposed) {
        return;
      }

      if (mode === 'material') {
        restoreOriginals();
        hideEdgeOverlays();
        return;
      }

      if (mode === 'wireframe') {
        if (!wireframeSurfaceMaterial) {
          wireframeSurfaceMaterial = createWireframeSurfaceMaterial();
        }
        if (!wireframeLineMaterial) {
          wireframeLineMaterial = createWireframeLineMaterial();
        }
        for (const mesh of originalMaterials.keys()) {
          mesh.material = wireframeSurfaceMaterial;
        }
        showEdgeOverlaysWith(wireframeLineMaterial);
        return;
      }

      const clayMaterial = ensureSolidMaterial();
      for (const mesh of originalMaterials.keys()) {
        mesh.material = clayMaterial;
      }

      if (mode === 'topology') {
        if (!topologyLineMaterial) {
          topologyLineMaterial = createTopologyLineMaterial();
        }
        showEdgeOverlaysWith(topologyLineMaterial);
      } else {
        hideEdgeOverlays();
      }
    },

    dispose(): void {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      restoreOriginals();

      if (edgeOverlays) {
        for (const overlay of edgeOverlays) {
          overlay.parent?.remove(overlay);
          overlay.geometry.dispose();
        }
        edgeOverlays = null;
      }

      solidMaterial?.dispose();
      solidMatcap?.dispose();
      wireframeSurfaceMaterial?.dispose();
      wireframeLineMaterial?.dispose();
      topologyLineMaterial?.dispose();
      solidMaterial = null;
      solidMatcap = null;
      wireframeSurfaceMaterial = null;
      wireframeLineMaterial = null;
      topologyLineMaterial = null;
      originalMaterials.clear();
    },
  };
}
