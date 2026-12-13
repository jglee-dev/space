import { Line, OrbitControls, Stars } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ComponentRef, type RefObject } from 'react';
import { AdditiveBlending, Color, DoubleSide, MathUtils, Vector3, type BufferAttribute, type Group, type Mesh, type MeshBasicMaterial, type ShaderMaterial } from 'three';
import type { FeaturedObject } from '@/constants/space';
import { AccretionGeometry } from '../black-holes/accretion-model';
import { StellarGlow } from './stellar-glow';
import { XRayLightEcho } from './x-ray-light-echo';
import { beamFragment, beamVertex, diskFragment, diskVertex } from './compact-binary-materials';
import { surfaceVertex, supergiantFragment } from '../shared/shaders';
import { KilonovaEjecta } from './kilonova-ejecta';

type Profile = NonNullable<FeaturedObject['compactModel']>;
const tau = Math.PI * 2;

function CompactSphere({ radius, color, dark = false, photosphere = false }: { radius: number; color: string; dark?: boolean; photosphere?: boolean }) {
  const uniforms = useMemo(
    () => ({
      surfaceDark: { value: new Color(color).multiplyScalar(0.34) },
      surfaceBright: { value: new Color(color) },
      cellScale: { value: 12 },
      brightness: { value: 0.95 },
    }),
    [color],
  );
  return (
    <>
      <mesh>
        <sphereGeometry args={[radius, 32, 24]} />
        {photosphere ? <shaderMaterial uniforms={uniforms} vertexShader={surfaceVertex} fragmentShader={supergiantFragment} /> : <meshBasicMaterial color={dark ? '#02030a' : color} />}
      </mesh>
      {!dark && <StellarGlow radius={radius} color={color} strength={0.66} />}
    </>
  );
}

function orbitPoint(eccentricity: number, angle: number, axis: number) {
  return new Vector3(axis * (Math.cos(angle) - eccentricity), 0, axis * Math.sqrt(1 - eccentricity ** 2) * Math.sin(angle));
}

