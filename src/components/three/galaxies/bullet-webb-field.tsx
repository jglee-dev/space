import { useMemo } from 'react';
import { AdditiveBlending, type Texture } from 'three';
import { bulletWebbSources } from '@/constants/space';

// Reference pixel, plate scale and rotation from the ESA/Webb JPEG's AVM metadata.
const referenceX = (5724.895 / 11235) * 4000;
const referenceY = (1 - 2576.102 / 4714) * 1678;
const radians = (16.32 * Math.PI) / 180;
const sceneUnitsPerPixel = ((8.67415e-6 * 11235) / 4000) * 73;
/** Bullet Cluster 하늘 좌표(RA·Dec, 도) → 장면 평면. 구성원 은하와 Webb 관측원이 같은 투영을 쓴다. */
export const bulletSkyPosition = (ra: number, dec: number): [number, number] => [(104.62 - ra) * 41, (dec + 55.95) * 73];
const [westOrigin, northOrigin] = bulletSkyPosition(104.61441266, -55.94834987);

// Expand the presentation without changing the relative sky positions used for matching.
export const bulletDisplaySpread: [number, number, number] = [1.08, 1.2, 1.32];

/** Normalized top-left image coordinates registered to the NIRCam model field. */
export function bulletImagePosition([x, y]: readonly [number, number]): [number, number] {
  const right = (x * 4000 - referenceX) * sceneUnitsPerPixel;
  const up = (referenceY - y * 1678) * sceneUnitsPerPixel;
  return [westOrigin + right * Math.cos(radians) - up * Math.sin(radians), northOrigin + right * Math.sin(radians) + up * Math.cos(radians)];
}

export const webbSources = bulletWebbSources.map(([x, y, radius]) => {
  const [west, north] = bulletImagePosition([x / 4000, y / 1678]);
  return { x: west, y: north, size: radius * sceneUnitsPerPixel };
});

const vertex = /* glsl */ `
  attribute vec4 source;
  attribute float tile;
  varying vec2 atlasUv;
  varying vec2 sourceUv;
  void main() {
    vec4 center = modelViewMatrix * vec4(source.xyz, 1.0);
    vec2 offset = position.xy * source.w;
    sourceUv = position.xy;
    float angle = 0.28484;
    center.xy += mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * offset;
    vec2 cell = vec2(mod(tile, 32.0), 15.0 - floor(tile / 32.0));
    atlasUv = (cell + 0.015625 + 0.96875 * uv) / vec2(32.0, 16.0);
    gl_Position = projectionMatrix * center;
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D atlas;
  uniform float strength;
  varying vec2 atlasUv;
  varying vec2 sourceUv;
  void main() {
    vec3 light = texture2D(atlas, atlasUv).rgb;
    // Fade crop boundaries and suppress the dark sky retained in each stamp.
    float edge = 1.0 - smoothstep(0.40, 0.98, length(sourceUv));
    float peak = max(light.r, max(light.g, light.b));
    float contrast = smoothstep(0.002, 0.11, peak);
    gl_FragColor = vec4(light, 0.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= edge * contrast * strength;
    // Keep the transparent canvas premultiplied: emitted light must contribute coverage.
    gl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
  }
`;

const tiles = Float32Array.from(webbSources, (_, index) => index);
const positions = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
const uv = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);

export function BulletWebbField({ texture, depths, strength }: { texture: Texture; depths: readonly number[]; strength: number }) {
  const [spreadX, spreadY, spreadZ] = bulletDisplaySpread;
  const offsets = useMemo(
    () => Float32Array.from(webbSources.flatMap(({ x, y, size }, index) => [x * spreadX, y * spreadY, depths[index] * spreadZ, size * 0.9])),
    [depths, spreadX, spreadY, spreadZ],
  );
  const uniforms = useMemo(() => ({ atlas: { value: texture }, strength: { value: strength } }), [texture, strength]);
  return (
    <mesh frustumCulled={false} raycast={() => {}}>
      <instancedBufferGeometry instanceCount={webbSources.length}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-uv" args={[uv, 2]} />
        <bufferAttribute attach="index" args={[indices, 1]} />
        <instancedBufferAttribute attach="attributes-source" args={[offsets, 4]} />
        <instancedBufferAttribute attach="attributes-tile" args={[tiles, 1]} />
      </instancedBufferGeometry>
      <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending} premultipliedAlpha />
    </mesh>
  );
}
