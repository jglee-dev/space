import { useLoader } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Draco 로 압축된 모형용 디코더(three 의 libs/draco/gltf 를 public/draco 에 복사) — 압축 모형을 열 때만 내려받는다.
const draco = new DRACOLoader().setDecoderPath('/draco/');

export function ObservedBodyModel({ file, radius, exposure = 1 }: { file: string; radius: number; exposure?: number }) {
  const { scene } = useLoader(GLTFLoader, file, (loader) => loader.setDRACOLoader(draco));
  const model = useMemo(() => {
    const bounds = new Box3().setFromObject(scene);
    const size = bounds.getSize(new Vector3());
    const object = scene.clone(true);
    const adjustedMaterials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
    if (exposure !== 1) {
      object.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        const adjusted = materials.map((material) => {
          if (!(material instanceof MeshStandardMaterial)) return material;
          const existing = adjustedMaterials.get(material);
          if (existing) return existing;
          const copy = material.clone();
          copy.color.multiplyScalar(exposure);
          adjustedMaterials.set(material, copy);
          return copy;
        });
        node.material = Array.isArray(node.material) ? adjusted : adjusted[0];
      });
    }
    return {
      object,
      adjustedMaterials,
      center: bounds.getCenter(new Vector3()).negate(),
      scale: (2 * radius) / Math.max(size.x, size.y, size.z),
    };
  }, [scene, radius, exposure]);
  useEffect(() => () => model.adjustedMaterials.forEach((material) => material.dispose()), [model]);

  return (
    <group scale={model.scale}>
      <group position={model.center}>
        <primitive object={model.object} />
      </group>
    </group>
  );
}
