import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Group, Vector3 } from 'three';
import {
  cloneTransform,
  sanitizeScaleValue,
  type ModelTransform,
  type Vec3Tuple,
} from '../core';

interface OrbitControlsLike {
  enabled: boolean;
}

interface UniformScaleCubeProps {
  center: Vec3Tuple;
  transform: ModelTransform;
  onTransformPreview: (transform: ModelTransform) => void;
  onTransformCommit: (previousTransform: ModelTransform) => void;
}

export function UniformScaleCube({
  center,
  transform,
  onTransformPreview,
  onTransformCommit,
}: UniformScaleCubeProps) {
  const camera = useThree((state) => state.camera);
  const defaultControls = useThree((state) => state.controls) as OrbitControlsLike | null;

  const cubeGroupRef = useRef<Group>(null);
  const centerVecRef = useRef(new Vector3());
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
    };
  }, []);

  useFrame(() => {
    const group = cubeGroupRef.current;
    if (!group) {
      return;
    }
    centerVecRef.current.set(center[0], center[1], center[2]);
    const distance = Math.max(camera.position.distanceTo(centerVecRef.current), 0.1);
    group.position.copy(centerVecRef.current);
    const scale = distance * 0.032;
    group.scale.set(scale, scale, scale);
  });

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) {
      return;
    }
    event.stopPropagation();

    const startX = event.clientX;
    const startY = event.clientY;
    const startTransform = cloneTransform(transform);

    if (defaultControls) {
      defaultControls.enabled = false;
    }
    setDragging(true);

    const handleMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const factor = Math.exp((dx - dy) * 0.008);
      onTransformPreview({
        ...startTransform,
        scale: [
          sanitizeScaleValue(startTransform.scale[0] * factor),
          sanitizeScaleValue(startTransform.scale[1] * factor),
          sanitizeScaleValue(startTransform.scale[2] * factor),
        ],
      });
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (defaultControls) {
        defaultControls.enabled = true;
      }
      setDragging(false);
      dragCleanupRef.current = null;
    };

    const handleUp = () => {
      cleanup();
      onTransformCommit(startTransform);
    };

    dragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const cubeColor = dragging ? '#9ad4ea' : hovered ? '#72b5cf' : '#eef4f8';

  return (
    <group ref={cubeGroupRef} renderOrder={10}>
      <mesh renderOrder={10}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color={cubeColor}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh
        renderOrder={10}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={(event) => {
          event.stopPropagation();
          setHovered(false);
        }}
        onPointerDown={handlePointerDown}
      >
        <boxGeometry args={[2.1, 2.1, 2.1]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
