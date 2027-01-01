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
  const yOffset = frame.minY - Math.max(frame.radius * 0.0015, 0.001);

  return (
    <Grid
      position={[frame.target[0], yOffset, frame.target[2]]}
      args={[frame.gridSize, frame.gridSize]}
      cellSize={frame.gridCellSize}
      cellThickness={0.6}
      cellColor="#1e272c"
      sectionSize={frame.gridSectionSize}
      sectionThickness={1.1}
      sectionColor="#3a6578"
      fadeDistance={fadeDistance}
      fadeStrength={1.6}
      side={DoubleSide}
      infiniteGrid
    />
  );
}
