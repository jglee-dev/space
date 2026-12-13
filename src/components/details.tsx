import Image from 'next/image';
import type { CatalogText, MessageKey } from '@/i18n/messages';
import { useLanguage } from '@/i18n/language';
import {
  type Supercluster,
  observableUniverse,
  type DistantObject,
  type FeaturedObject,
  galaxyAssociations,
  featuredObjects,
  localGroup,
  localGalaxyPhotometry,
  milkyWay,
  type Body,
  type Galaxy,
  type GalaxyAssociation,
  type OortCloud,
  type ObservationStatus,
  type ObservationAnnotation,
  type ObservationFeature,
  type Source,
  type StarSystem,
} from '@/constants/space';
import { cosmologicalDistances } from './utils/cosmology';
import { createDistanceStore, useDistance, type DistanceStore } from './utils/distance-store';

const emptyDistanceStore = createDistanceStore();
import type { CSSProperties, ReactNode } from 'react';
import { KM_PER_AU, SOLAR_RADIUS_KM, LIGHT_YEARS_PER_KPC } from '@/constants/space/units';
import { formatLightYearDistance } from './utils/distance-scale';
import { bodySize, distantKindLabel, formatAxis, formatDuration, formatPeriod, formatSpin, kindLabel, starlightSeconds } from './utils/format';
import type { Target } from './scenes/system-scene';
import { SizeComparison } from './size-comparison';
import { SkyEvents, type SkyEventClock } from './sky-events';
import styles from './explore.module.scss';

/** 항성이 둘 이상이면 행성의 모항성 링크·항성의 행성 목록을 보여준다. */
export function isMultiStar(system: StarSystem) {
  return system.bodies.filter((body) => body.kind === 'star').length > 1;
}

export function Sources({ sources }: { sources: readonly Source[] }) {
  const { catalogText } = useLanguage();
  return sources.map((source, index) => (
    <span key={source.href}>
      {index > 0 && ' · '}
      <a href={source.href}>{catalogText(source.label)}</a>
    </span>
  ));
}

function DataRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function ObservationRow({ status }: { status: ObservationStatus }) {
  const { t } = useLanguage();
  return <DataRow label={t('details.observationStatus')}>{t(status === 'observed' ? 'details.observed' : 'details.candidate')}</DataRow>;
}

function ModelNotes({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className={styles.modelNotes}>
      <h3>{t('details.modelScale')}</h3>
      <p>{children}</p>
    </div>
  );
}

function DetailSources({ sources }: { sources: readonly Source[] }) {
  const { t } = useLanguage();
  const unique = [...new Map(sources.map((source) => [source.href, source])).values()];
  if (!unique.length) return null;
  return (
    <div className={styles.detailSources}>
      <h3>{t('details.sources')}</h3>
      <Sources sources={unique} />
    </div>
  );
}

export function BodyTooltip({ body, x, y, distanceFrom }: { body: Body; x: number; y: number; distanceFrom?: { store: DistanceStore; origin: Body } }) {
  const { t, catalogText, number } = useLanguage();
  const size = bodySize(body, t, number);
  const au = useDistance(distanceFrom?.store ?? emptyDistanceStore, distanceFrom?.origin.id ?? '', body.id);
  return (
    <aside className={styles.bodyTooltip} data-distance={au !== undefined} style={{ '--pointer-x': `${x}px`, '--pointer-y': `${y}px` } as CSSProperties} aria-hidden="true">
      <strong>{catalogText(body.name)}</strong>
      {body.stellar && (
        <span>
          {catalogText(body.stellar.evolutionaryStage)} · {catalogText(body.stellar.spectralType)}
        </span>
      )}
      {size && (
        <span>
          {size.label} {size.value}
        </span>
      )}
      {body.orbit && <span>{t('details.orbitValue', [formatPeriod(body, t, number)])}</span>}
      {/* 탐사선은 자전하지 않고 자세를 제어한다. */}
      {body.kind !== 'spacecraft' && <span>{t('details.rotationValue', [formatSpin(body, t, number, catalogText)])}</span>}
      {distanceFrom && au !== undefined && <BodyDistance origin={distanceFrom.origin} au={au} />}
    </aside>
  );
}

/** 거리 비교: 대상을 고르고 첫 측정이 오기 전에는 안내 문구. */
export function ComparisonDistance({ store, origin, destination }: { store: DistanceStore; origin: Body; destination: Body | undefined }) {
  const { t, catalogText } = useLanguage();
  const au = useDistance(store, origin.id, destination?.id ?? null);
  return destination && au !== undefined ? (
    <div className={styles.distanceReadout}>
      <strong>{catalogText(destination.name)}</strong>
      <BodyDistance origin={origin} au={au} />
    </div>
  ) : (
    <p className={styles.hint}>{t('details.pickDistanceTarget')}</p>
  );
}

