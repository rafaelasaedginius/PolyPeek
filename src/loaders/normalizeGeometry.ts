import { Mesh, Object3D } from 'three';

export function ensureVertexNormals(root: Object3D): void {
  root.traverse((node) => {
    if (node instanceof Mesh) {
      const geometry = node.geometry;
      if (!geometry.getAttribute('normal') && geometry.getAttribute('position')) {
        geometry.computeVertexNormals();
      }
    }
  });
}
