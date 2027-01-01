import { Mesh, MeshPhongMaterial } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { analyzeMesh } from '../core';
import { loadModel } from './index';

const CUBE_OBJ_WITH_MTL = `# Blender 4.2.0
mtllib crate.mtl
o Crate
v -1 -1 1
v 1 -1 1
v 1 1 1
v -1 1 1
v -1 -1 -1
v 1 -1 -1
v 1 1 -1
v -1 1 -1
vt 0 0
vt 1 0
vt 1 1
vt 0 1
usemtl CrateMat
f 1/1 2/2 3/3 4/4
f 5/1 8/2 7/3 6/4
f 1/1 4/2 8/3 5/4
f 2/1 6/2 7/3 3/4
f 4/1 3/2 7/3 8/4
f 1/1 5/2 6/3 2/4
`;

const SIMPLE_TRIANGLE_OBJ = `v 0 0 0
v 1 0 0
v 0 1 0
f 1 2 3
`;

describe('OBJ, MTL, and texture loader', () => {
  it('loads a standalone OBJ file without MTL', async () => {
    const objFile = new File([SIMPLE_TRIANGLE_OBJ], 'triangle.obj', { type: 'text/plain' });

    const doc = await loadModel([objFile]);

    expect(doc.file).toEqual({
      name: 'triangle.obj',
      format: 'obj',
      sizeBytes: objFile.size,
    });
    expect(doc.warnings).toEqual([]);

    let meshCount = 0;
    doc.object.traverse((node) => {
      if (node instanceof Mesh) {
        meshCount += 1;
      }
    });
    expect(meshCount).toBe(1);

    doc.dispose();
  });

  it('loads OBJ with matching MTL and companion textures matched case-insensitively by basename', async () => {
    const mtlText = `newmtl CrateMat
Kd 0.8 0.6 0.4
map_Kd C:\\Assets\\Textures\\Crate_Albedo.PNG
`;
    const objFile = new File([CUBE_OBJ_WITH_MTL], 'crate.obj');
    const mtlFile = new File([mtlText], 'CRATE.MTL');
    const textureFile = new File([new Uint8Array([137, 80, 78, 71])], 'crate_albedo.png', {
      type: 'image/png',
    });

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:crate-albedo');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    try {
      const doc = await loadModel([objFile, mtlFile, textureFile]);

      expect(doc.file.format).toBe('obj');
      expect(doc.metadata.generator).toBe('Blender 4.2.0');
      expect(doc.warnings).toEqual([]);
      expect(createUrlSpy).toHaveBeenCalledWith(textureFile);

      let loadedMesh: Mesh | null = null;
      doc.object.traverse((node) => {
        if (node instanceof Mesh) {
          loadedMesh = node;
        }
      });
      expect(loadedMesh).not.toBeNull();

      const material = (loadedMesh as unknown as Mesh).material as MeshPhongMaterial;
      expect(material.name).toBe('CrateMat');
      expect(material.map).not.toBeNull();

      doc.dispose();
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:crate-albedo');
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
    }
  });

  it('loads OBJ with MTL when textures are missing and reports missing filenames in warnings', async () => {
    const mtlText = `newmtl CrateMat
Kd 0.5 0.7 0.9
map_Kd textures/missing_albedo.png
map_Bump -bm 1.0 C:\\maps\\missing_normal.jpg
`;
    const objFile = new File([CUBE_OBJ_WITH_MTL], 'crate.obj');
    const mtlFile = new File([mtlText], 'crate.mtl');

    const doc = await loadModel([objFile, mtlFile]);

    expect(doc.file.format).toBe('obj');
    expect(doc.warnings.some((warning) => warning.includes('missing_albedo.png'))).toBe(true);
    expect(doc.warnings.some((warning) => warning.includes('missing_normal.jpg'))).toBe(true);

    let loadedMesh: Mesh | null = null;
    doc.object.traverse((node) => {
      if (node instanceof Mesh) {
        loadedMesh = node;
      }
    });
    expect(loadedMesh).not.toBeNull();
    const material = (loadedMesh as unknown as Mesh).material as MeshPhongMaterial;
    expect(material.map).toBeNull();
    expect(material.bumpMap).toBeNull();

    doc.dispose();
  });

  it('warns when an OBJ references an MTL file that was not supplied', async () => {
    const objFile = new File([CUBE_OBJ_WITH_MTL], 'crate.obj');

    const doc = await loadModel([objFile]);

    expect(doc.file.format).toBe('obj');
    expect(doc.warnings.some((warning) => /crate\.mtl/i.test(warning))).toBe(true);

    doc.dispose();
  });

  it('throws a clear error for an OBJ file with no vertex definitions', async () => {
    const emptyObj = new File(['# empty file\n'], 'empty.obj');

    await expect(loadModel([emptyObj])).rejects.toThrow(/vertex|empty|invalid/i);
  });

  it('extracts original quad faces for OBJ cube yielding 8 vertices, 12 edges, and 6 quads in analyzeMesh', async () => {
    const objFile = new File([CUBE_OBJ_WITH_MTL], 'crate.obj');
    const doc = await loadModel([objFile]);

    expect(doc.originalFaces).not.toBeNull();
    expect(doc.originalFaces!.length).toBe(1);
    expect(doc.originalFaces![0]!.meshName).toBe('Crate');

    const stats = analyzeMesh({
      meshes: [],
      originalFaces: doc.originalFaces,
      materialCount: 1,
      textures: [],
      uvSets: [],
      animationCount: 0,
      boneCount: 0,
      boundingBox: { width: 2, height: 2, depth: 2 },
    });

    expect(stats.vertexCount).toBe(8);
    expect(stats.edgeCount).toBe(12);
    expect(stats.triangleCount).toBe(0);
    expect(stats.quadCount).toBe(6);
    expect(stats.ngonCount).toBe(0);

    doc.dispose();
  });

  it('binds multiple MTL texture maps (diffuse, normal, specular), preserves brightness when Kd is zero, and labels texture filenames', async () => {
    const mtlText = `newmtl CrateMat
Kd 0 0 0
map_Kd textures/Crate_Diffuse.png
norm textures/Crate_Normal.png
map_Ks textures/Crate_Spec.jpg
`;
    const objFile = new File([CUBE_OBJ_WITH_MTL], 'crate.obj');
    const mtlFile = new File([mtlText], 'crate.mtl');
    const diffuseFile = new File([new Uint8Array([137, 80, 78, 71])], 'crate_diffuse.png', {
      type: 'image/png',
    });
    const normalFile = new File([new Uint8Array([137, 80, 78, 71])], 'crate_normal.png', {
      type: 'image/png',
    });
    const specFile = new File([new Uint8Array([255, 216, 255])], 'crate_spec.jpg', {
      type: 'image/jpeg',
    });

    let urlCounter = 0;
    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:tex-${++urlCounter}`);
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    try {
      const doc = await loadModel([objFile, mtlFile, diffuseFile, normalFile, specFile]);

      expect(doc.warnings).toEqual([]);
      let loadedMesh: Mesh | null = null;
      doc.object.traverse((node) => {
        if (node instanceof Mesh) {
          loadedMesh = node;
        }
      });
      expect(loadedMesh).not.toBeNull();
      const material = (loadedMesh as unknown as Mesh).material as MeshPhongMaterial;
      expect(material.color.getHexString()).toBe('ffffff');
      expect(material.map).not.toBeNull();
      expect(material.map?.name).toBe('crate_diffuse.png');
      expect(material.normalMap).not.toBeNull();
      expect(material.normalMap?.name).toBe('crate_normal.png');
      expect(material.specularMap).not.toBeNull();
      expect(material.specularMap?.name).toBe('crate_spec.jpg');

      doc.dispose();
      expect(revokeUrlSpy).toHaveBeenCalledTimes(3);
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
    }
  });
});
