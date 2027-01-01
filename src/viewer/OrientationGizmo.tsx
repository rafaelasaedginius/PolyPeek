import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Hud, OrthographicCamera } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { CanvasTexture, Group, Matrix4, Quaternion, Vector3 } from 'three';

interface OrbitControlsLike {
  target: Vector3;
  update: () => void;
}

const TURN_RATE = 2 * Math.PI;
const WORLD_UP = new Vector3(0, 0, 1);
const TOP_VIEW_UP = new Vector3(0, 1, 0);
const BOTTOM_VIEW_UP = new Vector3(0, -1, 0);

const AXIS_DEFINITIONS = [
  { key: '+x', position: [1, 0, 0] as [number, number, number], color: '#e05d5d', label: 'X', primary: true },
  { key: '-x', position: [-1, 0, 0] as [number, number, number], color: '#e05d5d', label: '-X', primary: false },
  { key: '+y', position: [0, 1, 0] as [number, number, number], color: '#5cb88a', label: 'Y', primary: true },
  { key: '-y', position: [0, -1, 0] as [number, number, number], color: '#5cb88a', label: '-Y', primary: false },
  { key: '+z', position: [0, 0, 1] as [number, number, number], color: '#579eba', label: 'Z', primary: true },
  { key: '-z', position: [0, 0, -1] as [number, number, number], color: '#579eba', label: '-Z', primary: false },
] as const;

interface AxisRodProps {
  color: string;
  rotation: [number, number, number];
}

function AxisRod({ color, rotation }: AxisRodProps) {
  return (
    <group rotation={rotation}>
      <mesh position={[0.42, 0, 0]}>
        <boxGeometry args={[0.84, 0.055, 0.055]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
}

interface AxisHeadProps {
  position: [number, number, number];
  color: string;
  label: string;
  primary: boolean;
  onSelect: (direction: [number, number, number]) => void;
}

function AxisHead({ position, color, label, primary, onSelect }: AxisHeadProps) {
  const gl = useThree((state) => state.gl);
  const [hovered, setHovered] = useState(false);

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.arc(32, 32, primary ? 20 : 17, 0, Math.PI * 2);
      ctx.closePath();
      if (primary) {
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(22, 27, 31, 0.85)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = color;
        ctx.stroke();
      }

      ctx.font = primary
        ? '700 22px Varela Round, sans-serif'
        : '600 17px Varela Round, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = primary ? '#090a0b' : color;
      ctx.fillText(label, 32, 33);
    }
    return new CanvasTexture(canvas);
  }, [color, label, primary]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  const scale = (primary ? 0.92 : 0.78) * (hovered ? 1.18 : 1);

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onSelect(position);
  };

  return (
    <sprite
      position={position}
      scale={scale}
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
      <spriteMaterial
        map={texture}
        map-anisotropy={gl.capabilities.getMaxAnisotropy() || 1}
        alphaTest={0.2}
        toneMapped={false}
      />
    </sprite>
  );
}

export function OrientationGizmo() {
  const size = useThree((state) => state.size);
  const mainCamera = useThree((state) => state.camera);
  const defaultControls = useThree((state) => state.controls) as OrbitControlsLike | null;
  const invalidate = useThree((state) => state.invalidate);

  const gizmoRef = useRef<Group>(null);
  const animatingRef = useRef(false);
  const radiusRef = useRef(5);
  const focusPointRef = useRef(new Vector3());
  const finalDirectionRef = useRef(new Vector3(0, -1, 0));
  const q1Ref = useRef(new Quaternion());
  const q2Ref = useRef(new Quaternion());
  const matrixRef = useRef(new Matrix4());

  const tweenCamera = useCallback(
    (directionTuple: [number, number, number]) => {
      const target = defaultControls?.target ?? new Vector3(0, 0, 0);
      focusPointRef.current.copy(target);
      radiusRef.current = Math.max(mainCamera.position.distanceTo(focusPointRef.current), 0.1);

      const dir = new Vector3(directionTuple[0], directionTuple[1], directionTuple[2]).normalize();
      const targetUp =
        dir.z > 0.99 ? TOP_VIEW_UP : dir.z < -0.99 ? BOTTOM_VIEW_UP : WORLD_UP;

      const settledDir =
        Math.abs(dir.z) > 0.99
          ? new Vector3(0, -0.0001, Math.sign(dir.z)).normalize()
          : dir.clone();
      finalDirectionRef.current.copy(settledDir);

      const eye = focusPointRef.current
        .clone()
        .addScaledVector(dir, radiusRef.current);
      const lookMatrix = new Matrix4().lookAt(eye, focusPointRef.current, targetUp);

      q1Ref.current.copy(mainCamera.quaternion);
      q2Ref.current.setFromRotationMatrix(lookMatrix);
      animatingRef.current = true;
      invalidate();
    },
    [defaultControls, mainCamera, invalidate],
  );

  useFrame((_, delta) => {
    if (animatingRef.current) {
      const q1 = q1Ref.current;
      const q2 = q2Ref.current;

      if (q1.angleTo(q2) < 0.01) {
        animatingRef.current = false;
        mainCamera.up.copy(WORLD_UP);
        mainCamera.position
          .copy(focusPointRef.current)
          .addScaledVector(finalDirectionRef.current, radiusRef.current);
        mainCamera.lookAt(focusPointRef.current);
        defaultControls?.update();
      } else {
        q1.rotateTowards(q2, delta * TURN_RATE);
        mainCamera.position
          .set(0, 0, 1)
          .applyQuaternion(q1)
          .multiplyScalar(radiusRef.current)
          .add(focusPointRef.current);
        mainCamera.up.set(0, 1, 0).applyQuaternion(q1).normalize();
        mainCamera.quaternion.copy(q1);
        defaultControls?.update();
        invalidate();
      }
    }

    if (gizmoRef.current) {
      matrixRef.current.copy(mainCamera.matrix).invert();
      gizmoRef.current.quaternion.setFromRotationMatrix(matrixRef.current);
    }
  });

  const marginX = 68;
  const marginY = 68;
  const gizmoX = size.width / 2 - marginX;
  const gizmoY = size.height / 2 - marginY;

  return (
    <Hud renderPriority={1}>
      <OrthographicCamera makeDefault position={[0, 0, 200]} />
      <group ref={gizmoRef} position={[gizmoX, gizmoY, 0]} scale={40}>
        <AxisRod color="#e05d5d" rotation={[0, 0, 0]} />
        <AxisRod color="#5cb88a" rotation={[0, 0, Math.PI / 2]} />
        <AxisRod color="#579eba" rotation={[0, -Math.PI / 2, 0]} />

        {AXIS_DEFINITIONS.map((axis) => (
          <AxisHead
            key={axis.key}
            position={axis.position}
            color={axis.color}
            label={axis.label}
            primary={axis.primary}
            onSelect={tweenCamera}
          />
        ))}
      </group>
    </Hud>
  );
}
