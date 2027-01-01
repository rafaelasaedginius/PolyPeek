import {
  AnimationClip,
  Bone,
  BoxGeometry,
  BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Texture,
} from 'three';
import { describe, expect, it } from 'vitest';
import { analyzeMesh, type ModelDocument } from '../core';
import { extractAnalysisInput } from './extractAnalysisInput';

describe('extractAnalysisInput', () => {
  it('extracts geometry, materials, textures with resolution, UV sets, bones, animations, and bounding box', () => {
    const root = new Group();
    const geometry = new BoxGeometry(2, 4, 6);
    geometry.setAttribute('uv1', new BufferAttribute(new Float32Array(geometry.attributes['position']!.count * 2), 2));

    const texture = new Texture();
    texture.name = 'hero_albedo.png';
    texture.image = { width: 1024, height: 512 };

    const material = new MeshStandardMaterial({ map: texture });
    const mesh = new Mesh(geometry, material);
    mesh.name = 'Crate';

    const boneRoot = new Bone();
    const boneChild = new Bone();
    boneRoot.add(boneChild);

    root.add(mesh, boneRoot);
    root.animations = [new AnimationClip('Idle', 1, [])];

    const doc: ModelDocument = {
      object: root,
      file: { name: 'crate.glb', format: 'glb', sizeBytes: 2048 },
      originalFaces: null,
      metadata: { generator: 'Test', version: '2.0', upAxis: 'Y', units: 'm' },
      warnings: [],
      dispose: () => {},
    };

    const input = extractAnalysisInput(doc);
    const stats = analyzeMesh(input);

    expect(stats.meshCount).toBe(1);
    expect(stats.triangleCount).toBe(12);
    expect(stats.quadCount).toBeNull();
    expect(stats.ngonCount).toBeNull();
    expect(stats.materialCount).toBe(1);
    expect(stats.textures).toEqual([{ name: 'hero_albedo.png', width: 1024, height: 512 }]);
    expect(stats.uvSets).toEqual(['UV0', 'UV1']);
    expect(stats.animationCount).toBe(1);
    expect(stats.boneCount).toBe(2);
    expect(stats.boundingBox.width).toBeCloseTo(2, 4);
    expect(stats.boundingBox.height).toBeCloseTo(4, 4);
    expect(stats.boundingBox.depth).toBeCloseTo(6, 4);

    geometry.dispose();
    material.dispose();
    texture.dispose();
  });
});