function BodyDistance({ origin, au }: { origin: Body; au: number }) {
  const { t, catalogText, number } = useLanguage();
  return (
    <span className={styles.hoverDistance}>
      <span>{t('details.hoverDistanceFrom', [catalogText(origin.name)])}</span>
      <strong>{t('details.hoverDistanceKm', [number(au * KM_PER_AU, 0)])}</strong>
      {au >= 0.01 && <span>{number(au, 3)} AU</span>}
    </span>
  );
}

function DetailPanel({ name, onClose, children }: { name: CatalogText; onClose: () => void; children: ReactNode }) {
  const { t, catalogText } = useLanguage();

  return (
    <section className={styles.details} aria-labelledby="body-name">
      <div className={styles.detailsHeading}>
        <h2 id="body-name">{catalogText(name)}</h2>
        <button type="button" className={styles.closeDetails} aria-label={t('details.close')} onClick={onClose}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {children}
    </section>
  );
}

export function BodyDetails({ system, body, onSelect, onClose }: { system: StarSystem; body: Body; onSelect: (target: Target) => void; onClose: () => void }) {
  const { t, catalogText, number, measurement } = useLanguage();
  const parent = system.bodies.find((other) => other.id === body.parent);
  const starlight = body.kind === 'star' ? null : starlightSeconds(system, body);
  const children = system.bodies.filter((other) => other.parent === body.id && (other.kind === 'moon' || isMultiStar(system)));
  const systemDistance = system.neighborhood;
  const size = bodySize(body, t, number);
  const irradiance = parent?.stellar && body.orbit ? parent.stellar.luminosityWatts / (4 * Math.PI * (body.orbit.axisAu * KM_PER_AU * 1000) ** 2) : null;

  return (
    <DetailPanel name={catalogText(body.name)} onClose={onClose}>
      <dl>
        {size && (
          <div>
            <dt>{size.label}</dt>
            <dd>{size.value}</dd>
          </div>
        )}
        {body.mass && (
          <div>
            <dt>{t('details.mass')}</dt>
            <dd>{catalogText(body.mass)}</dd>
          </div>
        )}
        {body.orbit && (
          <div>
            <dt>{t('details.orbitalPeriod')}</dt>
            <dd>{formatPeriod(body, t, number)}</dd>
          </div>
        )}
        {body.kind !== 'spacecraft' && (
          <div>
            <dt>{t('details.rotationPeriod')}</dt>
            <dd>{formatSpin(body, t, number, catalogText)}</dd>
          </div>
        )}
        {body.orbit && (
          <>
            <DataRow label={t('details.orbitReference')}>{parent ? catalogText(parent.name) : t('details.binaryBarycenter')}</DataRow>
            <DataRow label={t('details.semimajorAxis')}>{formatAxis(body, parent, number)}</DataRow>
          </>
        )}
        {starlight !== null && (
          <div title={t('details.starlightTimeHint')}>
            <dt>{t('details.starlightTime')}</dt>
            <dd>{formatDuration(starlight, t, number)}</dd>
          </div>
        )}
        {systemDistance && <DataRow label={t('details.systemDistance')}>{t('units.approxLightYears', [number(systemDistance.distanceLightYears, 2)])}</DataRow>}
        {irradiance !== null && (
          <div title={t('details.irradianceAtSemimajorAxis')}>
            <dt>{t('details.stellarIrradiance')}</dt>
            <dd>{number(irradiance, irradiance < 10 ? 1 : 0)} W/m²</dd>
          </div>
        )}
        {body.stellar && (
          <>
            <div>
              <dt>{t('details.evolutionStage')}</dt>
              <dd>{catalogText(body.stellar.evolutionaryStage)}</dd>
            </div>
            <div>
              <dt>{t('details.spectralType')}</dt>
              <dd>{catalogText(body.stellar.spectralType)}</dd>
            </div>
            <div>
              <dt>{t('details.effectiveTemperature')}</dt>
              <dd>{number(body.stellar.temperatureK, 0)} K</dd>
            </div>
            <div>
              <dt>{t('details.luminosity')}</dt>
              <dd>
                <RadiantPower watts={body.stellar.luminosityWatts} />
              </dd>
            </div>
          </>
        )}
        {body.galacticOrbit && (
          <div>
            <dt>{t('details.galacticOrbitalPeriod')}</dt>
            <dd>{t('units.approxYears', [measurement(body.galacticOrbit.periodYears)])}</dd>
          </div>
        )}
      </dl>
      {parent && (parent.kind !== 'star' || isMultiStar(system)) && (
        <p>
          {catalogText(kindLabel[parent.kind])}{' '}
          <button type="button" onClick={() => onSelect(parent.id)}>
            {catalogText(parent.name)}
          </button>
        </p>
      )}
      {children.length > 0 && (
        <p>
          {body.kind === 'star' ? t('details.orbitingPlanets') : t('details.catalogedMoons')}{' '}
          {children.map((child) => (
            <button key={child.id} type="button" onClick={() => onSelect(child.id)}>
              {catalogText(child.name)}
            </button>
          ))}
        </p>
      )}
      {body.note && <p>{catalogText(body.note)}</p>}
      {body.observation && (
        <figure className={styles.systemObservation}>
          <a href={body.observation.source.href}>
            <Image unoptimized src={body.observation.file} alt={catalogText(body.observation.alt)} width={body.observation.width} height={body.observation.height} />
          </a>
          <figcaption>{catalogText(body.observation.caption)}</figcaption>
        </figure>
      )}
      <SizeComparison systemId={system.id} body={body} />
      <ModelNotes>{t('details.systemModelScale')}</ModelNotes>
      <DetailSources sources={[...body.sources, ...(systemDistance ? [systemDistance.source] : []), ...(body.observation ? [body.observation.source] : [])]} />
    </DetailPanel>
  );
}

