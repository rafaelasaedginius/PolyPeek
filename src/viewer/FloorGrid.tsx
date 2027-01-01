import { DoubleSide } from 'three';
import { Grid } from '@react-three/drei';
import type { CameraFrame } from './framing';

interface FloorGridProps {
  visible: boolean;
  frame: CameraFrame;
}

export function FloorGrid({ visible, frame }: FloorGridProps) {
  if (!visible) {
    return null;
  }

  const fadeDistance = Math.max(frame.distance * 4.5, 18);
  const zOffset = frame.minZ - Math.max(frame.radius * 0.0015, 0.001);

  return (
    <Grid
      position={[frame.target[0], frame.target[1], zOffset]}
      rotation={[Math.PI / 2, 0, 0]}
      args={[frame.gridSize, frame.gridSize]}
      cellSize={frame.gridCellSize}
      cellThickness={0.55}
      cellColor="#3e4850"
      sectionSize={frame.gridSectionSize}
      sectionThickness={1.0}
      sectionColor="#579eba"
      fadeDistance={fadeDistance}
      fadeStrength={1.0}
      side={DoubleSide}
      infiniteGrid
    />
  );
}
