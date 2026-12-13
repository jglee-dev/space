'use client';

import { CelestialLabels } from '../explorer/celestial-labels';
import { useLanguage } from '@/i18n/language';
import { Line, OrbitControls, PerspectiveCamera, Stars } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useContext, useCallback, useMemo, useRef, type ComponentRef } from 'react';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { milkyWay, type StarSystem } from '@/constants/space';
import { KM_PER_AU, KM_PER_LIGHT_YEAR } from '@/constants/space/units';
import { kmPerPixel, type ReportDistanceScale } from '../utils/distance-scale';
import { nearbyPositions, neighborhoodOverviewDistance } from '../utils/nearby-positions';
import { CanvasBoundary } from '../three/shared/canvas-boundary';
import { KeyboardOrbitControls } from '../three/shared/keyboard-orbit';
import { zoomedIn, zoomedOut, type ZoomHandoff } from '../utils/zoom';
import styles from '../explore.module.scss';

function createMarkers(systems: readonly StarSystem[]) {
  const markers = nearbyPositions(systems);
  // Lay the longest baseline across the initial view to leave room for its label.
  const reference = markers.reduce<(typeof markers)[number] | undefined>((farthest, marker) => (marker.distanceLightYears > (farthest?.distanceLightYears ?? 0) ? marker : farthest), undefined);
  const rotation = new Quaternion();
  if (reference) {
    rotation.setFromUnitVectors(reference.position.clone().normalize(), new Vector3(1, 0, 0));
    for (const { position } of markers) position.applyQuaternion(rotation);
  }
  return markers;
}

type ProjectedMarker = { id: string; x: number; y: number; visible: boolean };
type ProjectLabels = (markers: readonly ProjectedMarker[], width: number, height: number) => void;

