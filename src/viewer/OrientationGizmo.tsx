import { GizmoHelper, GizmoViewport } from '@react-three/drei';

export function OrientationGizmo() {
  return (
    <GizmoHelper alignment="top-right" margin={[68, 68]}>
      <GizmoViewport
        axisColors={['#e05d5d', '#5cb88a', '#579eba']}
        labelColor="#090a0b"
        font="600 18px Varela Round, sans-serif"
      />
    </GizmoHelper>
  );
}
