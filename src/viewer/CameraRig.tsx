import { useEffect, useRef, type ComponentRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { PerspectiveCamera } from 'three';
import type { CameraFrame } from './framing';

interface CameraRigProps {
  frame: CameraFrame;
  frameKey: string;
  cameraResetVersion: number;
  hasModel: boolean;
  isAutoRotate: boolean;
  autoRotateSpeed: number;
}

export function CameraRig({
  frame,
  frameKey,
  cameraResetVersion,
  hasModel,
  isAutoRotate,
  autoRotateSpeed,
}: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((state) => state.camera);
  const frameRef = useRef(frame);
  frameRef.current = frame;

  useEffect(() => {
    const activeFrame = frameRef.current;
    camera.up.set(0, 0, 1);
    camera.position.set(
      activeFrame.position[0],
      activeFrame.position[1],
      activeFrame.position[2],
    );

    if (camera instanceof PerspectiveCamera) {
      camera.near = activeFrame.near;
      camera.far = activeFrame.far;
      camera.updateProjectionMatrix();
    }

    const controls = controlsRef.current;
    if (controls) {
      controls.target.set(
        activeFrame.target[0],
        activeFrame.target[1],
        activeFrame.target[2],
      );
      controls.update();
    } else {
      camera.lookAt(
        activeFrame.target[0],
        activeFrame.target[1],
        activeFrame.target[2],
      );
    }
  }, [camera, frameKey, cameraResetVersion]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={Math.max(frame.radius * 0.15, 0.01)}
      maxDistance={Math.max(frame.distance * 10, 50)}
      autoRotate={isAutoRotate && hasModel}
      autoRotateSpeed={autoRotateSpeed}
    />
  );
}
