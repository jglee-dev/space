import { useMemo } from 'react';
import { Color, DoubleSide, Vector3 } from 'three';
import type { StarSystem } from '@/constants/space';
import { UNITS_PER_AU } from '../../utils/orbit';

const vertexShader = /* glsl */ `
  varying vec2 diskPosition;
  void main() {
    diskPosition = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec2 diskPosition;
  uniform vec3 bands[BAND_COUNT];
  uniform vec3 dustColor;
  uniform float unitsPerAu;

  void main() {
    float radius = length(diskPosition) / unitsPerAu;
    float angle = atan(diskPosition.y, diskPosition.x + 0.00001);
    float column = 0.0;
    for (int i = 0; i < BAND_COUNT; i++) {
      float offset = (radius - bands[i].x) / bands[i].y;
      column += bands[i].z * exp(-0.5 * offset * offset);
    }
    float texture = 0.91 + 0.06 * sin(angle * 3.0 + radius * 0.24) + 0.03 * cos(angle * 11.0 - radius * 0.48);
    float opacity = (1.0 - exp(-column * 1.8)) * texture;
    if (opacity < 0.008) discard;
    vec3 glow = mix(dustColor, vec3(1.0, 0.72, 0.44), exp(-radius / 24.0) * 0.65);
    gl_FragColor = vec4(glow, opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function ProtoplanetaryDisk({ disk }: { disk: NonNullable<StarSystem['protoplanetaryDisk']> }) {
  const { diameter, uniforms, defines } = useMemo(
    () => ({
      diameter: 2 * UNITS_PER_AU * Math.max(...disk.bands.map(({ radiusAu, widthAu }) => radiusAu + 3 * widthAu)),
      uniforms: {
        bands: { value: disk.bands.map(({ radiusAu, widthAu, opacity }) => new Vector3(radiusAu, widthAu, opacity)) },
        dustColor: { value: new Color(disk.color) },
        unitsPerAu: { value: UNITS_PER_AU },
      },
      defines: { BAND_COUNT: disk.bands.length },
    }),
    [disk],
  );

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[diameter, diameter]} />
      <shaderMaterial uniforms={uniforms} defines={defines} vertexShader={vertexShader} fragmentShader={fragmentShader} transparent depthWrite={false} side={DoubleSide} />
    </mesh>
  );
}
