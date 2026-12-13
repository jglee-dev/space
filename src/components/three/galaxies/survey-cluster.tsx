import { useState } from 'react';
import { AdditiveBlending, BackSide, DoubleSide, MathUtils } from 'three';
import type { Galaxy } from '@/constants/space';
import { a370Images, a370Members, macsImages, macsMembers, pandoraArcs, pandoraMembers, s1063Images, s1063Members } from '@/constants/space';
import { GalacticLabelLayer, GalacticMarker } from '../maps/galactic-marker';
import { GalaxyPreview } from './galaxy-preview';
import { haloVertex } from './bullet-cluster';

const centerRa = 3.5876;
const centerDec = -30.3975;
const skyScale = 245;
const rightAscensionProjection = Math.cos(MathUtils.degToRad(centerDec));
const positionFor = (ra: number, dec: number, depth: number): [number, number, number] => [(centerRa - ra) * skyScale * rightAscensionProjection, (dec - centerDec) * skyScale, depth];

const members = pandoraMembers.map(([id, ra, dec, major, minor, theta]) => {
  // Radial velocities include internal motion. Depth here separates overlapping elements for viewing.
  const [x, y] = positionFor(ra, dec, 0);
  const edge = MathUtils.smoothstep(Math.hypot(x / 4.7, y / 4.2), 0.55, 1.45);
  const depth = (((id * 317) % 997) / 997 - 0.5) * MathUtils.lerp(3.7, 1.35, edge);
  const galaxy: Galaxy = {
    id: String(id),
    name: `MUSE ${id}`,
    summary: '',
    distanceKpc: 0,
    sources: [],
    modelRadiusKpc: MathUtils.clamp(major * 1680, 0.14, 0.36),
    morphology: 'compact-elliptical',
    color: ['#efc698', '#e2c7ac', '#dad6ec', '#f2d3b5'][id % 4],
  };
  return {
    galaxy,
    position: positionFor(ra, dec, depth),
    opacity: MathUtils.lerp(1, 0.55, edge),
    rotation: MathUtils.degToRad(theta) + Math.PI / 2,
    axis: major > 0 ? MathUtils.clamp(minor / major, 0.46, 1) : 0.78,
  };
});

const arcs = pandoraArcs.map(([id, ra, dec, major, minor, theta]) => ({
  id,
  position: positionFor(ra, dec, -1.05),
  rotation: MathUtils.degToRad(theta),
  length: MathUtils.clamp(major * 4600, 0.28, 0.77),
  width: MathUtils.clamp(minor * 3500, 0.115, 0.22),
}));

const macsPosition = (ra: number, dec: number, depth: number): [number, number, number] => [(64.038 - ra) * 180, (dec + 24.067) * 197, depth];
const s1063Position = (ra: number, dec: number, depth: number): [number, number, number] => [(342.18321 - ra) * 147, (dec + 44.530878) * 206, depth];
const a370Position = (ra: number, dec: number, depth: number): [number, number, number] => [(39.97134 - ra) * 158, (dec + 1.58226) * 158, depth];

function catalogGalaxies(catalog: readonly (readonly [number, number, number, number])[], positionFor: typeof macsPosition, prefix: string) {
  return catalog.map(([id, ra, dec, magnitude]) => {
    const brightness = 1 - MathUtils.smoothstep(magnitude, 17, 24);
    const galaxy: Galaxy = {
      id: String(id),
      name: `${prefix} ${id}`,
      summary: '',
      distanceKpc: 0,
      sources: [],
      modelRadiusKpc: MathUtils.lerp(0.12, 0.46, brightness ** 1.35),
      morphology: 'compact-elliptical',
      color: ['#f1cb9f', '#ecd6b9', '#d1c7dc'][id % 3],
    };
    return {
      galaxy,
      position: positionFor(ra, dec, (((id * 317) % 997) / 997 - 0.5) * 2.8),
      opacity: MathUtils.lerp(0.61, 1, brightness),
      rotation: id * 2.39996,
      axis: MathUtils.lerp(0.55, 0.95, (id % 11) / 10),
    };
  });
}

const macsGalaxies = catalogGalaxies(macsMembers, macsPosition, 'MACS0416');
const s1063Galaxies = catalogGalaxies(s1063Members, s1063Position, 'AS1063');
const a370Galaxies = catalogGalaxies(a370Members, a370Position, 'A370');
// Draw a sample of the cataloged image centers; the arc sizes and curvature are illustrative.
const macsArcs = macsImages
  .filter((_, index) => index % 3 !== 2)
  .map(([id, ra, dec, redshift], index) => {
    const position = macsPosition(ra, dec, -1.45 - (index % 7) * 0.12);
    const center = position[1] < -0.9 ? macsPosition(64.031967, -24.077426, 0) : macsPosition(64.038101, -24.067485, 0);
    return {
      id,
      position,
      rotation: Math.atan2(position[1] - center[1], position[0] - center[0]) + Math.PI / 2,
      length: 0.16 + (index % 9) * 0.023,
      width: 0.056 + redshift * 0.003,
    };
  });

