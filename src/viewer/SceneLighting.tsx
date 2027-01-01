import { Environment, Lightformer } from '@react-three/drei';

export function SceneLighting() {
  return (
    <>
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#eef7fb"
          position={[0, 8, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[14, 14, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#72b5cf"
          position={[-8, 3, -6]}
          rotation={[0, Math.PI / 4, 0]}
          scale={[10, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#d8e3e8"
          position={[8, 2, 6]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[8, 6, 1]}
        />
        <Lightformer
          form="ring"
          intensity={0.4}
          color="#3f7f99"
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={12}
        />
      </Environment>

      <hemisphereLight args={['#dcebf2', '#14191c', 0.45]} />
      <directionalLight position={[6, 10, 8]} intensity={1.3} color="#ffffff" />
      <directionalLight position={[-7, 5, -6]} intensity={0.6} color="#8ac7de" />
      <directionalLight position={[0, -5, 4]} intensity={0.25} color="#9fb3bd" />
    </>
  );
}
