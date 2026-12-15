import type { ClusterLayer, ObservationFeature } from '@/constants/space';
import {
  BlackHoleDetails,
  BodyDetails,
  FeaturedObjectDetails,
  GalaxyDetails,
  GalaxySummaryDetails,
  LocalGroupDetails,
  NeighborhoodDetails,
  OortCloudDetails,
  OuterRegionDetails,
  SuperclusterDetails,
  SystemDetails,
  UniverseDetails,
} from '../details';
import type { SkyEventClock } from '../sky-events';
import type { Target } from '../scenes/system-scene';
import type { ZoomScale } from '../utils/zoom';
import type { ExplorerViewState, RecordedView, SystemNavigation } from './view-state';

/** 지금 보는 화면에 맞는 정보 패널 내용. */
export function DetailsPanel({
  view,
  compactSeek,
  onCompactSeek,
  visibleSurveyCount,
  nav,
  scale,
  recenter,
  layers,
  onResetObservationView,
  onSelectFeaturedObject,
  observationFeature,
  onSelectObservationFeature,
  onClose,
  onNavigate,
  onSelectCluster,
  onSelectGalaxy,
  eventClock,
}: {
  view: ExplorerViewState;
  compactSeek?: number;
  onCompactSeek: (phase?: number) => void;
  visibleSurveyCount?: number;
  nav: SystemNavigation;
  scale: ZoomScale;
  recenter: number;
  layers: {
    showFlows: boolean;
    onFlowsChange: (show: boolean) => void;
    showCounterjet: boolean;
    onCounterjetChange: (show: boolean) => void;
    clusterLayer: ClusterLayer;
    onClusterLayerChange: (layer: ClusterLayer) => void;
    showPolarization: boolean;
    onPolarizationChange: (show: boolean) => void;
  };
  onResetObservationView: () => void;
  onSelectFeaturedObject: (id: string) => void;
  observationFeature?: ObservationFeature;
  onSelectObservationFeature: (feature: ObservationFeature) => void;
  onClose: () => void;
  onNavigate: (next: Target, nextOverview?: RecordedView) => void;
  onSelectCluster: (id: string) => void;
  onSelectGalaxy: (id: string) => void;
  eventClock: SkyEventClock;
}) {
  const {
    region,
    association,
    universeView,
    distantObject,
    featuredObject,
    groupView,
    activeGalaxy,
    extraView,
    neighborhoodView,
    focusBlackHole,
    body,
    galaxyView,
    target,
    system,
    galaxySystems,
    cloud,
    outerRegion,
  } = view;
  const { oortView } = nav;
  if (region)
    return (
      <SuperclusterDetails
        region={region}
        association={association}
        visibleSurveyCount={visibleSurveyCount}
        onSelectCluster={onSelectCluster}
        onSelectGalaxy={onSelectGalaxy}
        showFlows={layers.showFlows}
        onFlowsChange={layers.onFlowsChange}
      />
    );
  if (universeView)
    return (
      <UniverseDetails
        object={distantObject}
        observationFeature={observationFeature}
        onSelectObservationFeature={onSelectObservationFeature}
        onResetObservationView={onResetObservationView}
        showCounterjet={layers.showCounterjet}
        onCounterjetChange={layers.onCounterjetChange}
        clusterLayer={layers.clusterLayer}
        onClusterLayerChange={layers.onClusterLayerChange}
      />
    );
  if (featuredObject)
    return (
      <FeaturedObjectDetails
        object={featuredObject}
        compactSeek={compactSeek}
        onCompactSeek={onCompactSeek}
        onSelectRelated={onSelectFeaturedObject}
        onResetObservationView={onResetObservationView}
        observationFeature={observationFeature}
        onSelectObservationFeature={onSelectObservationFeature}
      />
    );
  if (groupView) return <LocalGroupDetails focus={activeGalaxy} />;
  if (extraView) return <GalaxySummaryDetails galaxy={activeGalaxy} />;
  if (neighborhoodView) return <NeighborhoodDetails />;
  if (focusBlackHole)
    return (
      <BlackHoleDetails
        key={recenter}
        onClose={onClose}
        onResetObservationView={onResetObservationView}
        showPolarization={layers.showPolarization}
        onPolarizationChange={layers.onPolarizationChange}
      />
    );
  if (body && !oortView && (galaxyView || target !== null))
    return <BodyDetails key={`${body.id}:${recenter}`} system={system} body={body} onSelect={onNavigate} onClose={onClose} eventClock={eventClock} />;
  if (galaxyView) return <GalaxyDetails systems={galaxySystems} />;
  if (oortView && cloud) return <OortCloudDetails cloud={cloud} />;
  if ((scale === 'outer' || scale === 'distant') && outerRegion)
    return <OuterRegionDetails system={system} distant={scale === 'distant'} onToggle={() => onNavigate(null, scale === 'distant' ? 'outer' : 'distant')} />;
  return <SystemDetails system={system} onSelect={onNavigate} eventClock={eventClock} onResetObservationView={onResetObservationView} />;
}
