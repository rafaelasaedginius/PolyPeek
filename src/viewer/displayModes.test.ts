import {
  BoxGeometry,
  Color,
  DataTexture,
  Group,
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

describe('createDisplayModeController', () => {
  it('switches to unlit MatCap solid and wireframe without mutating original materials or textures', () => {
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

    expect(meshA.material).not.toBe(standardMat);
    expect(meshA.material).toBeInstanceOf(MeshBasicMaterial);
    expect((meshA.material as MeshBasicMaterial).wireframe).toBe(true);
    expect(standardMat.wireframe).toBe(false);
    expect(standardMat.map).toBe(texture);

    controller.apply('topology');

    expect(meshA.material).toBeInstanceOf(MeshMatcapMaterial);
    expect((meshA.material as MeshMatcapMaterial).matcap).toBeInstanceOf(DataTexture);
    expect(standardMat.wireframe).toBe(false);

    controller.apply('material');

    expect(meshA.material).toBe(standardMat);
    expect(meshB.material).toBe(multiMatArray);
    expect(standardMat.color.getHexString()).toBe('ff5522');
    expect(standardMat.map).toBe(texture);

    controller.dispose();
  });

  it('restores original materials and disposes only override materials and MatCap texture on dispose', () => {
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
    const wireframeOverride = meshA.material as MeshBasicMaterial;
    const wireframeDisposeSpy = vi.spyOn(wireframeOverride, 'dispose');

    controller.dispose();

    expect(meshA.material).toBe(standardMat);
    expect(meshB.material).toBe(multiMatArray);
    expect(solidDisposeSpy).toHaveBeenCalledTimes(1);
    expect(matcapDisposeSpy).toHaveBeenCalledTimes(1);
    expect(wireframeDisposeSpy).toHaveBeenCalledTimes(1);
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

  it('renders unlit MatCap solid plus visible topology edge LineSegments overlay in topology mode and hides/disposes it cleanly', () => {
    const { root, meshA, standardMat } = createSampleScene();
    const controller = createDisplayModeController(root, null);

    controller.apply('topology');

    expect(meshA.material).toBeInstanceOf(MeshMatcapMaterial);
    expect(meshA.material).not.toBe(standardMat);

    const overlays: LineSegments[] = [];
    root.traverse((node) => {
      if (node instanceof LineSegments && node.userData['isTopologyOverlay'] === true) {
        overlays.push(node);
      }
    });
    expect(overlays.length).toBe(2);
    expect(overlays.every((overlay) => overlay.visible)).toBe(true);

    controller.apply('solid');
    expect(overlays.every((overlay) => !overlay.visible)).toBe(true);

    controller.apply('material');
    expect(meshA.material).toBe(standardMat);
    expect(overlays.every((overlay) => !overlay.visible)).toBe(true);

    const firstOverlayGeomDispose = vi.spyOn(overlays[0]!.geometry, 'dispose');
    controller.dispose();

    expect(firstOverlayGeomDispose).toHaveBeenCalledTimes(1);
    const remainingOverlays: LineSegments[] = [];
    root.traverse((node) => {
      if (node instanceof LineSegments && node.userData['isTopologyOverlay'] === true) {
        remainingOverlays.push(node);
      }
    });
    expect(remainingOverlays.length).toBe(0);
  });

  it('uses originalFaces without triangulation diagonals when provided in topology mode', () => {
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
    controller.apply('topology');

    const overlays: LineSegments[] = [];
    root.traverse((node) => {
      if (node instanceof LineSegments && node.userData['isTopologyOverlay'] === true) {
        overlays.push(node);
      }
    });
    expect(overlays.length).toBe(1);
    const posAttr = overlays[0]!.geometry.getAttribute('position');
    expect(posAttr.count).toBe(24);

    controller.dispose();
  });
});
