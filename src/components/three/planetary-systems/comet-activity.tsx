import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { MathUtils, Vector3, type Group, type PointsMaterial } from 'three';
import type { Body } from '@/constants/space';
import { UNITS_PER_AU } from '../../utils/orbit';
import { seededRandom } from '../../utils/random';

const axis = new Vector3(1, 0, 0);

export function CometActivity({ body, activity, lightOffset }: { body: Body; activity: NonNullable<Body['cometActivity']>; lightOffset: Vector3 }) {
  const group = useRef<Group>(null);
  const coma = useRef<PointsMaterial>(null);
  const tail = useRef<PointsMaterial>(null);
  const direction = useMemo(() => new Vector3(), []);
  const particles = useMemo(() => {
    const random = seededRandom(67);
    const cloud = new Float32Array(750 * 3);
    const stream = new Float32Array(1450 * 3);
    for (let i = 0; i < cloud.length; i += 3) {
      const height = random() * 2 - 1;
      const angle = random() * 2 * Math.PI;
      const radius = 2.8 * random() ** 1.6;
      const horizontal = radius * Math.sqrt(1 - height * height);
      cloud.set([Math.cos(angle) * horizontal, radius * height, Math.sin(angle) * horizontal], i);
    }
    for (let i = 0; i < stream.length; i += 3) {
      const distance = 24 * random() ** 1.9;
      const angle = random() * 2 * Math.PI;
      const radius = (0.85 + distance * 0.13) * Math.sqrt(random());
      stream.set([distance, radius * Math.cos(angle) + distance * distance * 0.006, radius * Math.sin(angle)], i);
    }
    return { cloud, stream };
  }, []);
  useFrame(() => {
    if (!group.current || !coma.current || !tail.current) return;
    const distanceAu = lightOffset.length() / UNITS_PER_AU;
    const strength = distanceAu > 0 ? 1 - MathUtils.smoothstep(distanceAu, activity.fadeStartAu, activity.fadeEndAu) : 0;
    group.current.visible = strength > 0.004;
    if (!group.current.visible) return;
    group.current.quaternion.setFromUnitVectors(axis, direction.copy(lightOffset).normalize().negate());
    group.current.scale.set(body.displayRadius * (0.5 + 0.5 * strength), body.displayRadius, body.displayRadius);
    coma.current.opacity = strength * 0.23;
    tail.current.opacity = strength * 0.21;
  });
  return (
    <group ref={group} visible={false}>
      <points raycast={() => {}}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles.cloud, 3]} />
        </bufferGeometry>
        <pointsMaterial ref={coma} transparent depthWrite={false} size={body.displayRadius * 0.045} color="#b8d8df" />
      </points>
      <points raycast={() => {}}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles.stream, 3]} />
        </bufferGeometry>
        <pointsMaterial ref={tail} transparent depthWrite={false} size={body.displayRadius * 0.026} color="#d7c0a2" />
      </points>
    </group>
  );
}
