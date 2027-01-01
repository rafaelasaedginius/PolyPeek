import { Box3, Object3D, Sphere, Vector3 } from 'three';
import type { Vec3Tuple } from '../core';

export interface CameraFrame {
  target: Vec3Tuple;
  position: Vec3Tuple;
  distance: number;
  radius: number;
  near: number;
  far: number;
  minZ: number;
  size: Vec3Tuple;
  gridSize: number;
  gridCellSize: number;
  gridSectionSize: number;
}

const DEFAULT_VIEW_DIRECTION = new Vector3(1, -1.35, 0.65).normalize();

function computeGridMetrics(maxDimension: number): {
  gridCellSize: number;
  gridSectionSize: number;
  gridSize: number;
} {
  const safeMax = Math.max(maxDimension, 0.01);
  const rawStep = safeMax / 4;
  const exponent = Math.floor(Math.log10(rawStep));
  const magnitude = Math.pow(10, exponent);
  const normalized = rawStep / magnitude;

  let stepMultiplier = 1;
  if (normalized >= 5) {
    stepMultiplier = 5;
  } else if (normalized >= 2) {
    stepMultiplier = 2;
  }

  const gridCellSize = Math.max(stepMultiplier * magnitude, 0.01);
  const gridSectionSize = gridCellSize * 5;
  const gridSize = gridCellSize * 40;

  return { gridCellSize, gridSectionSize, gridSize };
}

export function createDefaultFrame(): CameraFrame {
  const distance = 4.8;
  const position: Vec3Tuple = [
    DEFAULT_VIEW_DIRECTION.x * distance,
    DEFAULT_VIEW_DIRECTION.y * distance,
    DEFAULT_VIEW_DIRECTION.z * distance,
  ];
  const grid = computeGridMetrics(2);

  return {
    target: [0, 0, 0],
    position,
    distance,
    radius: 1,
    near: 0.05,
    far: 200,
    minZ: 0,
    size: [0, 0, 0],
    ...grid,
  };
}

export function computeModelFrame(
  object: Object3D | null,
  fovDegrees = 45,
  aspect = 1.5,
  padding = 1.35,
): CameraFrame {
  if (!object) {
    return createDefaultFrame();
  }

  object.updateWorldMatrix(true, true);
  const box = new Box3().setFromObject(object);
  if (box.isEmpty()) {
    return createDefaultFrame();
  }

  const rawCenter = box.getCenter(new Vector3());
  const rawSize = box.getSize(new Vector3());
  const sphere = box.getBoundingSphere(new Sphere());

  const centerZUp = new Vector3(rawCenter.x, -rawCenter.z, rawCenter.y);
  const sizeZUp: Vec3Tuple = [rawSize.x, rawSize.z, rawSize.y];
  const minZ = box.min.y;

  const maxDimension = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  const radius = Math.max(sphere.radius, maxDimension * 0.5, 0.001);

  const safeAspect = Math.max(aspect, 0.25);
  const vFov = (fovDegrees * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * safeAspect);
  const limitingHalfFov = Math.min(vFov, hFov) / 2;

  const distance = (radius / Math.sin(limitingHalfFov)) * padding;
  const cameraPos = centerZUp
    .clone()
    .addScaledVector(DEFAULT_VIEW_DIRECTION, distance);

  const near = Math.max(distance / 1000, 0.001);
  const far = Math.max(distance * 50, distance + radius * 10, 100);
  const grid = computeGridMetrics(maxDimension);

  return {
    target: [centerZUp.x, centerZUp.y, centerZUp.z],
    position: [cameraPos.x, cameraPos.y, cameraPos.z],
    distance,
    radius,
    near,
    far,
    minZ,
    size: sizeZUp,
    ...grid,
  };
}

export function computeAxisViewPosition(
  target: Vec3Tuple,
  distance: number,
  axis: Vec3Tuple,
): Vec3Tuple {
  const dir = new Vector3(axis[0], axis[1], axis[2]);
  if (dir.lengthSq() === 0) {
    return [target[0], target[1] - distance, target[2]];
  }
  dir.normalize();
  return [
    target[0] + dir.x * distance,
    target[1] + dir.y * distance,
    target[2] + dir.z * distance,
  ];
}
