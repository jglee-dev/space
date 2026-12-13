import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial } from 'three';

export function MagnetarPulses({ mode, time, period }: { mode: 'radio-burst' | 'dual-band'; time: RefObject<number>; period: number }) {
  const group = useRef<Group>(null);
  const start = useRef(time.current);
  const burst = mode === 'radio-burst';
  useFrame(() => {
    const elapsed = Math.max(0, time.current - start.current);
    group.current?.children.forEach((child, index) => {
      const mesh = child as Mesh<import('three').TorusGeometry, MeshBasicMaterial>;
      const phase = (((elapsed / (burst ? 8.5 : period)) - index * (burst ? 0.025 : 0.27)) % 1 + 1) % 1;
      const visibility = burst && phase > 0.40 ? 0 : Math.exp(-phase * 4.6);
      mesh.scale.setScalar(1 + phase * (burst ? 8.0 : 3.8));
      mesh.material.opacity = visibility * (burst ? 0.64 : 0.37);
    });
  });
  return (
    <group ref={group} rotation-x={burst ? 0.25 : 0.60}>
      {(burst ? ['#cbc1ff', '#aaf5fc', '#aaf5fc'] : ['#a7e3ff', '#e4a1fd']).map((color, index) => (
        <mesh key={index} rotation-y={burst ? 0.21 : -0.24 + index * 0.65}>
          <torusGeometry args={[1.08, 0.022, 7, 80]} />
          <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} />
        </mesh>
      ))}
    </group>
  );
}
