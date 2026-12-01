import { useMemo } from 'react';
import { Vector3 } from 'three';
import type { Galaxy } from '@/constants/space';
import { equatorialPosition } from '../../utils/nearby-positions';
import { GalaxyPreview } from '../galaxies/galaxy-preview';
import type { MapTarget } from './map-selection';

export function RegionGalaxyModel({ galaxy, position, radius, index, target }: { galaxy: Galaxy; position: Vector3 | [number, number, number]; radius: number; index: number; target: MapTarget }) {
  return (
    <group position={position} rotation={[galaxy.diskTilt ?? 0.32 + (index % 5) * 0.21, index * 0.71, index * 0.41]}>
      <GalaxyPreview galaxy={galaxy} radius={radius} target={target} />
    </group>
  );
}

export function RegionGroupModel({ members, position, radius, target }: { members: readonly Galaxy[]; position: Vector3; radius: number; target: MapTarget }) {
  // Keep a few cataloged members and compress their offsets to fit the group symbol.
  const sample = useMemo(() => {
    const entries = members.slice(0, 4).map((galaxy) => ({
      galaxy,
      offset: equatorialPosition(galaxy.skyPosition?.rightAscension ?? 0, galaxy.skyPosition?.declination ?? 0, galaxy.distanceKpc),
    }));
    const anchor = entries[0]?.offset.clone() ?? new Vector3();
    for (const entry of entries) entry.offset.sub(anchor);
    const extent = Math.max(1, ...entries.map(({ offset }) => offset.length()));
    for (const entry of entries) entry.offset.divideScalar(extent);
    return entries;
  }, [members]);

  return (
    <group position={position}>
      {sample.map(({ galaxy, offset }, index) => (
        <RegionGalaxyModel
          key={galaxy.id}
          galaxy={galaxy}
          position={[offset.x * radius, offset.y * radius, offset.z * radius]}
          radius={radius * (index === 0 ? 0.5 : 0.32)}
          index={index}
          target={target}
        />
      ))}
    </group>
  );
}