function RadiantPower({ watts }: { watts: number }) {
  const [coefficient, exponent] = watts.toExponential(3).split('e');
  return (
    <>
      {Number(coefficient)} × 10<sup>{Number(exponent)}</sup> W
    </>
  );
}

export function BlackHoleDetails({
  showPolarization,
  onPolarizationChange,
  onClose,
  onResetObservationView,
}: {
  showPolarization: boolean;
  onPolarizationChange: (visible: boolean) => void;
  onClose: () => void;
  onResetObservationView: () => void;
}) {
  const { t, catalogText, number, measurement } = useLanguage();
  const center = milkyWay.center;
  return (
    <DetailPanel name={catalogText(center.name)} onClose={onClose}>
      <dl>
        <div>
          <dt>{t('details.type')}</dt>
          <dd>{t('details.supermassiveBlackHole')}</dd>
        </div>
        <div>
          <dt>{t('details.distanceFromSolarSystem')}</dt>
          <dd>{t('units.approxLightYears', [number(center.distanceLightYears, 0)])}</dd>
        </div>
        <div>
          <dt>{t('details.mass')}</dt>
          <dd>{t('details.solarMasses', [measurement(center.massSolar)])}</dd>
        </div>
        <div>
          <dt>{t('details.emissionRingDiameter')}</dt>
          <dd>{t('units.approxMicroarcseconds', [center.shadowDiameterMicroarcseconds])}</dd>
        </div>
      </dl>
      <label className={styles.counterjetToggle}>
        <input type="checkbox" checked={showPolarization} onChange={(event) => onPolarizationChange(event.currentTarget.checked)} />
        {t('details.ehtPolarizationToggle')}
      </label>
      {center.observationMaps && (
        <ObservationComparison file={showPolarization ? center.observationMaps.polarization : center.observationMaps.intensity} name={center.name} onReset={onResetObservationView} schematic />
      )}
      <ModelNotes>
        {t(showPolarization ? 'details.ehtPolarizationImage' : 'details.ehtIntensityImage')} {t('details.blackHoleShadow')} {t('details.blackHoleFlow')} {t('details.blackHoleFlares')}{' '}
        {t('details.blackHoleLensing')} {t('details.unscaledModel')}
      </ModelNotes>
      <DetailSources sources={center.sources} />
    </DetailPanel>
  );
}

export function GalaxyDetails({ systems }: { systems: readonly StarSystem[] }) {
  const { t, catalogText } = useLanguage();
  const modeled = systems.filter(({ galacticPath }) => galacticPath);
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{catalogText(milkyWay.name)}</h2>
      <ModelNotes>
        {catalogText(milkyWay.summary)} {milkyWay.notes.map(catalogText).join(' ')}
        {modeled.length > 0 && ` ${t('details.modeledOrbits', [modeled.map(({ name }) => catalogText(name)).join(' · ')])}`}
      </ModelNotes>
      <DetailSources
        sources={[
          ...milkyWay.sources,
          ...systems.flatMap(({ bodies }) => bodies.flatMap(({ galacticOrbit }) => (galacticOrbit ? [galacticOrbit.source] : []))),
          ...systems.flatMap(({ galacticPath }) => (galacticPath ? [galacticPath.source] : [])),
        ]}
      />
    </section>
  );
}

export function OortCloudDetails({ cloud }: { cloud: OortCloud }) {
  const { t, number } = useLanguage();
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{t('navigation.oortCloud')}</h2>
      <dl>
        <div>
          <dt>{t('details.innerBoundary')}</dt>
          <dd>{cloud.innerEdgeAu.map((edge) => number(edge, 0)).join('–')} AU</dd>
        </div>
        <div>
          <dt>{t('details.outerBoundary')}</dt>
          <dd>{cloud.outerEdgeAu.map((edge) => number(edge, 0)).join('–')} AU</dd>
        </div>
      </dl>
      <ModelNotes>{t('details.oortCloudModel')}</ModelNotes>
      <DetailSources sources={[cloud.source]} />
    </section>
  );
}

