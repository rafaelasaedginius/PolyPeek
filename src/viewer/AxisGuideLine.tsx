import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, LineBasicMaterial } from 'three';
import type { TransformAxisLock, Vec3Tuple } from '../core';

interface AxisGuideLineProps {
  axisLock: TransformAxisLock;
  center: Vec3Tuple;
  extent: number;
}

const AXIS_COLORS: Record<Exclude<TransformAxisLock, 'all'>, string> = {
  x: '#f05454',
  y: '#4ade80',
  z: '#579eba',
};

export function AxisGuideLine({ axisLock, center, extent }: AxisGuideLineProps) {
  const safeExtent = Math.max(extent, 40);

  const lineObj = useMemo(() => {
    if (axisLock === 'all') {
      return null;
    }

    const endpoints =
      axisLock === 'x'
        ? new Float32Array([-safeExtent, 0, 0, safeExtent, 0, 0])
        : axisLock === 'y'
          ? new Float32Array([0, -safeExtent, 0, 0, safeExtent, 0])
          : new Float32Array([0, 0, -safeExtent, 0, 0, safeExtent]);

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(endpoints, 3));

    const material = new LineBasicMaterial({
      color: AXIS_COLORS[axisLock],
      transparent: true,
      opacity: 0.92,
      depthTest: false,
      depthWrite: false,
    });

    return { geometry, material };
  }, [axisLock, safeExtent]);

  useEffect(() => {
    return () => {
      lineObj?.geometry.dispose();
      lineObj?.material.dispose();
    };
  }, [lineObj]);

  if (!lineObj) {
    return null;
  }

  return (
    <lineSegments
      position={center}
      geometry={lineObj.geometry}
      material={lineObj.material}
      renderOrder={5}
      frustumCulled={false}
    />
  );
}
