'use client';

import { useLanguage } from '@/i18n/language';
import type { CatalogText } from '@/i18n/messages';
import { Line, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { AdditiveBlending, Box3, MathUtils, Vector3 } from 'three';
import {
  observableUniverse,
  distantObjects,
  galaxies,
  galaxyAssociations,
  localGroup,
  milkyWay,
  type DistantObject,
  type DistantVolumeModel,
  type ObservationFeature,
  type GalaxyAssociation,
  superclusters,
  type Supercluster,
} from '@/constants/space';
import { cosmologicalDistances } from '../utils/cosmology';
import { regionMarkers } from '../utils/cluster-markers';
import { KM_PER_AU, KM_PER_LIGHT_YEAR, KM_PER_KPC } from '@/constants/space/units';
import { AccretionModel } from '../three/black-holes/accretion-model';
import { NebulaVolume } from '../three/nebulae/nebula-volume';
import { useSurfaceMap } from '../three/shared/use-surface-map';
import { MapSelection } from '../three/maps/map-selection';
import { RegionGalaxyModel, RegionGroupModel } from '../three/maps/region-model';
import { CosmicLandmarkPreview, type CosmicPreviewStyle } from '../three/maps/cosmic-map-markers';
import { CosmicBackground } from '../three/maps/cosmic-background';
import { SurveyCluster } from '../three/galaxies/survey-cluster';
import { WebbDiffraction } from '../three/galaxies/webb-diffraction';
import { BulletCluster } from '../three/galaxies/bullet-cluster';
import type { ClusterLayer } from '@/constants/space';
import { DistanceRings } from '../three/maps/distance-rings';
import { LaniakeaVolume } from '../three/maps/laniakea-volume';
import { CanvasBoundary } from '../three/shared/canvas-boundary';
import { ObservationFieldFraming, ObservationViewReset } from '../three/shared/observation-view-reset';
import { KeyboardOrbitControls } from '../three/shared/keyboard-orbit';
import { GalacticLabelLayer, GalacticMarker } from '../three/maps/galactic-marker';
import { kmPerPixel, type ReportDistanceScale } from '../utils/distance-scale';
import { equatorialPosition } from '../utils/nearby-positions';
import { LOCAL_GROUP_ENTRY_MILLION_LIGHT_YEARS, type ZoomHandoff, zoomedIn, zoomedOut } from '../utils/zoom';

type Props = {
  object?: DistantObject;
  region?: Supercluster;
  association?: GalaxyAssociation;
  onSelectCluster: (id: string) => void;
  onStepIn: (entry?: ZoomHandoff) => void;
  onStepOut: (entry: ZoomHandoff) => void;
  focus?: string;
  showCounterjet?: boolean;
  showSuperclusterFlows: boolean;
  clusterLayer: ClusterLayer;
  accretionPlaybackTime: RefObject<number>;
  entry?: ZoomHandoff;
  reportDistance: ReportDistanceScale;
  observationViewRevision: number;
  observationFeature?: ObservationFeature;
  onSurveyVisible: (associationId: string, count: number) => void;

  onSelectDistantObject: (id: string) => void;
  onSelectGalaxy: (id: string) => void;
  onExitDistantObject: (id: string) => void;
};

const KM_PER_MAP_UNIT = 1e6 * KM_PER_LIGHT_YEAR;
const DISTANT_VOLUME_RADIUS = 5.6;
// 관측 볼륨 모형마다 영상과 맞는 카메라 구도(quintet-density 의 재투영 상수가 이 위치를 전제한다).
const volumeCamera: Record<DistantVolumeModel['shape'], [number, number, number]> = {
  'dusty-pair': [0.32, 0.36, 13.8],
  cartwheel: [1.7, 1.0, 14.6],
  quintet: [0.36, 0.46, 15.8],
  merger: [0.32, 0.36, 12.5],
  'tidal-pair': [0.32, 0.36, 13.8],
  'tidal-tail-pair': [0.32, 0.36, 13.8],
  'bridged-ring-pair': [0.32, 0.36, 13.8],
};
const RADIUS = observableUniverse.radiusMillionLightYears;
const VIEW = new Vector3(0.29, 0.39, 1).normalize();
const ORIGIN = new Vector3();

const landmarkStyles: Record<DistantObject['kind'], CosmicPreviewStyle> = {
  'galaxy-cluster': 'cluster',
  'galaxy-group': 'group',
  'galaxy-merger': 'merger',
  'ring-galaxy': 'ring',
  'early-galaxy': 'galaxy',
  quasar: 'quasar',
};

const landmarks = distantObjects.map((object) => ({
  ...object,
  position: equatorialPosition(object.rightAscension, object.declination, cosmologicalDistances(object.redshift).comovingLightYears / 1e6),
}));

function MapMarker({
  name,
  position,
  origin,
  color,
  opacity,
  offset,
  priority,
  onSelect,
}: {
  name: CatalogText;
  position: Vector3;
  origin: Vector3;
  color: string;
  opacity: number;
  offset: number;
  priority: number;
  onSelect?: () => void;
}) {
  const guide = useRef<ComponentRef<typeof Line>>(null);

  return (
    <>
      <Line ref={guide} visible={false} points={[origin, position]} color={color} transparent opacity={opacity} depthWrite={false} raycast={() => {}} />
      <group position={position}>
        <GalacticMarker name={name} priority={priority} color={color} labelOffset={offset} onSelect={onSelect} guide={guide} />
      </group>
    </>
  );
}

// 화면이 세로로 길수록 더 멀리서 시작해 지도가 잘리지 않게 한다.
function cameraLimits(gridRadius: number, association: GalaxyAssociation | undefined, region: Supercluster | undefined, width: number, height: number) {
  const framing = !association && region?.flowModel ? 3.18 : 2.65;
  const preset = gridRadius * framing * Math.max(1, height / Math.max(width, 1));
  const outerLimit = association ? Math.max(gridRadius * 4, preset * 1.3) : region ? Math.max(region.zoomOutMly, preset * 1.15) : undefined;
  return { preset, landmarkReturnDistance: preset * 0.38, outerLimit };
}

function UniverseMap({
  focus,
  entry,
  region,
  association,
  reportDistance,
  onStepIn,
  onStepOut,
  onSelectDistantObject,
  onSelectGalaxy,
  onSelectCluster,
  accretionPlaybackTime,
  showSuperclusterFlows,
  onSurveyVisible,
}: Props) {
  const { t, catalogText } = useLanguage();
  // superclusters 는 안쪽 → 바깥 순서, 우주 전체는 마지막 다음 칸.
  const previousRegion = superclusters[(region ? superclusters.indexOf(region) : superclusters.length) - 1];
  const innerName = previousRegion?.name ?? t('navigation.localGroup');
  const innerMembers = useMemo(
    () => (previousRegion ? [milkyWay, ...galaxyAssociations.flatMap(({ mapRegionId, members: [anchor] }) => (mapRegionId === previousRegion.id && anchor ? [anchor] : []))] : localGroup.galaxies),
    [previousRegion],
  );
  const entryLimit = previousRegion?.zoomInMly ?? LOCAL_GROUP_ENTRY_MILLION_LIGHT_YEARS;
  const gridRadius = association?.gridRadiusMly ?? region?.gridRadiusMly ?? RADIUS;
  const markers = useMemo(() => {
    if (association) {
      return association.members.flatMap((galaxy, index) => {
        const { id, name, skyPosition, distanceKpc, color } = galaxy;
        const distance = (distanceKpc * KM_PER_KPC) / KM_PER_MAP_UNIT;
        // Preserve the observed sightlines. Spread the unresolved depths only in the visualization.
        const depth = (MathUtils.euclideanModulo(index * 0.618034, 1) - 0.5) * (association.illustrativeDepthMly ?? 0);
        return skyPosition
          ? [
              {
                name,
                color,
                galaxyId: id,
                galaxy,
                clusterId: undefined,
                position: equatorialPosition(skyPosition.rightAscension, skyPosition.declination, distance + depth),
              },
            ]
          : [];
      });
    }
    return (region ? regionMarkers(region) : []).map((item) => ({
      ...item,
      galaxy: undefined,
      position: equatorialPosition(item.rightAscension, item.declination, item.distanceMly),
    }));
  }, [association, region]);
  const flowAnchors = useMemo(() => {
    const anchor = (id: string | undefined) => markers.find(({ clusterId }) => clusterId === id)?.position;
    const ids = region?.flowAnchors;
    return { norma: anchor(ids?.norma), virgo: anchor(ids?.virgo), hydra: anchor(ids?.hydra), fornax: anchor(ids?.fornax) };
  }, [markers, region]);
  const flowRegion = !association && region?.flowModel === 'laniakea' ? region : undefined;
  const mapCenter = useMemo(() => (association ? new Box3().setFromPoints(markers.map(({ position }) => position)).getCenter(new Vector3()) : ORIGIN), [association, markers]);
  const focusedLandmark = !region && !association ? landmarks.find(({ id }) => id === focus) : undefined;
  const surveyMarkers = useMemo(() => (association?.volumeMembers ? markers.filter(({ galaxy }) => galaxy && !galaxy.morphology) : []), [association, markers]);
  const [visibleSurvey, setVisibleSurvey] = useState<ReadonlySet<string>>(() => new Set());
  const projection = useMemo(() => new Vector3(), []);
  const updateSurvey = useCallback(
    (camera: Parameters<typeof projection.project>[0], distanceRatio: number) => {
      if (!surveyMarkers.length) return;
      camera.updateMatrixWorld();
      const budget = distanceRatio > 0.7 ? 12 : distanceRatio > 0.33 ? 40 : 96;
      const candidates = surveyMarkers.flatMap(({ galaxyId, position }) => {
        projection.copy(position).project(camera);
        return galaxyId && Math.abs(projection.x) <= 1.06 && Math.abs(projection.y) <= 1.06 && Math.abs(projection.z) <= 1 ? [{ id: galaxyId, offset: projection.x ** 2 + projection.y ** 2 }] : [];
      });
      candidates.sort((a, b) => a.offset - b.offset);
      const next = new Set(candidates.slice(0, budget).map(({ id }) => id));
      setVisibleSurvey((current) => (current.size === next.size && [...next].every((id) => current.has(id)) ? current : next));
    },
    [projection, surveyMarkers],
  );
  useEffect(() => {
    if (association && surveyMarkers.length) onSurveyVisible(association.id, visibleSurvey.size);
  }, [association, onSurveyVisible, surveyMarkers.length, visibleSurvey.size]);

  const orbitTarget = focusedLandmark?.position ?? mapCenter;
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const initialDistance = useRef(0);
  const direction = useMemo(() => new Vector3(), []);
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);
  const getState = useThree((state) => state.get);
  const { preset, landmarkReturnDistance, outerLimit } = cameraLimits(gridRadius, association, region, width, height);
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    // 창 크기 변경으로는 다시 실행하지 않도록 크기는 실행 시점 값만 읽는다.
    const { width, height } = getState().size;
    const { preset, landmarkReturnDistance, outerLimit } = cameraLimits(gridRadius, association, region, width, height);
    const distance = entry
      ? Math.min(outerLimit ? outerLimit * 0.94 : RADIUS * 4, Math.max(entryLimit * 1.12, (entry.distanceAu * KM_PER_AU) / KM_PER_MAP_UNIT))
      : focusedLandmark
        ? landmarkReturnDistance
        : Math.min(preset, outerLimit ? outerLimit * 0.94 : Infinity);
    const cameraDirection = association ? new Vector3(-0.72, 0.48, 0.5).normalize() : entry ? new Vector3(...entry.direction) : VIEW;
    orbit.target.copy(orbitTarget);
    camera.position.copy(orbitTarget).addScaledVector(cameraDirection, distance);
    orbit.update();
    updateSurvey(camera, distance / preset);
  }, [camera, association, entry, entryLimit, focusedLandmark, getState, gridRadius, orbitTarget, region, updateSurvey]);
  useEffect(() => {
    if (controls.current) updateSurvey(camera, controls.current.getDistance() / preset);
  }, [camera, height, preset, updateSurvey, width]);
  useFrame(({ camera, size }) => {
    const orbit = controls.current;
    if (!orbit) return;
    const radius = orbit.getDistance();
    orbit.zoomSpeed = 2.5 + 4 * MathUtils.smoothstep(Math.log(radius), Math.log(14), Math.log(600));
    const near = Math.max(0.006, radius * 0.001);
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    reportDistance(kmPerPixel(camera, size.height, radius, KM_PER_MAP_UNIT));
  });

  return (
    <>
      <DistanceRings center={mapCenter} outerRadius={gridRadius} lightYearsPerUnit={KM_PER_MAP_UNIT / KM_PER_LIGHT_YEAR} showReferencePlanes={!region} />
      {flowRegion && <LaniakeaVolume span={flowRegion.spanMly} anchors={flowAnchors} showFlows={showSuperclusterFlows} />}
      {region ? (
        <>
          {!association && <RegionGroupModel members={innerMembers} position={ORIGIN} radius={preset * 0.025} target={{ key: 'inner', name: innerName, select: () => onStepIn() }} />}
          {markers.map(({ galaxy, galaxyId, clusterId, position }, index) => {
            const member = galaxy ?? galaxies.find(({ id }) => id === galaxyId);
            if (member) {
              if (association?.volumeMembers && !member.morphology && !visibleSurvey.has(member.id)) return null;
              const radius = association?.volumeMembers ? 0.12 + member.modelRadiusKpc * 0.004 : preset * 0.019;
              return (
                <RegionGalaxyModel
                  key={member.id}
                  galaxy={member}
                  position={position}
                  radius={radius}
                  index={index}
                  target={{ key: member.id, name: member.name, select: () => onSelectGalaxy(member.id) }}
                />
              );
            }
            const group = galaxyAssociations.find(({ id }) => id === clusterId);
            return (
              group && (
                <RegionGroupModel
                  key={group.id}
                  members={group.members}
                  position={position}
                  radius={preset * 0.026}
                  target={{ key: group.id, name: group.name, select: () => onSelectCluster(group.id) }}
                />
              )
            );
          })}
        </>
      ) : (
        <>
          <CosmicLandmarkPreview position={ORIGIN} color="#ffd195" style="cluster" index={0} referenceDepth={preset} target={{ key: 'inner', name: innerName, select: () => onStepIn() }} />
          {landmarks.map((object, index) => (
            <CosmicLandmarkPreview
              key={object.id}
              position={object.position}
              color={object.color}
              style={object.kind === 'quasar' && object.visibleJet ? 'jet' : landmarkStyles[object.kind]}
              index={index + 1}
              referenceDepth={preset}
              time={accretionPlaybackTime}
              target={{ key: object.id, name: object.name, select: () => onSelectDistantObject(object.id) }}
            />
          ))}
        </>
      )}
      {!association && (
        <GalacticMarker name={flowRegion ? `${catalogText(milkyWay.name)} · ${catalogText(innerName)}` : innerName} priority={2} color="#ffd195" labelOffset={-0.92} onSelect={() => onStepIn()} />
      )}
      {markers.map(
        ({ name, position, color, galaxyId, clusterId, galaxy }, index) =>
          (!association?.volumeMembers || galaxy?.morphology) && (
            <MapMarker
              key={typeof name === 'string' ? name : name.key}
              name={name}
              position={position}
              origin={mapCenter}
              color={color}
              opacity={0.35}
              offset={index % 2 ? -0.85 : 0.95}
              priority={clusterId ? 2 : 0}
              onSelect={clusterId ? () => onSelectCluster(clusterId) : galaxyId ? () => onSelectGalaxy(galaxyId) : undefined}
            />
          ),
      )}
      {!region &&
        landmarks.map(({ id, name, color, position }, index) => (
          <MapMarker
            key={id}
            name={name}
            position={position}
            origin={ORIGIN}
            color={color}
            opacity={id === focus ? 0.75 : 0.22}
            offset={index % 2 ? -0.85 : 0.95}
            priority={id === focus ? 3 : 0}
            onSelect={() => onSelectDistantObject(id)}
          />
        ))}
      <OrbitControls
        makeDefault
        ref={controls}
        target={orbitTarget}
        enablePan={false}
        minDistance={association ? gridRadius * 0.06 : entryLimit * 0.55}
        maxDistance={outerLimit ? outerLimit * 1.16 : RADIUS * Math.max(7, (3 * height) / Math.max(width, 1))}
        onStart={() => {
          initialDistance.current = controls.current?.getDistance() ?? 0;
        }}
        onEnd={() => {
          const orbit = controls.current;
          if (!orbit) return;
          const radius = orbit.getDistance();
          updateSurvey(camera, radius / preset);
          const handoff = {
            distanceAu: (radius * KM_PER_MAP_UNIT) / KM_PER_AU,
            direction: direction.subVectors(orbit.object.position, orbit.target).normalize().toArray(),
          };
          if (outerLimit && zoomedOut(initialDistance.current, radius) && radius >= outerLimit) onStepOut(handoff);
          else if (focusedLandmark && zoomedIn(initialDistance.current, radius) && radius <= landmarkReturnDistance * 0.5) onSelectDistantObject(focusedLandmark.id);
          else if (!association && zoomedIn(initialDistance.current, radius) && radius <= entryLimit && orbit.target.length() < entryLimit * 2) onStepIn(handoff);
        }}
      />
    </>
  );
}