function Binary({ profile, time, color }: { profile: Extract<Profile, { kind: 'dormant-orbit' | 'transition' | 'pulsar-binary' }>; time: RefObject<number>; color: string }) {
  const compact = useRef<Group>(null);
  const companion = useRef<Group>(null);
  const outflow = useRef<Group>(null);
  const stream = useRef<BufferAttribute>(null);
  const streamPositions = useMemo(() => new Float32Array(72 * 3), []);
  const flowUniforms = useMemo(() => ({ phase: { value: 0 }, tint: { value: new Color(color) } }), [color]);
  const flowMaterials = useRef<(ShaderMaterial | null)[]>([]);
  const dormant = profile.kind === 'dormant-orbit';
  const transition = profile.kind === 'transition';
  const eccentricity = dormant ? profile.eccentricity : 0;
  const massRatio = dormant ? profile.massRatio : transition ? 0.16 : 0.2 / 1.42;
  const path = useMemo(() => Array.from({ length: 97 }, (_, i) => orbitPoint(eccentricity, (i * tau) / 96, 3.1)), [eccentricity]);
  useFrame(() => {
    const mean = (time.current * 0.48 + 1.0) % tau;
    // Solve Kepler's equation so the eccentric orbit speeds up at periapsis.
    let anomaly = mean;
    for (let i = 0; i < 6; i++) anomaly -= (anomaly - eccentricity * Math.sin(anomaly) - mean) / (1 - eccentricity * Math.cos(anomaly));
    const point = orbitPoint(eccentricity, anomaly, 3.1);
    if (companion.current) {
      companion.current.position.copy(point);
      if (transition) companion.current.rotation.y = -Math.atan2(point.z, point.x);
    }
    compact.current?.position.copy(point).multiplyScalar(-massRatio);
    if (outflow.current) {
      const mode = (time.current % 7) / 7;
      outflow.current.scale.setScalar(0.55 + 0.95 * MathUtils.smoothstep(mode, 0.45, 0.86));
      outflow.current.rotation.y = transition ? 0 : time.current * 2.8;
      for (const material of flowMaterials.current) {
        if (material) material.uniforms.phase.value = time.current * 3.8;
      }
    }
    if (stream.current) {
      for (let index = 0; index < stream.current.count; index++) {
        const fraction = (index / stream.current.count + time.current * 0.45) % 1;
        const curve = Math.sin(fraction * Math.PI) * 0.28 + fraction ** 3 * 0.15;
        const ripple = Math.sin(index * 2.4) * (0.018 + fraction * 0.028);
        const distance = (1 - fraction) * 0.88 - massRatio + fraction * 0.13;
        stream.current.setXYZ(index, point.x * distance - point.z * curve, ripple, point.z * distance + point.x * curve);
      }
      stream.current.needsUpdate = true;
    }
  });
  return (
    <group rotation={[0.12, -0.23, -0.12]}>
      <Line points={path} color="#aebde2" transparent opacity={0.18} depthWrite={false} />
      <group ref={companion}>
        <group scale={transition ? [1.22, 0.94, 0.94] : 1}>
          <CompactSphere radius={dormant ? 0.27 : transition ? 0.59 : 0.34} color={dormant || transition ? '#ffd7a3' : '#dceeff'} photosphere />
        </group>
      </group>
      <group ref={compact}>
        <CompactSphere radius={dormant ? 0.2 : 0.19} color={color} dark={dormant} photosphere={!dormant} />
        {!dormant && (
          <group ref={outflow}>
            {transition && (
              <mesh rotation-x={Math.PI / 2}>
                <planeGeometry args={[1.8, 1.8]} />
                <shaderMaterial
                  ref={(material) => {
                    flowMaterials.current[0] = material;
                  }}
                  uniforms={flowUniforms}
                  vertexShader={diskVertex}
                  fragmentShader={diskFragment}
                  transparent
                  side={DoubleSide}
                  depthWrite={false}
                  blending={AdditiveBlending}
                />
              </mesh>
            )}
            {!transition && (
              <mesh position={[0.079, 0.127, 0.045]}>
                <sphereGeometry args={[0.052, 16, 12]} />
                <meshBasicMaterial color="#ffe1ac" />
              </mesh>
            )}
            {[-1, 1].map((side, index) => (
              <mesh key={side} position={[0, side * 0.79, 0]} rotation-z={side < 0 ? Math.PI : 0.16}>
                <cylinderGeometry args={[transition ? 0.16 : 0.26, 0.035, 1.28, 32, 1, true]} />
                <shaderMaterial
                  ref={(material) => {
                    flowMaterials.current[index + 1] = material;
                  }}
                  uniforms={flowUniforms}
                  vertexShader={beamVertex}
                  fragmentShader={beamFragment}
                  transparent
                  side={DoubleSide}
                  depthWrite={false}
                  blending={AdditiveBlending}
                />
              </mesh>
            ))}
          </group>
        )}
      </group>
      {transition && (
        <points frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute ref={stream} attach="attributes-position" args={[streamPositions, 3]} />
          </bufferGeometry>
          <pointsMaterial color="#ffc68f" size={2.0} sizeAttenuation={false} transparent opacity={0.56} blending={AdditiveBlending} depthWrite={false} />
        </points>
      )}
    </group>
  );
}

function DustEcho({ profile, progress, color }: { profile: Extract<Profile, { kind: 'dust-echo' }>; progress: RefObject<number>; color: string }) {
  const neutronStar = profile.centralBody === 'neutron-star';
  return (
    <>
      <CompactSphere radius={0.11} color="#e6f1ff" />
      <StellarGlow radius={0.22} color={color} strength={0.42} />
      <XRayLightEcho layers={profile.layers} progress={progress} neutronStar={neutronStar} />
    </>
  );
}

function JetOutburst({ profile, color, progress, time }: { profile: Extract<Profile, { kind: 'jet-outburst' }>; color: string; progress: RefObject<number>; time: RefObject<number> }) {
  const jets = useRef<Group>(null);
  useFrame(() => {
    jets.current?.children.forEach((jet, i) => {
      const approaching = i === 0;
      const distance = (approaching ? profile.approaching : -profile.receding) * (0.33 + progress.current * 2.45);
      jet.position.set(0, distance, distance * 0.53);
      jet.scale.setScalar(0.9 - progress.current * 0.3);
    });
  });
  return (
    <group rotation-z={-0.28}>
      <group scale={0.48}>
        <AccretionGeometry color={color} disk={{ rate: 1, width: 0.09, contrast: 0.83 }} time={time} />
      </group>
      <group ref={jets}>
        {[color, '#8f78de'].map((tint, i) => (
          <group key={i} rotation-x={0.49}>
            <mesh scale={[0.74, 2.5, 0.74]}>
              <sphereGeometry args={[0.16, 20, 14]} />
              <meshBasicMaterial color={tint} transparent opacity={0.62} blending={AdditiveBlending} depthWrite={false} />
            </mesh>
            <StellarGlow radius={0.23} color={tint} />
          </group>
        ))}
      </group>
    </group>
  );
}

