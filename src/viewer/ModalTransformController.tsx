import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { PerspectiveCamera, Vector3 } from 'three';
import {
  cloneTransform,
  roundTransformValue,
  sanitizeScaleValue,
  type TransformAxisLock,
  type Vec3Tuple,
} from '../core';
import { useAppStore } from '../state';

interface OrbitControlsLike {
  enabled: boolean;
}

interface ModalTransformControllerProps {
  pivot: Vec3Tuple;
}

function getWorldAxisVector(axis: Exclude<TransformAxisLock, 'all'>): Vector3 {
  if (axis === 'x') {
    return new Vector3(1, 0, 0);
  }
  if (axis === 'y') {
    return new Vector3(0, 1, 0);
  }
  return new Vector3(0, 0, 1);
}

function wrapDeltaAngle(delta: number): number {
  let wrapped = delta;
  while (wrapped > Math.PI) {
    wrapped -= Math.PI * 2;
  }
  while (wrapped < -Math.PI) {
    wrapped += Math.PI * 2;
  }
  return wrapped;
}

export function ModalTransformController({ pivot }: ModalTransformControllerProps) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const defaultControls = useThree((state) => state.controls) as OrbitControlsLike | null;

  const isModalTransform = useAppStore((state) => state.isModalTransform);
  const transformMode = useAppStore((state) => state.transformMode);
  const transformAxisLock = useAppStore((state) => state.transformAxisLock);

  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const axisLockRef = useRef<TransformAxisLock>(transformAxisLock);
  const applyAtPointerRef = useRef<((x: number, y: number) => void) | null>(null);
  axisLockRef.current = transformAxisLock;

  const pivotX = pivot[0];
  const pivotY = pivot[1];
  const pivotZ = pivot[2];

  useEffect(() => {
    const trackPointer = (event: PointerEvent) => {
      lastPointerRef.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener('pointermove', trackPointer, { passive: true });
    return () => window.removeEventListener('pointermove', trackPointer);
  }, []);

  useEffect(() => {
    if (!isModalTransform || transformMode === 'off') {
      return;
    }

    const store = useAppStore.getState();
    const startTransform = cloneTransform(store.modalTransformStart ?? store.transform);
    const rect = gl.domElement.getBoundingClientRect();

    const startWorldCenter = new Vector3(
      pivotX + startTransform.position[0],
      pivotY + startTransform.position[1],
      pivotZ + startTransform.position[2],
    );

    const projectedCenter = startWorldCenter.clone().project(camera);
    const screenCx = rect.left + (projectedCenter.x * 0.5 + 0.5) * rect.width;
    const screenCy = rect.top + (-projectedCenter.y * 0.5 + 0.5) * rect.height;

    const initialPointer = lastPointerRef.current ?? { x: screenCx + 80, y: screenCy };
    let anchorPointer = { x: initialPointer.x, y: initialPointer.y };
    let prevAngle = Math.atan2(anchorPointer.y - screenCy, anchorPointer.x - screenCx);
    let accumulatedAngleRad = 0;

    const depth = Math.max(camera.position.distanceTo(startWorldCenter), 0.1);
    const fovRad =
      camera instanceof PerspectiveCamera ? (camera.fov * Math.PI) / 180 : Math.PI / 4;
    const worldPerPixel = (2 * depth * Math.tan(fovRad / 2)) / Math.max(rect.height, 1);

    const camRight = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    const camUp = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

    if (defaultControls) {
      defaultControls.enabled = false;
    }

    const applyAtPointer = (clientX: number, clientY: number) => {
      const axisLock = axisLockRef.current;
      const dx = clientX - anchorPointer.x;
      const dy = clientY - anchorPointer.y;

      if (transformMode === 'translate') {
        if (axisLock === 'all') {
          const moveX = camRight.x * dx * worldPerPixel + camUp.x * -dy * worldPerPixel;
          const moveY = camRight.y * dx * worldPerPixel + camUp.y * -dy * worldPerPixel;
          const moveZ = camRight.z * dx * worldPerPixel + camUp.z * -dy * worldPerPixel;
          useAppStore.getState().setTransform({
            ...startTransform,
            position: [
              roundTransformValue(startTransform.position[0] + moveX, 3),
              roundTransformValue(startTransform.position[1] + moveY, 3),
              roundTransformValue(startTransform.position[2] + moveZ, 3),
            ],
          });
          return;
        }

        const axisVec = getWorldAxisVector(axisLock);
        const projectedTip = startWorldCenter.clone().add(axisVec).project(camera);
        const tipX = rect.left + (projectedTip.x * 0.5 + 0.5) * rect.width;
        const tipY = rect.top + (-projectedTip.y * 0.5 + 0.5) * rect.height;
        const sx = tipX - screenCx;
        const sy = tipY - screenCy;
        const screenLenSq = sx * sx + sy * sy;

        let worldDelta = 0;
        if (screenLenSq > 4) {
          worldDelta = (dx * sx + dy * sy) / screenLenSq;
        } else {
          worldDelta = (dx - dy) * worldPerPixel;
        }

        const nextPos: Vec3Tuple = [...startTransform.position];
        const axisIdx = axisLock === 'x' ? 0 : axisLock === 'y' ? 1 : 2;
        nextPos[axisIdx] = roundTransformValue(startTransform.position[axisIdx] + worldDelta, 3);
        useAppStore.getState().setTransform({
          ...startTransform,
          position: nextPos,
        });
        return;
      }

      if (transformMode === 'scale') {
        const startDist = Math.max(
          Math.hypot(anchorPointer.x - screenCx, anchorPointer.y - screenCy),
          32,
        );
        const currDist = Math.hypot(clientX - screenCx, clientY - screenCy);
        const factor = Math.max(currDist / startDist, 0.02);

        if (axisLock === 'all') {
          useAppStore.getState().setTransform({
            ...startTransform,
            scale: [
              sanitizeScaleValue(startTransform.scale[0] * factor),
              sanitizeScaleValue(startTransform.scale[1] * factor),
              sanitizeScaleValue(startTransform.scale[2] * factor),
            ],
          });
          return;
        }

        const nextScale: Vec3Tuple = [...startTransform.scale];
        const axisIdx = axisLock === 'x' ? 0 : axisLock === 'y' ? 1 : 2;
        nextScale[axisIdx] = sanitizeScaleValue(startTransform.scale[axisIdx] * factor);
        useAppStore.getState().setTransform({
          ...startTransform,
          scale: nextScale,
        });
        return;
      }

      if (transformMode === 'rotate') {
        const currAngle = Math.atan2(clientY - screenCy, clientX - screenCx);
        accumulatedAngleRad += wrapDeltaAngle(currAngle - prevAngle);
        prevAngle = currAngle;

        const deltaDegrees = -(accumulatedAngleRad * 180) / Math.PI;
        const axisIdx = axisLock === 'x' ? 0 : axisLock === 'y' ? 1 : 2;
        const nextRot: Vec3Tuple = [...startTransform.rotation];
        nextRot[axisIdx] = roundTransformValue(startTransform.rotation[axisIdx] + deltaDegrees, 2);
        useAppStore.getState().setTransform({
          ...startTransform,
          rotation: nextRot,
        });
      }
    };

    applyAtPointerRef.current = applyAtPointer;

    const handlePointerMove = (event: PointerEvent) => {
      applyAtPointer(event.clientX, event.clientY);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button === 0) {
        if (event.target instanceof Element && event.target.closest('button, input, aside, header')) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        useAppStore.getState().confirmModalTransform();
      } else if (event.button === 2) {
        event.preventDefault();
        event.stopPropagation();
        useAppStore.getState().cancelModalTransform();
      }
    };

    const handleContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('contextmenu', handleContextMenu);

    return () => {
      applyAtPointerRef.current = null;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('contextmenu', handleContextMenu);
      if (defaultControls) {
        defaultControls.enabled = true;
      }
      anchorPointer = { x: 0, y: 0 };
    };
  }, [isModalTransform, transformMode, camera, gl, defaultControls, pivotX, pivotY, pivotZ]);

  useEffect(() => {
    if (!isModalTransform || transformMode === 'off') {
      return;
    }
    const store = useAppStore.getState();
    if (store.modalTransformStart) {
      store.setTransform(cloneTransform(store.modalTransformStart));
    }
    if (lastPointerRef.current && applyAtPointerRef.current) {
      applyAtPointerRef.current(lastPointerRef.current.x, lastPointerRef.current.y);
    }
  }, [isModalTransform, transformMode, transformAxisLock]);

  return null;
}