function DistantGalaxyModel({
  object,
  observationFeature,
  onExit,
  clusterLayer,
  reportDistance,
}: {
  object: Exclude<DistantObject, { kind: 'quasar' }>;
  observationFeature?: ObservationFeature;
  onExit: () => void;
  clusterLayer: ClusterLayer;
  reportDistance: ReportDistanceScale;
}) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const initialDistance = useRef(0);
  const volume = 'observationModel' in object ? object.observationModel : undefined;
  const volumeShape = volume?.shape;
  const texture = useSurfaceMap(volume?.file);
  useFrame(({ camera, size }) => {
    const scale = object.observationScale;
    const distance = controls.current?.getDistance();
    if (!scale || !distance) return;
    const kmPerWorldUnit = (scale.lightYears * KM_PER_LIGHT_YEAR) / (scale.spanInModelRadii * DISTANT_VOLUME_RADIUS);
    reportDistance(kmPerPixel(camera, size.height, distance, kmPerWorldUnit));
  });
  const stars = useMemo(() => {
    if (volumeShape || object.kind === 'galaxy-cluster') return undefined;
    const count = 4000;
    const positions = new Float32Array(count * 3);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const height = 1 - (2 * (i + 0.5)) / count;
      const angle = i * goldenAngle;
      const radius = 4 * ((((i * 1543) % count) + 0.5) / count) ** 1.7;
      const horizontal = radius * Math.sqrt(1 - height ** 2);
      positions.set([horizontal * Math.cos(angle), radius * height * 0.58, horizontal * Math.sin(angle) * 0.76], i * 3);
    }
    return positions;
  }, [volumeShape, object.kind]);

  return (
    <>
      {object.kind === 'galaxy-cluster' &&
        (object.clusterModel === 'bullet' ? <BulletCluster layer={clusterLayer} annotations={object.comparisonImage?.annotations} /> : <SurveyCluster profile={object.clusterModel} />)}
      {stars ? (
        <points rotation={[0.14, 0.28, -0.24]}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[stars, 3]} />
          </bufferGeometry>
          <pointsMaterial color={object.color} size={0.043} transparent opacity={0.38} depthWrite={false} blending={AdditiveBlending} />
        </points>
      ) : (
        volumeShape && <NebulaVolume texture={texture} radius={DISTANT_VOLUME_RADIUS} shape={volumeShape} annotation={volume?.annotations?.find(({ feature }) => feature === observationFeature)} />
      )}
      {volumeShape === 'dusty-pair' && <WebbDiffraction />}
      <OrbitControls
        makeDefault
        ref={controls}
        enablePan={false}
        minDistance={3.8}
        maxDistance={30}
        onStart={() => {
          initialDistance.current = controls.current?.getDistance() ?? 0;
        }}
        onEnd={() => {
          const distance = controls.current?.getDistance() ?? 0;
          if (zoomedOut(initialDistance.current, distance) && distance >= 25) onExit();
        }}
      />
    </>
  );
}

