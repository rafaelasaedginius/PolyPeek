import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { TransformControls } from '@react-three/drei';
import type { Group, Object3D } from 'three';
import {
  cloneTransform,
  degToRad,
  radToDeg,
  roundTransformValue,
  sanitizeScaleValue,
  type DisplayMode,
  type ModelDocument,
  type ModelTransform,
  type TransformAxisLock,
  type TransformMode,
  type Vec3Tuple,
} from '../core';
import { AxisGuideLine } from './AxisGuideLine';
import { ModalTransformController } from './ModalTransformController';
import { ModelObject } from './ModelObject';
import { UniformScaleCube } from './UniformScaleCube';

const ALLOWED_SCALE_AXES = new Set(['X', 'Y', 'Z']);

interface GizmoGroupContainer extends Object3D {
  gizmo?: Record<string, Object3D>;
  picker?: Record<string, Object3D>;
}

function pruneExtraScaleHandles(controls: ComponentRef<typeof TransformControls>): void {
  const rootObj = controls as unknown as Object3D;
  for (const child of rootObj.children) {
    const candidate = child as GizmoGroupContainer;
    const scaleGroups = [candidate.gizmo?.['scale'], candidate.picker?.['scale']];
    for (const group of scaleGroups) {
      if (!group) {
        continue;
      }
      const toRemove = group.children.filter((handle) => !ALLOWED_SCALE_AXES.has(handle.name));
      for (const handle of toRemove) {
        group.remove(handle);
      }
    }
  }
}

interface TransformableModelProps {
  document: ModelDocument;
  displayMode: DisplayMode;
  pivot: Vec3Tuple;
  frameDistance: number;
  transform: ModelTransform;
  transformMode: TransformMode;
  transformAxisLock: TransformAxisLock;
  isModalTransform: boolean;
  onTransformChange: (transform: ModelTransform) => void;
  onTransformCommit: (previousTransform: ModelTransform) => void;
}

export function TransformableModel({
  document,
  displayMode,
  pivot,
  frameDistance,
  transform,
  transformMode,
  transformAxisLock,
  isModalTransform,
  onTransformChange,
  onTransformCommit,
}: TransformableModelProps) {
  const [pivotGroup, setPivotGroup] = useState<Group | null>(null);
  const [controlsInstance, setControlsInstance] = useState<ComponentRef<
    typeof TransformControls
  > | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartTransformRef = useRef<ModelTransform | null>(null);
  const latestTransformRef = useRef(transform);
  latestTransformRef.current = transform;

  const pivotX = pivot[0];
  const pivotY = pivot[1];
  const pivotZ = pivot[2];

  useEffect(() => {
    if (controlsInstance) {
      pruneExtraScaleHandles(controlsInstance);
    }
  }, [controlsInstance, transformMode]);

  useEffect(() => {
    if (!pivotGroup || isDraggingRef.current) {
      return;
    }

    pivotGroup.position.set(
      pivotX + transform.position[0],
      pivotY + transform.position[1],
      pivotZ + transform.position[2],
    );
    pivotGroup.rotation.set(
      degToRad(transform.rotation[0]),
      degToRad(transform.rotation[1]),
      degToRad(transform.rotation[2]),
      'XYZ',
    );
    pivotGroup.scale.set(
      transform.scale[0],
      transform.scale[1],
      transform.scale[2],
    );
  }, [pivotGroup, pivotX, pivotY, pivotZ, transform]);

  const handleObjectChange = useCallback(() => {
    if (!pivotGroup) {
      return;
    }

    onTransformChange({
      position: [
        roundTransformValue(pivotGroup.position.x - pivotX, 3),
        roundTransformValue(pivotGroup.position.y - pivotY, 3),
        roundTransformValue(pivotGroup.position.z - pivotZ, 3),
      ],
      rotation: [
        roundTransformValue(radToDeg(pivotGroup.rotation.x), 2),
        roundTransformValue(radToDeg(pivotGroup.rotation.y), 2),
        roundTransformValue(radToDeg(pivotGroup.rotation.z), 2),
      ],
      scale: [
        sanitizeScaleValue(pivotGroup.scale.x),
        sanitizeScaleValue(pivotGroup.scale.y),
        sanitizeScaleValue(pivotGroup.scale.z),
      ],
    });
  }, [pivotGroup, pivotX, pivotY, pivotZ, onTransformChange]);

  const currentWorldCenter: Vec3Tuple = [
    pivotX + transform.position[0],
    pivotY + transform.position[1],
    pivotZ + transform.position[2],
  ];

  const showX = transformAxisLock === 'all' || transformAxisLock === 'x';
  const showY = transformAxisLock === 'all' || transformAxisLock === 'y';
  const showZ = transformAxisLock === 'all' || transformAxisLock === 'z';

  return (
    <>
      <group ref={setPivotGroup}>
        <group position={[-pivotX, -pivotY, -pivotZ]}>
          <group rotation={[Math.PI / 2, 0, 0]}>
            <ModelObject document={document} displayMode={displayMode} />
          </group>
        </group>
      </group>

      <ModalTransformController pivot={pivot} />

      {transformMode !== 'off' && transformAxisLock !== 'all' ? (
        <AxisGuideLine
          axisLock={transformAxisLock}
          center={currentWorldCenter}
          extent={frameDistance * 6}
        />
      ) : null}

      {transformMode !== 'off' && !isModalTransform && pivotGroup ? (
        <TransformControls
          ref={setControlsInstance}
          object={pivotGroup}
          mode={transformMode}
          space={transformMode === 'scale' ? 'local' : 'world'}
          size={0.85}
          showX={showX}
          showY={showY}
          showZ={showZ}
          onMouseDown={() => {
            isDraggingRef.current = true;
            dragStartTransformRef.current = cloneTransform(latestTransformRef.current);
          }}
          onMouseUp={() => {
            isDraggingRef.current = false;
            handleObjectChange();
            if (dragStartTransformRef.current) {
              onTransformCommit(dragStartTransformRef.current);
              dragStartTransformRef.current = null;
            }
          }}
          onObjectChange={handleObjectChange}
        />
      ) : null}

      {transformMode === 'scale' && transformAxisLock === 'all' && !isModalTransform ? (
        <UniformScaleCube
          center={currentWorldCenter}
          transform={transform}
          onTransformPreview={onTransformChange}
          onTransformCommit={onTransformCommit}
        />
      ) : null}
    </>
  );
}