const LABEL_OFFSETS = [
  [0, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
  [1, -1],
  [-1, -1],
  [1, 1],
  [-1, 1],
  [0, -2],
  [0, 2],
  [1, -2],
  [-1, -2],
  [1, 2],
  [-1, 2],
  [2, 0],
  [-2, 0],
  [0, -3],
  [0, 3],
];

function Map({
  systems,
  markers,
  focus,
  projectLabels,
  reportDistance,
  onExit,
  onEnterSystem,
}: {
  systems: readonly StarSystem[];
  markers: ReturnType<typeof createMarkers>;
  focus?: string;
  projectLabels: ProjectLabels;
  reportDistance: ReportDistanceScale;
  onExit: (entry: ZoomHandoff) => void;
  onEnterSystem: () => void;
}) {
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  const distance = neighborhoodOverviewDistance(systems, aspect);
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null);
  const center = markers.find(({ system }) => system.id === focus)?.position;
  const zoomStart = useRef(0);
  const projected = useMemo(() => new Vector3(), []);
  const minDistance = Math.min(24, distance * 0.25);
  const maxDistance = distance * 2.4;

  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    reportDistance(kmPerPixel(camera, size.height, orbit.current?.getDistance() ?? distance, 1) * KM_PER_LIGHT_YEAR);
    const screenMarkers = markers.map(({ system, position }) => {
      projected.copy(position).project(camera);
      return {
        id: system.id,
        x: (projected.x + 1) * size.width * 0.5,
        y: (1 - projected.y) * size.height * 0.5,
        visible: Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1 && Math.abs(projected.z) <= 1,
      };
    });
    projectLabels(screenMarkers, size.width, size.height);
  });

  return (
    <>
      <PerspectiveCamera makeDefault fov={44} far={maxDistance + distance} position={[center?.x ?? 0, center?.y ?? 0, (center?.z ?? 0) + distance]} />
      <OrbitControls
        makeDefault
        ref={orbit}
        target={center}
        enablePan={false}
        minDistance={minDistance}
        maxDistance={maxDistance}
        onStart={() => {
          zoomStart.current = orbit.current?.getDistance() ?? 0;
        }}
        onEnd={() => {
          if (!orbit.current) return;
          const offset = projected.subVectors(orbit.current.object.position, orbit.current.target);
          const current = offset.length();
          if (zoomedOut(zoomStart.current, current) && current >= maxDistance * 0.99) {
            onExit({ direction: offset.normalize().toArray(), distanceAu: (current * KM_PER_LIGHT_YEAR) / KM_PER_AU });
          } else if (zoomedIn(zoomStart.current, current) && current <= minDistance * 1.01) {
            onEnterSystem();
          }
        }}
      />
      <Stars radius={100} depth={50} count={1800} factor={6} saturation={0} fade speed={0} />
      {markers.map(({ system, distanceLightYears, position }) => (
        <group key={system.id}>
          {distanceLightYears > 0 && <Line points={[[0, 0, 0], position]} color="#a8c3e3" transparent opacity={0.42} lineWidth={1} />}
          <mesh position={position}>
            <sphereGeometry args={[0.09, 24, 16]} />
            <meshBasicMaterial color={system.bodies[0].colors[2]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export default function NeighborhoodScene({
  systems,
  focus,
  onSelect,
  reportDistance,
  onExit,
}: {
  systems: readonly StarSystem[];
  focus?: string;
  onSelect: (id: string) => void;
  reportDistance: ReportDistanceScale;
  onExit: (entry: ZoomHandoff) => void;
}) {
  const { t, catalogText, number } = useLanguage();
  const showLabels = useContext(CelestialLabels);
  const markers = useMemo(() => createMarkers(systems), [systems]);
  const focusedSystem = markers.find(({ system }) => system.id === focus)?.system.id;
  const enterFocusedSystem = useCallback(() => onSelect(focusedSystem ?? milkyWay.systemId), [focusedSystem, onSelect]);
  const labels = useRef<Record<string, HTMLDivElement>>({});
  const projectLabels = useCallback<ProjectLabels>(
    (screenMarkers, width, height) => {
      const entries = screenMarkers.flatMap((marker) => {
        const label = labels.current[marker.id];
        const button = label?.firstElementChild;
        return label && button instanceof HTMLElement ? [{ ...marker, label, halfWidth: button.offsetWidth / 2, halfHeight: button.offsetHeight / 2 }] : [];
      });
      entries.sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
      const occupied: { x: number; y: number; halfWidth: number; halfHeight: number }[] = [];
      for (const { x, y, visible, label, halfWidth, halfHeight } of entries) {
        label.style.visibility = 'hidden';
        if (!visible) continue;
        const position = LABEL_OFFSETS.map(([dx, dy]) => ({
          x: MathUtils.clamp(x + dx * (halfWidth + 14), halfWidth + 8, width - halfWidth - 8),
          y: MathUtils.clamp(y + dy * (halfHeight + 20), Math.min(height / 3, 108) + halfHeight, height - halfHeight - 16),
        })).find((candidate) => occupied.every((other) => Math.abs(candidate.x - other.x) >= halfWidth + other.halfWidth + 8 || Math.abs(candidate.y - other.y) >= halfHeight + other.halfHeight + 8));
        if (!position) continue;
        const dx = position.x - x;
        const dy = position.y - y;
        occupied.push({ ...position, halfWidth, halfHeight });
        label.style.visibility = 'visible';
        label.style.left = `${x}px`;
        label.style.top = `${y}px`;
        label.style.setProperty('--label-x', `${dx}px`);
        label.style.setProperty('--label-y', `${dy}px`);
        label.style.setProperty('--label-angle', `${Math.atan2(dy, dx)}rad`);
        label.style.setProperty('--label-distance', `${Math.hypot(dx, dy)}px`);
      }
    },
    [focus],
  );
  return (
    <>
      <CanvasBoundary>
        <Canvas dpr={[1, 1.5]} role="group" aria-label={t('canvas.solarNeighborhood')}>
          <KeyboardOrbitControls />
          <Map systems={systems} markers={markers} focus={focus} projectLabels={projectLabels} reportDistance={reportDistance} onExit={onExit} onEnterSystem={enterFocusedSystem} />
        </Canvas>
      </CanvasBoundary>
      <div className={styles.nearbyLabels}>
        {markers
          .filter(({ distanceLightYears }) => showLabels || distanceLightYears > 0)
          .map(({ system, distanceLightYears }) => (
            <div
              key={system.id}
              ref={(label) => {
                if (label) labels.current[system.id] = label;
                else delete labels.current[system.id];
              }}
              className={styles.nearbyAnchor}
            >
              {showLabels ? (
                <button className={styles.nearbyMarker} type="button" aria-current={system.id === focus || undefined} onClick={() => onSelect(system.id)}>
                  <strong>{catalogText(system.name)}</strong>
                  <span>{distanceLightYears === 0 ? t('navigation.distanceReference') : t('units.lightYears', [number(distanceLightYears, 2)])}</span>
                </button>
              ) : (
                <span className={`${styles.nearbyMarker} ${styles.nearbyDistanceOnly}`}>{t('units.lightYears', [number(distanceLightYears, 2)])}</span>
              )}
            </div>
          ))}
      </div>
    </>
  );
}
