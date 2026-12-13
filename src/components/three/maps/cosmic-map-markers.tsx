import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { AdditiveBlending, BackSide, Color, Vector3, type Mesh, type ShaderMaterial } from 'three';
import { useMapTarget, type MapTarget } from './map-selection';
import { previewOpacity, projectedPreviewDiameter } from './map-detail';

const referenceFocalLength = 450 / Math.tan(Math.PI / 8);

const styles = {
  galaxy: { form: 0, diameter: 43 },
  merger: { form: 1, diameter: 48 },
  cluster: { form: 2, diameter: 57 },
  quasar: { form: 3, diameter: 35 },
  jet: { form: 4, diameter: 53 },
  group: { form: 5, diameter: 53 },
  ring: { form: 6, diameter: 53 },
} as const;

export type CosmicPreviewStyle = keyof typeof styles;

const vertex = /* glsl */ `
  varying vec3 boxPoint;
  varying vec3 eye;
  void main() {
    boxPoint = position;
    eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 tint;
  uniform int form;
  uniform float visibility;
  uniform float phase;
  uniform int sampleCount;
  varying vec3 boxPoint;
  varying vec3 eye;

  float gaussian(float value) {
    return exp(-value * value);
  }

  float ellipsoid(vec3 p, vec3 center, vec3 axes) {
    vec3 q = (p - center) / axes;
    return exp(-dot(q, q));
  }

  vec2 density(vec3 p) {
    float r = length(p.xz);
    float thickness = gaussian(p.y / 0.12);
    float body = 0.0;
    float core = 0.0;
    if (form == 0) {
      core = ellipsoid(p, vec3(0.06, 0.0, -0.08), vec3(0.22, 0.15, 0.23));
      body = ellipsoid(p, vec3(-0.12, 0.0, 0.08), vec3(0.48, 0.19, 0.40))
        + 0.65 * ellipsoid(p, vec3(0.32, 0.08, -0.19), vec3(0.29, 0.12, 0.23));
    } else if (form == 1) {
      core = ellipsoid(p, vec3(-0.25, -0.12, -0.16), vec3(0.19, 0.12, 0.18))
        + ellipsoid(p, vec3(0.26, 0.12, 0.19), vec3(0.16, 0.12, 0.18));
      body = ellipsoid(p, vec3(-0.25, -0.12, -0.16), vec3(0.45, 0.17, 0.33))
        + 0.9 * ellipsoid(p, vec3(0.26, 0.12, 0.19), vec3(0.40, 0.23, 0.22));
    } else if (form == 2 || form == 5) {
      core = ellipsoid(p, vec3(0.0), vec3(0.16, 0.12, 0.10))
        + ellipsoid(p, vec3(-0.39, -0.18, -0.25), vec3(0.17, 0.07, 0.09))
        + ellipsoid(p, vec3(0.32, 0.23, 0.17), vec3(0.12, 0.16, 0.08))
        + ellipsoid(p, vec3(0.38, -0.24, -0.34), vec3(0.12, 0.08, 0.17))
        + ellipsoid(p, vec3(-0.23, 0.28, 0.29), vec3(0.15, 0.09, 0.12));
      if (form == 2) {
        core += ellipsoid(p, vec3(-0.53, 0.10, 0.34), vec3(0.14, 0.09, 0.10))
          + ellipsoid(p, vec3(0.10, -0.37, 0.33), vec3(0.13, 0.08, 0.09));
      }
      body = (form == 2 ? 0.65 : 0.28) * ellipsoid(p, vec3(0.0), vec3(0.57, 0.48, 0.52));
    } else if (form == 3 || form == 4) {
      float angle = atan(p.z, p.x + 0.00001);
      float streams = 0.82 + 0.18 * cos(3.0 * angle - phase + r * 16.0);
      core = 1.8 * gaussian((r - 0.22) / 0.09) * gaussian(p.y / 0.08) * streams;
      body = gaussian((r - 0.32) / 0.23) * thickness * smoothstep(0.09, 0.20, r);
      if (form == 4) {
        float beam = gaussian(r / (0.045 + 0.08 * max(p.y, 0.0)));
        body += 1.25 * beam * smoothstep(0.08, 0.23, p.y) * gaussian(p.y / 0.61) * (0.76 + 0.24 * cos(p.y * 15.0 - phase));
      }
    } else {
      core = ellipsoid(p, vec3(0.0), vec3(0.13, 0.13, 0.13));
      body = (1.25 * gaussian((r - 0.62) / 0.11) + 0.43 * gaussian((r - 0.29) / 0.08)) * thickness;
    }
    return vec2(body, core) * (1.0 - smoothstep(0.7, 1.02, length(p)));
  }

  void main() {
    vec3 ray = normalize(boxPoint - eye);
    vec3 invRay = 1.0 / (ray + vec3(0.000001));
    vec3 a = (-1.0 - eye) * invRay;
    vec3 b = (1.0 - eye) * invRay;
    vec3 entry = min(a, b);
    vec3 exit = max(a, b);
    float start = max(0.0, max(entry.x, max(entry.y, entry.z)));
    float end = min(exit.x, min(exit.y, exit.z));
    if (end <= start || visibility <= 0.0) discard;
    float stepSize = (end - start) / float(sampleCount);
    vec2 emission = vec2(0.0);
    for (int i = 0; i < 28; ++i) {
      if (i >= sampleCount) break;
      emission += density(eye + ray * (start + (float(i) + 0.5) * stepSize)) * stepSize;
    }
    float total = emission.x + emission.y * 1.8;
    if (total < 0.008) discard;
    vec3 color = mix(tint, vec3(1.0, 0.90, 0.79), clamp(emission.y * 1.8 / total, 0.0, 1.0));
    gl_FragColor = vec4(color, (1.0 - exp(-total * 2.4)) * visibility);
    #include <colorspace_fragment>
  }
`;