export function OuterRegionDetails({ system, distant, onToggle }: { system: StarSystem; distant: boolean; onToggle: () => void }) {
  const { t, catalogText } = useLanguage();
  const region = system.outerRegion!;
  const count = system.bodies.filter((body) => body.region === 'outer').length;
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{distant ? t('navigation.distantOrbits') : catalogText(region.name)}</h2>
      <p>{t('details.outerRegionCount', [count, catalogText(region.beltName), region.beltAu.join('–')])}</p>
      <ModelNotes>{t('details.auScale')}</ModelNotes>
      <p>
        <button type="button" onClick={onToggle}>
          {distant ? t('navigation.zoomTo', [catalogText(region.beltName)]) : t('navigation.viewDistantOrbits')}
        </button>
      </p>
      <DetailSources sources={[region.source]} />
    </section>
  );
}

export function SystemDetails({
  system,
  onSelect,
  eventClock,
  onResetObservationView,
}: {
  system: StarSystem;
  onSelect: (target: Target) => void;
  eventClock: SkyEventClock;
  onResetObservationView: () => void;
}) {
  const { t, catalogText } = useLanguage();
  const planets = system.bodies.filter((body) => body.kind === 'planet');
  const planetCount = planets.length;
  const observation = system.observation;
  return system.summary ? (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{catalogText(system.name)}</h2>
      <p>{catalogText(system.summary)}</p>
      <p>{t('details.starAndExoplanetCounts', [system.bodies.filter((body) => body.kind === 'star').length, planetCount])}</p>
      {observation && (
        <>
          {planetCount > 0 && (
            <div className={styles.observedPlanets} role="group" aria-label={t('details.observedPlanets')}>
              {planets.map((planet) => (
                <button key={planet.id} type="button" onClick={() => onSelect(planet.id)}>
                  {catalogText(planet.name)}
                </button>
              ))}
            </div>
          )}
          <figure className={styles.systemObservation}>
            <a href={observation.source.href}>
              <Image unoptimized src={observation.file} alt={catalogText(observation.alt)} width={observation.width} height={observation.height} />
            </a>
            <figcaption>{catalogText(observation.caption)}</figcaption>
          </figure>
          {system.protoplanetaryDisk && (
            <button type="button" className={styles.observationReset} onClick={onResetObservationView}>
              {t('details.resetDiskComparisonView')}
            </button>
          )}
        </>
      )}
      <ModelNotes>{t('details.auScaleEnlarged')}</ModelNotes>
      <DetailSources sources={observation ? [...system.sources, observation.source] : system.sources} />
    </section>
  ) : (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{t('details.planetCount', [planetCount])}</h2>
      {system.events && <SkyEvents system={system} clock={eventClock} />}
      <ModelNotes>
        {t('details.commonScaleEnlarged')} · {t('details.fixedJ2000')}
      </ModelNotes>
      <DetailSources sources={system.sources} />
    </section>
  );
}

function GalaxyPhotometryRows({ photometry }: { photometry: ReturnType<typeof localGalaxyPhotometry> }) {
  const { t, number } = useLanguage();
  if (!photometry) return null;
  return (
    <>
      <DataRow label={t('details.absoluteVMagnitude')}>{number(photometry.absoluteV, 2)}</DataRow>
      {photometry.apparentV !== undefined && <DataRow label={t('details.apparentVMagnitude')}>{number(photometry.apparentV, 2)}</DataRow>}
    </>
  );
}

export function LocalGroupDetails({ focus }: { focus: Galaxy }) {
  const { t, catalogText } = useLanguage();
  const photometry = localGalaxyPhotometry(focus.id);
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{catalogText(localGroup.name)}</h2>
      <p>{t('navigation.selectOrZoom', [catalogText(focus.name)])}</p>
      {photometry && (
        <dl>
          <GalaxyPhotometryRows photometry={photometry} />
        </dl>
      )}
      <ModelNotes>
        {catalogText(localGroup.summary)} {t('details.localGalaxyBrightness')}
      </ModelNotes>
      <DetailSources sources={[localGroup.source, ...(focus.distanceKpc > 0 ? focus.sources : []), ...(photometry ? [photometry.source] : [])]} />
    </section>
  );
}

