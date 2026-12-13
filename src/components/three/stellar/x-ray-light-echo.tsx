import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { AdditiveBlending, Color, DoubleSide, type ShaderMaterial } from 'three';
import { spatialNoise } from '../shared/shaders';

const vertex = /* glsl */ `
  varying vec2 local;
  void main() {
    local = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  uniform float radius;
  uniform float depth;
  uniform float layer;
  uniform vec3 tint;
  varying vec2 local;
  ${spatialNoise}
  void main() {
    vec3 point = vec3(local, layer);
    float cloud = noise(point * 2.6);
    float detail = noise(point * 12.0);
    float grain = noise(point * 36.0);
    float dust = smoothstep(0.21, 0.79, cloud * 0.74 + detail * 0.26);
    float illumination = length(local) - radius;
    float ridge = exp(-pow(illumination / (0.038 + 0.055 * depth), 2.0));
    float scatter = exp(-pow(illumination / (0.17 + 0.18 * depth), 2.0));
    float trailing = exp(-abs(illumination + 0.16) * 4.8);
    float field = 1.0 - smoothstep(4.0, 5.4, length(local));
    float alpha = dust * field * ((ridge * (0.21 + 0.43 * detail) + scatter * 0.15) * (0.33 + 0.67 * grain)
      + trailing * 0.047 + 0.016 * cloud);
    vec3 hue = mix(tint, vec3(0.44, 0.74, 1.0), ridge * detail * 0.43);
    gl_FragColor = vec4(hue, alpha * (1.0 - 0.36 * depth));
    #include <colorspace_fragment>
  }
`;

export function XRayLightEcho({ layers, progress, neutronStar }: { layers: readonly number[]; progress: RefObject<number>; neutronStar: boolean }) {
  const materials = useRef<(ShaderMaterial | null)[]>([]);
  const clouds = useMemo(
    () =>
      layers.map((depth, index) => ({
        radius: { value: 0.1 },
        depth: { value: depth },
        layer: { value: index * 4.73 + (neutronStar ? 2 : 0) },
        tint: { value: new Color((neutronStar ? ['#7795f6', '#b8c5f5', '#8bcff7', '#cd96d6'] : ['#83c5ff', '#6895e2', '#b292f4'])[index % (neutronStar ? 4 : 3)]) },
      })),
    [layers, neutronStar],
  );
  useFrame(() => {
    for (const material of materials.current) {
      if (!material) continue;
      const depth = material.uniforms.depth.value;
      material.uniforms.radius.value = 0.14 + Math.sqrt((progress.current * depth) / (1 - depth)) * 2.22;
    }
  });
  return clouds.map((cloud, index) => (
    <mesh key={cloud.layer.value} position={[0, 0, (cloud.depth.value - 0.45) * 7]} raycast={() => {}}>
      <planeGeometry args={[11, 11]} />
      <shaderMaterial
        ref={(material) => {
          materials.current[index] = material;
        }}
        uniforms={cloud}
        vertexShader={vertex}
        fragmentShader={fragment}
        side={DoubleSide}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </mesh>
  ));
}
