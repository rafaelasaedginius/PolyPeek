import { Mesh, MeshPhongMaterial } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { analyzeMesh } from '../core';
import { loadModel } from './index';

function createMinimalAsciiFbx(texturePath?: string): string {
  const textureObjects = texturePath
    ? `
	Video: 500000, "Video::DiffuseVideo", "Clip" {
		Type: "Clip"
		Properties70:  {
			P: "Path", "KString", "XRefUrl", "", "${texturePath}"
		}
		UseMipMap: 0
		Filename: "${texturePath}"
		RelativeFilename: "${texturePath}"
	}
	Texture: 400000, "Texture::DiffuseTex", "" {
		Type: "TextureVideoClip"
		Version: 202
		TextureName: "Texture::DiffuseTex"
		Media: "Video::DiffuseVideo"
		FileName: "${texturePath}"
		RelativeFilename: "${texturePath}"
		ModelUVTranslation: 0,0
		ModelUVScaling: 1,1
		Texture_Alpha_Source: "None"
	}`
    : '';

  const textureConnections = texturePath
    ? `
	C: "OP",400000,300000, "DiffuseColor"
	C: "OO",500000,400000`
    : '';

  return `; FBX 7.4.0 project file
FBXHeaderExtension:  {
	FBXHeaderVersion: 1003
	FBXVersion: 7400
	Creator: "PolyPeek FBX Test Exporter"
}
GlobalSettings:  {
	Version: 1000
	Properties70:  {
		P: "UpAxis", "int", "Integer", "",1
		P: "UpAxisSign", "int", "Integer", "",1
		P: "FrontAxis", "int", "Integer", "",2
		P: "FrontAxisSign", "int", "Integer", "",1
		P: "CoordAxis", "int", "Integer", "",0
		P: "CoordAxisSign", "int", "Integer", "",1
		P: "UnitScaleFactor", "double", "Number", "",1
	}
}
Objects:  {
	Geometry: 100000, "Geometry::PlaneGeo", "Mesh" {
		Vertices: *12 {
			a: -1,-1,0,1,-1,0,1,1,0,-1,1,0
		}
		PolygonVertexIndex: *4 {
			a: 0,1,2,-4
		}
		GeometryVersion: 124
		LayerElementUV: 0 {
			Version: 101
			Name: "UVMap"
			MappingInformationType: "ByPolygonVertex"
			ReferenceInformationType: "Direct"
			UV: *8 {
				a: 0,0,1,0,1,1,0,1
			}
		}
		Layer: 0 {
			Version: 100
			LayerElement:  {
				Type: "LayerElementUV"
				TypedIndex: 0
			}
		}
	}
	Model: 200000, "Model::Plane", "Mesh" {
		Version: 232
		Properties70:  {
			P: "Lcl Translation", "Lcl Translation", "", "A",0,0,0
		}
		Shading: T
		Culling: "CullingOff"
	}
	Material: 300000, "Material::PlaneMat", "" {
		Version: 102
		ShadingModel: "phong"
		MultiLayer: 0
		Properties70:  {
			P: "DiffuseColor", "Color", "", "A",0.7,0.8,0.9
		}
	}${textureObjects}
}
Connections:  {
	C: "OO",200000,0
	C: "OO",100000,200000
	C: "OO",300000,200000${textureConnections}
}
`;
}

function stubFakeImageDocument(): () => void {
  const originalDocument = globalThis.document;
  const fakeDocument = {
    createElementNS: () => {
      const img = {
        src: '',
        crossOrigin: '',
        addEventListener(event: string, listener: () => void) {
          if (event === 'load') {
            queueMicrotask(() => listener());
          }
        },
        removeEventListener() {},
      };
      return img;
    },
  };
  vi.stubGlobal('document', fakeDocument);
  return () => {
    if (originalDocument === undefined) {
      vi.unstubAllGlobals();
    } else {
      vi.stubGlobal('document', originalDocument);
    }
  };
}

describe('FBX loader', () => {
  it('loads a valid ASCII FBX file and extracts geometry and metadata', async () => {
    const fbxText = createMinimalAsciiFbx();
    const fbxFile = new File([fbxText], 'plane.fbx');

    const doc = await loadModel([fbxFile]);

    expect(doc.file).toEqual({
      name: 'plane.fbx',
      format: 'fbx',
      sizeBytes: fbxFile.size,
    });
    expect(doc.metadata).toEqual({
      generator: 'PolyPeek FBX Test Exporter',
      version: '7.4',
      upAxis: 'Y',
      units: 'cm',
    });
    expect(doc.warnings).toEqual([]);

    let meshCount = 0;
    doc.object.traverse((node) => {
      if (node instanceof Mesh) {
        meshCount += 1;
      }
    });
    expect(meshCount).toBe(1);
    expect(doc.originalFaces).not.toBeNull();
    expect(doc.originalFaces!.length).toBe(1);
    expect(doc.originalFaces![0]!.meshName).toBe('Plane');

    const stats = analyzeMesh({
      meshes: [],
      originalFaces: doc.originalFaces,
      materialCount: 1,
      textures: [],
      uvSets: [],
      animationCount: 0,
      boneCount: 0,
      boundingBox: { width: 2, height: 2, depth: 0 },
    });

    expect(stats.vertexCount).toBe(4);
    expect(stats.edgeCount).toBe(4);
    expect(stats.triangleCount).toBe(0);
    expect(stats.quadCount).toBe(1);
    expect(stats.ngonCount).toBe(0);

    doc.dispose();
  });

  it('matches companion textures case-insensitively by basename and revokes Object URL on dispose', async () => {
    const restoreDom = stubFakeImageDocument();
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fbx-wood');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    try {
      const fbxText = createMinimalAsciiFbx('C:\\\\Project\\\\Textures\\\\Wood_Albedo.PNG');
      const fbxFile = new File([fbxText], 'crate.fbx');
      const textureFile = new File([new Uint8Array([137, 80, 78, 71])], 'wood_albedo.png', {
        type: 'image/png',
      });

      const doc = await loadModel([fbxFile, textureFile]);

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
      expect(material.map).not.toBeNull();

      doc.dispose();
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:fbx-wood');
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
      restoreDom();
    }
  });

  it('loads FBX when external textures are missing and reports missing filenames in warnings', async () => {
    const restoreDom = stubFakeImageDocument();

    try {
      const fbxText = createMinimalAsciiFbx('textures/missing_diffuse.jpg');
      const fbxFile = new File([fbxText], 'missing-tex.fbx');

      const doc = await loadModel([fbxFile]);

      expect(doc.file.format).toBe('fbx');
      expect(doc.warnings.some((warning) => warning.includes('missing_diffuse.jpg'))).toBe(true);

      let meshCount = 0;
      doc.object.traverse((node) => {
        if (node instanceof Mesh) {
          meshCount += 1;
        }
      });
      expect(meshCount).toBe(1);

      doc.dispose();
    } finally {
      restoreDom();
    }
  });

  it('throws a clear error for corrupted or invalid FBX files', async () => {
    const invalidFbx = new File(['not a real fbx file'], 'broken.fbx');

    await expect(loadModel([invalidFbx])).rejects.toThrow(/FBX|invalid|corrupted/i);
  });
});
