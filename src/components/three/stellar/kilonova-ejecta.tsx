import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { AdditiveBlending, type ShaderMaterial } from 'three';
import { seededRandom } from '../../utils/random';

const vertex = /* glsl */ `
  uniform float age;
  attribute float grain;
  attribute float hot;
  varying vec2 intensity;
  void main() {
    vec3 p = position * (0.10 + 3.1 * pow(age, 0.72));
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp((19.0 + 28.0 * grain) / max(1.0, -view.z), 1.0, 5.0);
    intensity = vec2(hot, grain);
  }
`;
const fragment = /* glsl */ `
  uniform float age;
  varying vec2 intensity;
  void main() {
    float r = 2.0 * length(gl_PointCoord - 0.5);
    vec3 tint = mix(vec3(0.98, 0.20, 0.09), vec3(0.48, 0.68, 1.0), intensity.x * (1.0 - 0.55 * age));
    float envelope = (1.0 - smoothstep(0.79, 1.0, age)) * (0.33 + 0.61 * exp(-2.8 * age));
    gl_FragColor = vec4(tint, (1.0 - smoothstep(0.17, 1.0, r)) * intensity.y * envelope);
    #include <colorspace_fragment>
  }
`;

export function KilonovaEjecta({ progress, collision }: { progress: RefObject<number>; collision: number }) {
  const uniforms = useMemo(() => ({ age: { value: 0 } }), []);
  const material = useRef<ShaderMaterial>(null);
  const particles = useMemo(() => {
    const random = seededRandom(170817);
    const count = 2000;
    const positions = new Float32Array(count * 3),
      grains = new Float32Array(count),
      hot = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const polar = random() < 0.35;
      const angle = random() * Math.PI * 2;
      const speed = 0.28 + 0.9 * random() ** 0.7;
      const latitude = polar ? (random() < 0.5 ? -1 : 1) * (0.58 + 0.39 * random()) : (random() - 0.5) * 0.48;
      const radius = Math.sqrt(1 - latitude * latitude) * speed;
      positions.set([radius * Math.cos(angle), latitude * speed, radius * Math.sin(angle)], i * 3);
      grains[i] = 0.17 + random() ** 2 * 0.83;
      hot[i] = polar ? 0.62 + 0.37 * random() : random() * 0.3;
    }
    return { positions, grains, hot };
  }, []);
  useFrame(() => {
    if (material.current) material.current.uniforms.age.value = Math.max(0, (progress.current - collision) / (1 - collision));
  });
  return (
    <points frustumCulled={false} raycast={() => {}}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[particles.positions, 3]} />
        <bufferAttribute attach="attributes-grain" args={[particles.grains, 1]} />
        <bufferAttribute attach="attributes-hot" args={[particles.hot, 1]} />
      </bufferGeometry>
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment} transparent depthWrite={false} blending={AdditiveBlending} />
    </points>
  );
}