export function GalaxySummaryDetails({ galaxy }: { galaxy: Galaxy }) {
  const { t, catalogText, number } = useLanguage();
  const photometry = localGalaxyPhotometry(galaxy.id);
  const distance = galaxy.distanceKpc * LIGHT_YEARS_PER_KPC;
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{catalogText(galaxy.title ?? galaxy.name)}</h2>
      {(distance > 0 || photometry) && (
        <dl>
          {distance > 0 && <DataRow label={t('details.distanceFromSolarSystem')}>{t('units.approxLightYears', [number(Number(distance.toPrecision(3)), 0)])}</DataRow>}
          <GalaxyPhotometryRows photometry={photometry} />
        </dl>
      )}
      <p>{catalogText(galaxy.summary)}</p>
      {galaxy.diskObservation && <p>{t('details.galaxyObservationDisk')}</p>}
      <ModelNotes>{t('details.galaxyModelScale')}</ModelNotes>
      <DetailSources sources={photometry ? [...galaxy.sources, photometry.source] : galaxy.sources} />
    </section>
  );
}

export function NeighborhoodDetails() {
  const { t, catalogText } = useLanguage();
  const { neighborhood } = milkyWay;
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{t('details.starSystemDistances')}</h2>
      <p>{t('navigation.selectStarSystemHint')}</p>
      <ModelNotes>{catalogText(neighborhood.summary)}</ModelNotes>
      <DetailSources sources={[neighborhood.source]} />
    </section>
  );
}

const observationFeatureColors: Record<ObservationFeature, string> = {
  filaments: '#ffae68',
  gas: '#ff8db3',
  mass: '#88aaff',
  'wind-rings': '#dda3ff',
  'polar-jets': '#a9dfff',
  'collision-ring': '#ffae84',
};

function ObservationComparison({
  file,
  name,
  source,
  onReset,
  schematic,
  annotations,
  activeFeature,
  onSelectFeature,
}: {
  file: string;
  name: CatalogText;
  source?: Source;
  onReset: () => void;
  schematic?: boolean;
  annotations?: readonly ObservationAnnotation[];
  activeFeature?: ObservationFeature;
  onSelectFeature?: (feature: ObservationFeature) => void;
}) {
  const { t, catalogText } = useLanguage();
  return (
    <details className={styles.observationComparison}>
      <summary>{t('details.compareObservation')}</summary>
      <figure>
        <div className={annotations?.length ? styles.annotatedObservation : undefined}>
          <Image src={file} alt={t('details.observationPhoto', [catalogText(name)])} width={320} height={240} unoptimized />
          {annotations?.map(({ feature, position: [x, y] }, index) => (
            <button
              key={feature}
              type="button"
              className={styles.observationPin}
              style={{ left: `${x * 100}%`, top: `${y * 100}%`, '--feature-color': observationFeatureColors[feature] } as CSSProperties}
              aria-label={t(`details.observationFeature.${feature}`)}
              title={t(`details.observationFeature.${feature}`)}
              aria-pressed={activeFeature === feature}
              onClick={() => onSelectFeature?.(feature)}
            >
              {index + 1}
            </button>
          ))}
        </div>
        {!!annotations?.length && (
          <ol className={styles.observationLegend}>
            {annotations.map(({ feature }) => (
              <li key={feature}>{t(`details.observationFeature.${feature}`)}</li>
            ))}
          </ol>
        )}
        {activeFeature && <p role="status">{t(`details.observationFeatureNote.${activeFeature}`)}</p>}
        <figcaption>
          {t(schematic ? 'details.schematicObservationNote' : 'details.observationComparisonNote')}
          {source && (
            <>
              {' '}
              <a href={source.href} target="_blank" rel="noreferrer">
                {catalogText(source.label)}
              </a>
            </>
          )}
        </figcaption>
      </figure>
      <button type="button" className={styles.observationReset} onClick={onReset}>
        {t(schematic ? 'details.resetModelView' : 'details.resetObservationView')}
      </button>
    </details>
  );
}