function Merger({ progress }: { progress: RefObject<number> }) {
  const pair = useRef<Group>(null);
  const ejecta = useRef<Group>(null);
  const waves = useRef<Group>(null);
  const flash = useRef<Group>(null);
  const flashBrightness = useRef(0);
  const collision = 0.63;
  useFrame(() => {
    const t = progress.current;
    const inspiral = Math.min(1, t / collision);
    if (pair.current) {
      pair.current.visible = t < collision;
      pair.current.rotation.y = 3.5 * inspiral + 17 * inspiral ** 3;
      const separation = 0.26 + 2.18 * (1 - inspiral) ** 0.72;
      pair.current.children[0].position.x = -separation;
      pair.current.children[1].position.x = separation;
    }
    if (ejecta.current) {
      ejecta.current.visible = t >= collision;
    }
    if (flash.current) {
      const age = Math.max(0, t - collision);
      flash.current.visible = t >= collision && age < 0.3;
      flash.current.scale.setScalar(1 + age * 9);
      flashBrightness.current = Math.exp(-age * 12);
    }
    waves.current?.children.forEach((child, index) => {
      const ring = child as Mesh<import('three').TorusGeometry, MeshBasicMaterial>;
      const chirp = 2 * inspiral + 3.5 * inspiral ** 4;
      const distance = (chirp + index * 0.22) % 1;
      ring.scale.setScalar(0.62 + 4.65 * distance);
      ring.material.opacity = (1 - distance) * MathUtils.smoothstep(inspiral, 0.04, 0.62) * (1 - MathUtils.smoothstep(t, collision, 0.81)) * 0.3;
    });
  });
  return (
    <>
      <group ref={waves} rotation={[1.03, 0.0, 0.2]}>
        {[0, 1, 2, 3].map((index) => (
          <mesh key={index}>
            <torusGeometry args={[1, 0.009, 6, 80]} />
            <meshBasicMaterial color="#99adff" transparent opacity={0} depthWrite={false} blending={AdditiveBlending} />
          </mesh>
        ))}
      </group>
      <group ref={pair} rotation-z={0.26}>
        <group>
          <CompactSphere radius={0.24} color="#c2e3ff" />
        </group>
        <group>
          <CompactSphere radius={0.23} color="#f3ceff" />
        </group>
      </group>
      <group ref={ejecta}>
        <KilonovaEjecta progress={progress} collision={collision} />
        <group ref={flash}>
          <StellarGlow radius={0.42} color="#fcf2e2" strength={1.65} brightness={flashBrightness} />
          <StellarGlow radius={0.84} color="#8daaff" strength={0.83} brightness={flashBrightness} />
        </group>
      </group>
    </>
  );
}

export function CompactEventModel({
  object,
  profile,
  time,
  seek,
  onLeave,
}: {
  object: FeaturedObject;
  profile: Profile;
  time: RefObject<number>;
  seek?: number;
  onLeave: (direction: [number, number, number]) => void;
}) {
  const startTime = useRef(time.current);
  const clock = useRef(0);
  const progress = useRef(0);
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null);
  const distanceAtStart = useRef(0);
  useFrame(() => {
    clock.current = seek === undefined ? Math.max(0, time.current - startTime.current) : seek * 13;
    progress.current = seek ?? ((clock.current + 3) % 13) / 13;
  });
  return (
    <>
      <Stars radius={45} depth={20} count={1500} factor={3} saturation={0} fade speed={0} />
      {profile.kind === 'dust-echo' ? (
        <DustEcho profile={profile} progress={progress} color={object.color} />
      ) : profile.kind === 'jet-outburst' ? (
        <JetOutburst profile={profile} color={object.color} progress={progress} time={clock} />
      ) : profile.kind === 'merger' ? (
        <Merger progress={progress} />
      ) : (
        <Binary profile={profile} color={object.color} time={clock} />
      )}
      <OrbitControls
        ref={orbit}
        enablePan={false}
        minDistance={2.3}
        maxDistance={28}
        onStart={() => {
          distanceAtStart.current = orbit.current?.getDistance() ?? 0;
        }}
        onEnd={() => {
          const controls = orbit.current;
          if (controls && controls.getDistance() >= 22 && controls.getDistance() > distanceAtStart.current) {
            onLeave(controls.object.position.clone().sub(controls.target).normalize().toArray());
          }
        }}
      />
    </>
  );
}
