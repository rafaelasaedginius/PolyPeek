import {
  BoxGeometry,
  Color,
  DataTexture,
  Group,
  LineBasicMaterial,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshMatcapMaterial,
  MeshStandardMaterial,
  Texture,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { OriginalMeshFaces } from '../core';
import { createDisplayModeController } from './displayModes';

function createSampleScene() {
  const root = new Group();
  const texture = new Texture();
  const standardMat = new MeshStandardMaterial({
    name: 'HeroMat',
    color: new Color('#ff5522'),
    roughness: 0.35,
    metalness: 0.8,
    map: texture,
  });
  const meshA: Mesh<BoxGeometry, Material | Material[]> = new Mesh(
    new BoxGeometry(1, 1, 1),
    standardMat,
  );

  const subMat1 = new MeshStandardMaterial({ name: 'Sub1', color: new Color('#22aa55') });
  const subMat2 = new MeshBasicMaterial({ name: 'Sub2', color: new Color('#2255ff') });
  const multiMatArray: Material[] = [subMat1, subMat2];
  const meshB: Mesh<BoxGeometry, Material | Material[]> = new Mesh(
    new BoxGeometry(1, 1, 1),
    multiMatArray,
  );

  root.add(meshA, meshB);

  return { root, meshA, meshB, standardMat, texture, multiMatArray, subMat1, subMat2 };
}

function collectEdgeOverlays(root: Group): LineSegments[] {
  const overlays: LineSegments[] = [];
  root.traverse((node) => {
    if (node instanceof LineSegments && node.userData['isTopologyOverlay'] === true) {
      overlays.push(node);
    }
  });
  return overlays;
}

describe('createDisplayModeController', () => {
  it('switches across solid, wireframe, topology, and material without mutating original materials or textures', () => {
    const { root, meshA, meshB, standardMat, texture, multiMatArray, subMat1, subMat2 } =
      createSampleScene();
    const controller = createDisplayModeController(root);

    controller.apply('solid');

    expect(meshA.material).not.toBe(standardMat);
    expect(meshB.material).not.toBe(multiMatArray);
    expect(meshA.material).toBeInstanceOf(MeshMatcapMaterial);
    expect((meshA.material as MeshMatcapMaterial).matcap).toBeInstanceOf(DataTexture);
    expect(standardMat.color.getHexString()).toBe('ff5522');
    expect(standardMat.map).toBe(texture);
    expect(standardMat.wireframe).toBe(false);
    expect(subMat1.wireframe).toBe(false);
    expect(subMat2.wireframe).toBe(false);

    controller.apply('wireframe');

    expect(meshA.material).toBeInstanceOf(MeshBasicMaterial);
    expect((meshA.material as MeshBasicMaterial).colorWrite).toBe(false);
    const wireOverlays = collectEdgeOverlays(root);
    expect(wireOverlays.length).toBe(2);
    expect(wireOverlays.every((overlay) => overlay.visible)).toBe(true);
    expect(wireOverlays[0]!.material).toBeInstanceOf(LineBasicMaterial);
    expect(standardMat.wireframe).toBe(false);
    expect(standardMat.map).toBe(texture);

    controller.apply('topology');

    expect(meshA.material).toBeInstanceOf(MeshMatcapMaterial);
    const topoOverlays = collectEdgeOverlays(root);
    expect(topoOverlays).toEqual(wireOverlays);
    expect(topoOverlays.every((overlay) => overlay.visible)).toBe(true);
    expect(standardMat.wireframe).toBe(false);

    controller.apply('material');

    expect(meshA.material).toBe(standardMat);
    expect(meshB.material).toBe(multiMatArray);
    expect(collectEdgeOverlays(root).every((overlay) => !overlay.visible)).toBe(true);
    expect(standardMat.color.getHexString()).toBe('ff5522');
    expect(standardMat.map).toBe(texture);

    controller.dispose();
  });

  it('restores original materials and disposes only override materials, MatCap texture, and edge geometries on dispose', () => {
    const { root, meshA, meshB, standardMat, multiMatArray, subMat1, subMat2 } =
      createSampleScene();
    const origDisposeSpy = vi.spyOn(standardMat, 'dispose');
    const sub1DisposeSpy = vi.spyOn(subMat1, 'dispose');
    const sub2DisposeSpy = vi.spyOn(subMat2, 'dispose');

    const controller = createDisplayModeController(root);
    controller.apply('solid');
    const solidOverride = meshA.material as MeshMatcapMaterial;
    const solidDisposeSpy = vi.spyOn(solidOverride, 'dispose');
    const matcapDisposeSpy = vi.spyOn(solidOverride.matcap!, 'dispose');

    controller.apply('wireframe');
    const wireframeSurface = meshA.material as MeshBasicMaterial;
    const wireframeSurfaceDisposeSpy = vi.spyOn(wireframeSurface, 'dispose');
    const overlays = collectEdgeOverlays(root);
    const wireLineDisposeSpy = vi.spyOn(overlays[0]!.material as LineBasicMaterial, 'dispose');
    const edgeGeomDisposeSpy = vi.spyOn(overlays[0]!.geometry, 'dispose');

    controller.apply('topology');
    const topoLineDisposeSpy = vi.spyOn(overlays[0]!.material as LineBasicMaterial, 'dispose');

    controller.dispose();

    expect(meshA.material).toBe(standardMat);
    expect(meshB.material).toBe(multiMatArray);
    expect(solidDisposeSpy).toHaveBeenCalledTimes(1);
    expect(matcapDisposeSpy).toHaveBeenCalledTimes(1);
    expect(wireframeSurfaceDisposeSpy).toHaveBeenCalledTimes(1);
    expect(wireLineDisposeSpy).toHaveBeenCalledTimes(1);
    expect(topoLineDisposeSpy).toHaveBeenCalledTimes(1);
    expect(edgeGeomDisposeSpy).toHaveBeenCalledTimes(1);
    expect(collectEdgeOverlays(root).length).toBe(0);
    expect(origDisposeSpy).not.toHaveBeenCalled();
    expect(sub1DisposeSpy).not.toHaveBeenCalled();
    expect(sub2DisposeSpy).not.toHaveBeenCalled();
  });

  it('reuses override materials lazily and marks them as display mode overrides', () => {
    const { root, meshA, meshB } = createSampleScene();
    const controller = createDisplayModeController(root);

    controller.apply('solid');
    const firstSolid = meshA.material as MeshMatcapMaterial;
    expect(meshB.material).toBe(firstSolid);
    expect(firstSolid.userData['isDisplayModeOverride']).toBe(true);

    controller.apply('material');
    controller.apply('solid');
    expect(meshA.material).toBe(firstSolid);

    controller.dispose();
  });

  it('renders identical original-face quad/n-gon edges in both wireframe and topology modes without triangulation diagonals', () => {
    const { root } = createSampleScene();
    const quadCube: OriginalMeshFaces[] = [
      {
        meshName: 'QuadCube',
        vertexPositions: new Float32Array([
          -1, -1, 1,
          1, -1, 1,
          1, 1, 1,
          -1, 1, 1,
          -1, -1, -1,
          1, -1, -1,
          1, 1, -1,
          -1, 1, -1,
        ]),
        faces: [
          [0, 1, 2, 3],
          [4, 7, 6, 5],
          [0, 3, 7, 4],
          [1, 5, 6, 2],
          [3, 2, 6, 7],
          [0, 4, 5, 1],
        ],
      },
    ];

    const controller = createDisplayModeController(root, quadCube);
    controller.apply('wireframe');
    const wireOverlays = collectEdgeOverlays(root);
    expect(wireOverlays.length).toBe(1);
    expect(wireOverlays[0]!.geometry.getAttribute('position').count).toBe(24);
    expect((wireOverlays[0]!.material as LineBasicMaterial).depthTest).toBe(false);

    controller.apply('topology');
    const topoOverlays = collectEdgeOverlays(root);
    expect(topoOverlays).toEqual(wireOverlays);
    expect(topoOverlays[0]!.geometry.getAttribute('position').count).toBe(24);
    expect((topoOverlays[0]!.material as LineBasicMaterial).depthTest).toBe(true);

    controller.dispose();
  });
});