export function FeaturedObjectDetails({
  object,
  compactSeek,
  onCompactSeek,
  onSelectRelated,
  onResetObservationView,
  observationFeature,
  onSelectObservationFeature,
}: {
  object: FeaturedObject;
  compactSeek?: number;
  onCompactSeek?: (phase?: number) => void;
  onSelectRelated: (id: string) => void;
  onResetObservationView: () => void;
  observationFeature?: ObservationFeature;
  onSelectObservationFeature: (feature: ObservationFeature) => void;
}) {
  const { t, catalogText, number, measurement } = useLanguage();
  const radiusRatio = object.radiusSolar ?? (object.radiusKm === undefined ? undefined : object.radiusKm / SOLAR_RADIUS_KM);
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{catalogText(object.name)}</h2>
      <p>{catalogText(object.designation)}</p>
      <dl>
        <ObservationRow status={object.observationStatus} />
        <DataRow label={t(object.distanceAssumed ? 'details.assumedDistance' : 'details.distanceFromSolarSystem')}>{t('units.approxLightYears', [number(object.distanceLightYears, 0)])}</DataRow>
        {object.radiusSolar !== undefined && (
          <DataRow label={t(object.radiusBasis === 'estimate' ? 'details.estimatedRadius' : 'details.radius')}>
            {object.radiusUncertaintySolar === undefined ? number(object.radiusSolar) : `${number(object.radiusSolar)} ± ${number(object.radiusUncertaintySolar)}`} R☉
          </DataRow>
        )}
        {object.radiusKm !== undefined && (
          <DataRow label={t(object.radiusBasis === 'model-assumption' ? 'details.assumedRadius' : object.radiusBasis === 'estimate' ? 'details.estimatedRadius' : 'details.radius')}>
            {number(object.radiusKm, 2)} km
          </DataRow>
        )}
        {object.blackHoleMassSolar !== undefined && (
          <DataRow label={t('details.estimatedBlackHoleMass')}>
            {object.kind === 'x-ray-binary' || object.blackHoleMassSolar < 1e6 ? `${number(object.blackHoleMassSolar, 1)} M☉` : t('details.solarMasses', [measurement(object.blackHoleMassSolar)])}
          </DataRow>
        )}
      </dl>
      <p>{catalogText(object.description)}</p>
      {object.compactModel && onCompactSeek && (
        <>
          <label>
            {t('details.compactPlaybackPosition')}
            <input type="range" min={0} max={100} step={1} value={Math.round((compactSeek ?? 0) * 100)} onChange={(event) => onCompactSeek(event.currentTarget.valueAsNumber / 100)} />
          </label>
          {compactSeek !== undefined && (
            <button type="button" onClick={() => onCompactSeek()}>
              {t('details.compactResume')}
            </button>
          )}
          {object.compactModel.kind === 'merger' && compactSeek !== undefined && <p>{t(compactSeek < 0.63 ? 'details.compactInspiral' : 'details.compactKilonova')}</p>}
          <p>{t('details.compactIllustration')}</p>
        </>
      )}
      {featuredObjects
        .filter((related) => related.id === object.parentObjectId || related.parentObjectId === object.id)
        .map((related) => (
          <button key={related.id} className={styles.observationReset} type="button" onClick={() => onSelectRelated(related.id)}>
            {t('details.viewRelatedObject', [catalogText(related.name)])}
          </button>
        ))}
      {object.accretionDisk?.observationMap && (
        <ObservationComparison file={object.accretionDisk.observationMap} name={object.name} source={object.sources[0]} onReset={onResetObservationView} schematic />
      )}
      {object.observationImage && (
        <ObservationComparison
          file={object.observationImage.file}
          name={object.name}
          source={object.sources[0]}
          onReset={onResetObservationView}
          annotations={object.observationImage.annotations}
          activeFeature={observationFeature}
          onSelectFeature={onSelectObservationFeature}
        />
      )}
      {object.observationImage && (
        <p>
          {t(
            object.observationImage.telescope === 'hubble'
              ? 'details.hubbleObservationVolume'
              : object.observationImage.telescope === 'chandra'
                ? 'details.chandraObservationVolume'
                : object.observationImage.telescope === 'eso'
                  ? 'details.esoObservationVolume'
                  : 'details.nebulaObservationVolume',
          )}
        </p>
      )}
      {radiusRatio !== undefined && (
        <div className={styles.radiusComparison}>
          <h3>{t('details.compareSolarRadius')}</h3>
          <p>
            {object.radiusKm === undefined
              ? t('details.solarRadiusRatio', [number(radiusRatio)])
              : object.radiusBasis === 'estimate'
                ? t('details.compactRadiusRatio', [number(1 / radiusRatio, 0)])
                : t('details.pulsarRadius', [number(object.radiusKm, 0), number(1 / radiusRatio, 0)])}
          </p>
          <div className={styles.radiusAxis} aria-hidden="true">
            <span style={{ left: '60%' }}>{t('details.sun')}</span>
            <i style={{ left: `${((Math.log10(radiusRatio) + 6) / 10) * 100}%`, backgroundColor: object.color }} />
          </div>
          <p>{t('details.logRadiusScale')}</p>
        </div>
      )}
      {object.spinSeconds !== undefined && (
        <p>
          {object.spinSeconds < 1
            ? t('details.rotationMilliseconds', [number(object.spinSeconds * 1000, object.spinSeconds < 0.01 ? 3 : 0)])
            : t('details.rotationSeconds', [number(object.spinSeconds, 3)])}
        </p>
      )}
      {object.variabilityDays !== undefined && <p>{t('details.variabilityPeriod', [number(object.variabilityDays, 0)])}</p>}
      {object.expansionPerYear !== undefined && <p>{t('details.expansionModel', [t(object.kind === 'ring-remnant' ? 'details.centralEjecta' : 'details.nebula')])}</p>}
      {object.kind !== 'x-ray-binary' && (
        <ModelNotes>
          {object.kind === 'black-hole' && !object.compactModel && <>{t('details.blackHoleLensing')} </>}
          {t(
            object.kind === 'open-cluster' || object.kind === 'globular-cluster'
              ? 'details.clusterModelScale'
              : object.extentLightYears > 0 && object.kind !== 'black-hole'
                ? 'details.nebulaModelScale'
                : 'details.unscaledModel',
          )}
        </ModelNotes>
      )}
      <DetailSources sources={object.sources} />
    </section>
  );
}