export default function UniverseScene(props: Props) {
  const { t, catalogText } = useLanguage();
  const { object, onExitDistantObject } = props;
  const exit = () => {
    if (object) onExitDistantObject(object.id);
  };
  const position: [number, number, number] =
    object && 'observationModel' in object
      ? volumeCamera[object.observationModel.shape]
      : object?.kind === 'galaxy-cluster'
        ? object.clusterModel === 'pandora'
          ? [0.36, 0.46, 15.8]
          : [0, 0, 9.1]
        : object
          ? [5, 5.6, 13]
          : [0, 0, RADIUS * 2.65];
  return (
    <CanvasBoundary>
      <Canvas
        camera={{ position, fov: 45, near: object ? 0.04 : 0.006, far: object ? 160 : RADIUS * 10 }}
        dpr={[1, 1.5]}
        role="group"
        aria-label={object ? t('canvas.namedObjectModel', [catalogText(object.name)]) : t('canvas.namedMap', [catalogText(props.association?.name ?? props.region?.name ?? observableUniverse.name)])}
      >
        <KeyboardOrbitControls />
        {object && ('observationModel' in object || object.comparisonImage) && <ObservationFieldFraming />}
        <ObservationViewReset revision={props.observationViewRevision} />
        {object?.kind === 'quasar' ? (
          <AccretionModel object={object} showCounterjet={props.showCounterjet} onExit={exit} time={props.accretionPlaybackTime} />
        ) : object ? (
          <>
            {object.kind !== 'galaxy-cluster' && <CosmicBackground />}
            <DistantGalaxyModel key={object.id} object={object} onExit={exit} observationFeature={props.observationFeature} clusterLayer={props.clusterLayer} reportDistance={props.reportDistance} />
          </>
        ) : (
          <GalacticLabelLayer>
            {props.region && <CosmicBackground />}
            <MapSelection key={props.association?.id ?? props.region?.id ?? props.focus ?? 'universe'}>
              <UniverseMap {...props} />
            </MapSelection>
          </GalacticLabelLayer>
        )}
      </Canvas>
    </CanvasBoundary>
  );
}