export function CosmicLandmarkPreview({
  position,
  color,
  style,
  index,
  referenceDepth,
  time,
  target,
}: {
  position: Vector3;
  color: string;
  style: CosmicPreviewStyle;
  index: number;
  referenceDepth: number;
  time?: RefObject<number>;
  target: MapTarget;
}) {
  const mesh = useRef<Mesh>(null);
  const { bindings, highlighted } = useMapTarget(mesh, target);
  const material = useRef<ShaderMaterial>(null);
  const cameraPosition = useMemo(() => new Vector3(), []);
  const { form, diameter } = styles[style];
  const worldRadius = (diameter * referenceDepth) / (2 * referenceFocalLength);
  const uniforms = useMemo(() => ({ tint: { value: new Color(color) }, form: { value: form }, visibility: { value: 0 }, phase: { value: 0 }, sampleCount: { value: 28 } }), [color, form]);

  useFrame(({ camera, size }) => {
    if (!mesh.current || !material.current) return;
    cameraPosition.copy(position).applyMatrix4(camera.matrixWorldInverse);
    const pixels = projectedPreviewDiameter(worldRadius * 2, -cameraPosition.z, camera, size.height);
    const visibility = previewOpacity(pixels);
    mesh.current.visible = visibility > 0;
    if (!visibility) return;
    mesh.current.scale.setScalar(worldRadius * Math.min(1, 72 / pixels));
    material.current.uniforms.sampleCount.value = pixels < 18 ? 12 : pixels < 36 ? 20 : 28;
    material.current.uniforms.visibility.value = visibility * (highlighted ? 1.55 : 1);
    if (time && (style === 'quasar' || style === 'jet')) material.current.uniforms.phase.value = (time.current * 2.1) % (2 * Math.PI);
  });

  return (
    <mesh ref={mesh} position={position} rotation={[0.34 + (index % 4) * 0.3, index * 0.71, index * 0.44]} visible={false} scale={worldRadius} {...bindings}>
      <boxGeometry args={[2, 2, 2]} />
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment} side={BackSide} transparent depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  );
}
