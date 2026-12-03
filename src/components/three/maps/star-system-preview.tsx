import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Color, Group, InstancedMesh, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import type { StarSystem } from '@/constants/space';

const orbitSteps = 32;
const maxKpcPerPixelForNeighbors = 0.00007;

const shadeSphere: MeshBasicMaterial['onBeforeCompile'] = (shader) => {
  shader.vertexShader =
    'varying vec3 previewNormal;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npreviewNormal = normalMatrix * mat3(instanceMatrix) * normal;');
  shader.fragmentShader =
    'varying vec3 previewNormal;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n' + 'float light = max(0.0, dot(normalize(previewNormal), normalize(vec3(-0.4, 0.6, 1.0))));\n' + 'diffuseColor.rgb *= 0.42 + 0.58 * light;',
    );
};

function previewLayout(system: StarSystem) {
  const stars = system.bodies.filter((body) => body.kind === 'star').slice(0, 4);
  const planets = system.bodies
    .filter((body) => body.kind === 'planet' && body.orbit)
    .sort((a, b) => a.orbit!.axisAu - b.orbit!.axisAu)
    .slice(0, 8);
  const bodies = stars.map((star, index) => {
    const angle = (index * Math.PI * 2) / stars.length;
    const separation = stars.length > 1 ? 0.31 : 0;
    const relativeSize = Math.sqrt(star.displayRadius / stars[0].displayRadius);
    return {
      x: Math.cos(angle) * separation,
      z: Math.sin(angle) * separation,
      radius: Math.min(0.36, Math.max(0.13, relativeSize * (stars.length > 1 ? 0.23 : 0.34))),
      color: star.colors[2],
    };
  });
  const orbitPoints: number[] = [];
  for (const [index, planet] of planets.entries()) {
    const inner = stars.length > 1 ? 0.65 : 0.54;
    const radius = inner + ((1 - inner) * index) / Math.max(1, planets.length - 1);
    const angle = index * 2.4 + 0.9;
    bodies.push({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, radius: planet.rings ? 0.108 : 0.073, color: planet.colors[2] });
    for (let step = 0; step < orbitSteps; step++) {
      for (const point of [step, step + 1]) {
        const theta = (point * Math.PI * 2) / orbitSteps;
        orbitPoints.push(Math.cos(theta) * radius, 0, Math.sin(theta) * radius);
      }
    }
  }
  return { bodies, orbits: new Float32Array(orbitPoints) };
}

export function StarSystemPreview({
  system,
  overview = false,
  screenRadiusRef,
  onHover,
  onSelect,
}: {
  system: StarSystem;
  overview?: boolean;
  screenRadiusRef: RefObject<number>;
  onHover: (hovered: boolean) => void;
  onSelect: () => void;
}) {
  const group = useRef<Group>(null);
  const spheres = useRef<InstancedMesh>(null);
  const hovered = useRef(false);
  const position = useMemo(() => new Vector3(), []);
  const { bodies, orbits } = useMemo(() => previewLayout(system), [system]);
  const extent = Math.max(orbits.length ? 1 : 0, ...bodies.map(({ x, z, radius }) => Math.hypot(x, z) + radius));

  useLayoutEffect(() => {
    const mesh = spheres.current;
    if (!mesh) return;
    const model = new Object3D();
    const color = new Color();
    for (const [index, body] of bodies.entries()) {
      model.position.set(body.x, 0, body.z);
      model.scale.setScalar(body.radius);
      model.updateMatrix();
      mesh.setMatrixAt(index, model.matrix);
      mesh.setColorAt(index, color.set(body.color));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [bodies]);

  useFrame(({ camera, size }) => {
    const model = group.current;
    if (!model) return;
    model.getWorldPosition(position).applyMatrix4(camera.matrixWorldInverse);
    const depth = -position.z;
    const unit = (2 * depth) / (size.height * camera.projectionMatrix.elements[5]);
    // At the full-galaxy scale the neighboring systems lie within the same few pixels.
    model.visible = depth > camera.near && depth < camera.far && (overview || unit < maxKpcPerPixelForNeighbors);
    if (!model.visible) {
      screenRadiusRef.current = 0;
      if (hovered.current) {
        hovered.current = false;
        onHover(false);
      }
      return;
    }
    const pixels = overview && unit >= maxKpcPerPixelForNeighbors ? 10 : 15;
    screenRadiusRef.current = pixels * extent;
    model.scale.setScalar(unit * pixels);
  });

  return (
    <group
      ref={group}
      visible={false}
      rotation={[0.23, 0.38, -0.24]}
      onPointerOver={(event) => {
        if (!group.current?.visible) return;
        event.stopPropagation();
        hovered.current = true;
        onHover(true);
      }}
      onPointerOut={() => {
        hovered.current = false;
        onHover(false);
      }}
      onClick={(event) => {
        if (!group.current?.visible) return;
        event.stopPropagation();
        if (event.delta <= 4) onSelect();
      }}
    >
      <instancedMesh ref={spheres} args={[undefined, undefined, bodies.length]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshBasicMaterial toneMapped={false} onBeforeCompile={shadeSphere} />
      </instancedMesh>
      {orbits.length > 0 && (
        <lineSegments raycast={() => {}}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[orbits, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color="#b6c9f1" transparent opacity={0.44} depthWrite={false} />
        </lineSegments>
      )}
    </group>
  );
}