const s1063Arcs = s1063Images.map(([id, ra, dec, redshift], index) => {
  const position = s1063Position(ra, dec, -1.4 - (index % 6) * 0.14);
  return {
    id,
    position,
    rotation: Math.atan2(position[1], position[0]) + Math.PI / 2,
    length: 0.18 + (index % 7) * 0.032,
    width: 0.065 + redshift * 0.003,
  };
});

const a370Arcs = a370Images.map(([id, ra, dec, z], index) => {
  const position = a370Position(ra, dec, -1.4 - (index % 6) * 0.14);
  return {
    id: String(id),
    position,
    rotation: Math.atan2(position[1], position[0]) + Math.PI / 2,
    length: 0.13 + (index % 8) * 0.026,
    width: 0.058 + z * 0.004,
  };
});
// The long Dragon arc spans the clustered images in system 2 of the public lens model.
a370Arcs.push({ id: 'dragon', position: a370Position(39.9705, -1.5848, -1.44), rotation: -0.12, length: 1.04, width: 0.15 });

const surveyProfiles = {
  pandora: { galaxies: members, lensedImages: arcs },
  'macs-j0416': { galaxies: macsGalaxies, lensedImages: macsArcs },
  'abell-s1063': { galaxies: s1063Galaxies, lensedImages: s1063Arcs },
  'abell-370': { galaxies: a370Galaxies, lensedImages: a370Arcs },
};

const arcVertex = /* glsl */ `
  varying vec2 point;
  void main() {
    point = 2.0 * uv - 1.0;
    vec3 surface = position;
    surface.z += 0.12 * (point.x * point.x - 0.25);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(surface, 1.0);
  }
`;

const arcFragment = /* glsl */ `
  varying vec2 point;
  uniform float arcOpacity;
  void main() {
    float center = 0.50 * (point.x * point.x - 0.36);
    float ridge = (point.y - center) / 0.18;
    float taper = (1.0 - smoothstep(0.27, 1.0, abs(point.x))) * (1.0 - smoothstep(0.60, 1.0, abs(point.y)));
    float knots = 0.64 + 0.36 * pow(0.5 + 0.5 * cos(point.x * 21.0), 3.0);
    float brightness = (0.76 * exp(-ridge * ridge) + 0.22 * exp(-0.21 * ridge * ridge)) * taper * knots;
    gl_FragColor = vec4(mix(vec3(0.25, 0.49, 0.79), vec3(0.92, 0.77, 0.63), smoothstep(-0.4, 0.8, point.x)), brightness * arcOpacity);
    #include <colorspace_fragment>
  }
`;

const haloFragment = /* glsl */ `
  varying vec3 surface;
  varying vec3 eye;
  void main() {
    vec3 ray = normalize(surface - eye);
    vec3 closest = eye + ray * max(0.0, -dot(ray, eye));
    float radius = length(closest);
    float glow = exp(-5.6 * radius * radius) * (1.0 - smoothstep(0.45, 0.98, radius));
    gl_FragColor = vec4(0.26, 0.19, 0.17, glow * 0.11);
    #include <colorspace_fragment>
  }
`;

const arcUniforms = {
  pandora: { arcOpacity: { value: 0.97 } },
  'macs-j0416': { arcOpacity: { value: 0.81 } },
  'abell-s1063': { arcOpacity: { value: 0.81 } },
  'abell-370': { arcOpacity: { value: 0.81 } },
};

export function SurveyCluster({ profile }: { profile: keyof typeof surveyProfiles }) {
  const [selected, setSelected] = useState<string>();
  const { galaxies, lensedImages } = surveyProfiles[profile];
  return (
    <GalacticLabelLayer>
      <mesh position={[0.05, -0.1, -0.15]} scale={[6.1, 5.5, 2.8]} raycast={() => {}}>
        <sphereGeometry args={[1, 32, 24]} />
        <shaderMaterial vertexShader={haloVertex} fragmentShader={haloFragment} side={BackSide} transparent depthWrite={false} blending={AdditiveBlending} />
      </mesh>
      {galaxies.map(({ galaxy, position, rotation, axis, opacity }) => (
        <group key={galaxy.id} position={position}>
          <group rotation-z={rotation} scale={[axis, 1, 1]}>
            <GalaxyPreview galaxy={galaxy} opacity={selected === galaxy.id ? 1 : opacity} target={{ key: galaxy.id, name: galaxy.name, select: () => setSelected(galaxy.id) }} />
          </group>
          {selected === galaxy.id && <GalacticMarker name={galaxy.name} labelOffset={0.9} priority={2} />}
        </group>
      ))}
      {lensedImages.map(({ id, position, rotation, length, width }) => (
        <mesh key={id} position={position} rotation-z={rotation} scale={[length, width, 1]} raycast={() => {}}>
          <planeGeometry args={[1, 1, 12, 1]} />
          <shaderMaterial vertexShader={arcVertex} fragmentShader={arcFragment} uniforms={arcUniforms[profile]} side={DoubleSide} transparent depthWrite={false} blending={AdditiveBlending} />
        </mesh>
      ))}
    </GalacticLabelLayer>
  );
}