type ClusterLayer = import('@/constants/space').ClusterLayer;
const clusterLayers = ['galaxies', 'gas', 'mass'] as const satisfies readonly ClusterLayer[];
// 은하단 모형별 설명(bullet 은 층 전환 버튼과 함께 따로) — 모형을 추가하고 여기를 빠뜨리면 typecheck 가 잡는다.
const clusterModelNote = { pandora: 'details.pandoraModel', 'macs-j0416': 'details.macsModel', 'abell-s1063': 'details.macsModel', 'abell-370': 'details.macsModel' } as const satisfies Record<
  Exclude<Extract<DistantObject, { kind: 'galaxy-cluster' }>['clusterModel'], 'bullet'>,
  MessageKey
>;

export function UniverseDetails({
  object,
  observationFeature,
  onSelectObservationFeature,
  onResetObservationView,
  showCounterjet,
  onCounterjetChange,
  clusterLayer,
  onClusterLayerChange,
}: {
  object?: DistantObject;
  observationFeature?: ObservationFeature;
  onSelectObservationFeature: (feature: ObservationFeature) => void;
  onResetObservationView: () => void;
  showCounterjet: boolean;
  onCounterjetChange: (visible: boolean) => void;
  clusterLayer: ClusterLayer;
  onClusterLayerChange: (layer: ClusterLayer) => void;
}) {
  const { t, catalogText, locale, number, measurement } = useLanguage();
  if (!object) {
    return (
      <section className={styles.details} aria-labelledby="body-name">
        <h2 id="body-name">{catalogText(observableUniverse.name)}</h2>
        <p>{t('details.universeRadius')}</p>
        <ModelNotes>
          {t('details.universeLayout')} {t('details.cosmicMapSymbols')}
        </ModelNotes>
        <DetailSources sources={observableUniverse.sources} />
      </section>
    );
  }
  const { comovingLightYears, lookbackYears } = cosmologicalDistances(object.redshift);
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{catalogText(object.name)}</h2>
      <dl>
        <ObservationRow status={object.observationStatus} />
        <div>
          <dt>{t('details.type')}</dt>
          <dd>{t(distantKindLabel[object.kind])}</dd>
        </div>
        <div>
          <dt>{t('details.redshift')}</dt>
          <dd>{object.redshift}</dd>
        </div>
        <div>
          <dt>{t('details.lightTravelTime')}</dt>
          <dd>{t('units.approxYears', [measurement(lookbackYears)])}</dd>
        </div>
        <div>
          <dt>{t('details.comovingDistance')}</dt>
          <dd>{t('units.approxComovingDistance', [measurement(comovingLightYears)])}</dd>
        </div>
        {object.kind === 'quasar' && object.blackHoleMassSolar !== undefined && (
          <div>
            <dt>{t('details.estimatedBlackHoleMass')}</dt>
            <dd>{t('details.solarMasses', [measurement(object.blackHoleMassSolar)])}</dd>
          </div>
        )}
        {object.kind === 'early-galaxy' && (
          <div>
            <dt>{t('details.uvHalfLightRadius')}</dt>
            <dd>{t('units.approxParsecs', [number(object.ultravioletHalfLightRadiusParsecs, 0)])}</dd>
          </div>
        )}
        {object.observationScale && (
          <div>
            <dt>{t(object.observationScale.reference === 'ring' ? 'details.outerRingDiameter' : 'details.observationFieldWidth')}</dt>
            <dd>{formatLightYearDistance(object.observationScale.lightYears, locale, number)}</dd>
          </div>
        )}
      </dl>
      <p>{catalogText(object.summary)}</p>
      {object.comparisonImage && (
        <ObservationComparison
          {...object.comparisonImage}
          name={object.name}
          onReset={onResetObservationView}
          activeFeature={clusterLayer === 'galaxies' ? undefined : clusterLayer}
          onSelectFeature={(feature) => {
            if (feature === 'gas' || feature === 'mass') onClusterLayerChange(feature === clusterLayer ? 'galaxies' : feature);
          }}
        />
      )}
      {object.kind === 'quasar' && object.accretionDisk.jet?.observation && (
        <ObservationComparison {...object.accretionDisk.jet.observation} name={object.name} onReset={onResetObservationView} schematic />
      )}
      {'observationModel' in object && (
        <ObservationComparison
          file={object.observationModel.file}
          annotations={object.observationModel.annotations}
          name={object.name}
          source={object.sources[0]}
          activeFeature={observationFeature}
          onSelectFeature={onSelectObservationFeature}
          onReset={onResetObservationView}
        />
      )}
      {object.kind === 'quasar' && object.visibleJet && (
        <label className={styles.counterjetToggle}>
          <input type="checkbox" checked={showCounterjet} onChange={(event) => onCounterjetChange(event.currentTarget.checked)} />
          {t('details.showCounterjet')}
        </label>
      )}
      {'observationModel' in object && object.observationModel.note && <p>{catalogText(object.observationModel.note)}</p>}
      {object.kind === 'galaxy-cluster' &&
        (object.clusterModel === 'bullet' ? (
          <>
            <p>{t('details.bulletModel')}</p>
            <div className={styles.clusterLayers} role="group" aria-label={t('details.clusterLayers')}>
              {clusterLayers.map((layer) => (
                <button key={layer} type="button" aria-pressed={clusterLayer === layer} onClick={() => onClusterLayerChange(layer)}>
                  {t(`details.clusterLayer.${layer}`)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p>{t(clusterModelNote[object.clusterModel])}</p>
        ))}
      <ModelNotes>
        {object.kind === 'quasar' ? t('details.accretionModel') : t('details.galaxyModel')} {object.kind === 'quasar' && <>{t('details.blackHoleLensing')} </>}
        {t(object.observationScale ? 'details.calibratedGalaxyScale' : 'details.cosmicModelScale')}
      </ModelNotes>
      <DetailSources sources={[...object.sources, observableUniverse.cosmologySource]} />
    </section>
  );
}

export function SuperclusterDetails({
  region,
  association,
  visibleSurveyCount,
  onSelectCluster,
  onSelectGalaxy,
  showFlows,
  onFlowsChange,
}: {
  region: Supercluster;
  association?: GalaxyAssociation;
  visibleSurveyCount?: number;
  onSelectCluster: (id: string) => void;
  onSelectGalaxy: (id: string) => void;
  showFlows: boolean;
  onFlowsChange: (visible: boolean) => void;
}) {
  const { t, catalogText, measurement } = useLanguage();
  if (association) {
    const featured = association.volumeMembers ? association.members.filter(({ morphology }) => morphology) : association.members;
    const survey = association.volumeMembers ? association.members.filter(({ morphology }) => !morphology) : [];
    const memberButtons = (members: typeof association.members) =>
      members.map(({ id, name, title }) => (
        <button type="button" key={id} onClick={() => onSelectGalaxy(id)}>
          {catalogText(title ?? name)}
        </button>
      ));
    return (
      <section className={styles.details} aria-labelledby="body-name">
        <h2 id="body-name">{catalogText(association.name)}</h2>
        {association.summary && <p>{catalogText(association.summary)}</p>}
        <p>{t('details.virgoClusterMembers')}</p>
        <p>{memberButtons(featured)}</p>
        {survey.length > 0 && visibleSurveyCount !== undefined && <p role="status">{t('details.visibleSurveyMembers', [visibleSurveyCount, survey.length])}</p>}
        {survey.length > 0 && (
          <details>
            <summary>
              {t('details.surveyGalaxyMembers')} ({survey.length})
            </summary>
            <p>{memberButtons(survey)}</p>
          </details>
        )}
        <ModelNotes>
          {t('details.virgoClusterScale')} {!association.volumeMembers && t('details.superclusterVolumeModels')}
        </ModelNotes>
        <DetailSources sources={[...association.sources, ...association.members.flatMap(({ sources }) => sources)]} />
      </section>
    );
  }
  return (
    <section className={styles.details} aria-labelledby="body-name">
      <h2 id="body-name">{catalogText(region.name)}</h2>
      <p>{t('details.superclusterSpan', [measurement(region.spanMly * 1e6)])}</p>
      <p>{catalogText(region.summary)}</p>
      {region.flowModel && (
        <label className={styles.counterjetToggle}>
          <input type="checkbox" checked={showFlows} onChange={(event) => onFlowsChange(event.currentTarget.checked)} />
          {t('details.showSuperclusterFlows')}
        </label>
      )}
      <p>
        {galaxyAssociations
          .filter((item) => item.mapRegionId === region.id)
          .map((item) => (
            <button type="button" key={item.id} onClick={() => onSelectCluster(item.id)}>
              {catalogText(item.name)}
            </button>
          ))}
      </p>
      <ModelNotes>
        {t(region.flowModel ? 'details.laniakeaFlowModel' : 'details.superclusterBoundaries')} {t('details.superclusterVolumeModels')}
      </ModelNotes>
      <DetailSources sources={region.sources} />
    </section>
  );
}
