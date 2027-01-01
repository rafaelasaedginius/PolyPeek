import { useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, PerspectiveCamera } from 'three';
import { useAppStore } from '../state';
import { CameraRig } from './CameraRig';
import { FloorGrid } from './FloorGrid';
import { computeModelFrame, createDefaultFrame } from './framing';
import { ModelObject } from './ModelObject';
import { OrientationGizmo } from './OrientationGizmo';
import { SceneLighting } from './SceneLighting';

const DEFAULT_FOV = 45;

function ViewerScene() {
  const document = useAppStore((state) => state.document);
  const displayMode = useAppStore((state) => state.displayMode);
  const isGridVisible = useAppStore((state) => state.isGridVisible);
  const isAutoRotate = useAppStore((state) => state.isAutoRotate);
  const autoRotateSpeed = useAppStore((state) => state.autoRotateSpeed);
  const cameraResetVersion = useAppStore((state) => state.cameraResetVersion);

  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  const aspect = size.width / Math.max(size.height, 1);
  const fov = camera instanceof PerspectiveCamera ? camera.fov : DEFAULT_FOV;

  const frame = useMemo(
    () => (document ? computeModelFrame(document.object, fov, aspect) : createDefaultFrame()),
    [document, fov, aspect],
  );

  const frameKey = document
    ? `${document.file.name}:${document.file.sizeBytes}:${document.object.uuid}`
    : 'empty';

  return (
    <>
      {displayMode === 'material' ? <SceneLighting /> : null}

      {document ? (
        <group rotation={[Math.PI / 2, 0, 0]}>
          <ModelObject document={document} displayMode={displayMode} />
        </group>
      ) : null}

      <FloorGrid visible={isGridVisible} frame={frame} />

      <CameraRig
        frame={frame}
        frameKey={frameKey}
        cameraResetVersion={cameraResetVersion}
        hasModel={document !== null}
        isAutoRotate={isAutoRotate}
        autoRotateSpeed={autoRotateSpeed}
      />

      <OrientationGizmo />
    </>
  );
}

export function ViewerCanvas() {
  return (
    <div className="absolute inset-0 h-full w-full">
      <Canvas
        dpr={[1, 2]}
        camera={{
          fov: DEFAULT_FOV,
          near: 0.05,
          far: 200,
          up: [0, 0, 1],
          position: [2.7, -3.6, 1.8],
        }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <ViewerScene />
      </Canvas>
    </div>
  );
}
