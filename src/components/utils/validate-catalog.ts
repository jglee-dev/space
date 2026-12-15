import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { neighborhoodPath, readExplorerQuery } from './paths';
import { createSearchCatalog, searchCatalog } from './catalog-search';
import { regionMarkers } from './cluster-markers';
import { languages, translate, type Locale } from '@/i18n/messages';
import {
  distantObjects,
  featuredObjects,
  galaxies,
  galaxyAssociations,
  localGroup,
  localGalaxyPhotometry,
  milkyWay,
  observableUniverse,
  superclusters,
  systems,
  type ObservationAnnotation,
} from '@/constants/space';

function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Catalog: ${message}`);
}

function checkReference(field: string, id: string | undefined, knownIds: ReadonlySet<string>) {
  requireValue(id === undefined || knownIds.has(id), `${field}: unknown ID ${id}`);
}

function checkObservationAnnotations(id: string, annotations: readonly ObservationAnnotation[]) {
  const features = new Set(annotations.map(({ feature }) => feature));
  requireValue(features.size === annotations.length, `${id}: duplicate observation annotation`);
  requireValue(
    annotations.every(({ position }) => position.every((coordinate) => Number.isFinite(coordinate) && coordinate >= 0 && coordinate <= 1)),
    `${id}: invalid observation annotation position`,
  );
}

function checkRelationships() {
  const galaxyIds = new Set(galaxies.map(({ id }) => id));
  const regionIds = new Set(superclusters.map(({ id }) => id));
  const objectIds = new Set(featuredObjects.map(({ id }) => id));
  requireValue(objectIds.size === featuredObjects.length, 'duplicate featured object id');

  requireValue(galaxyIds.size === galaxies.length, 'duplicate galaxy id');
  const systemIds = new Set(systems.map(({ id }) => id));
  requireValue(systemIds.size === systems.length, 'duplicate system id');
  checkReference(`${milkyWay.id}.systemId`, milkyWay.systemId, systemIds);

  for (const system of systems) {
    checkReference(`${system.id}.galaxyId`, system.galaxyId, galaxyIds);
    // 우리은하 계는 이웃 지도(neighborhood, 기준 계는 예외)에, 다른 은하의 계는 은하 지도 마커(galaxyMarkerKpc)에 놓여야 찾아 들어갈 수 있다.
    const external = (system.galaxyId ?? milkyWay.id) !== milkyWay.id;
    requireValue(external ? system.galaxyMarkerKpc && !system.neighborhood : system.neighborhood || system.id === milkyWay.systemId, `${system.id}: not placed on any map`);

    if (system.protoplanetaryDisk) {
      const { bands } = system.protoplanetaryDisk;
      requireValue(
        bands.length > 0 && bands.every(({ radiusAu, widthAu, opacity }) => Number.isFinite(radiusAu) && radiusAu > 0 && Number.isFinite(widthAu) && widthAu > 0 && opacity > 0 && opacity <= 1),
        `${system.id}: invalid disk bands`,
      );
    }
    if (system.observation) {
      const { file, width, height } = system.observation;
      requireValue(/^\/textures\/.*\.webp$/.test(file) && Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0, `${system.id}: invalid observation image`);
    }

    // 날짜 이동은 정렬된 목록에서 다음 현상을 찾는다.
    system.events?.forEach((event, index, events) => {
      const ms = Date.parse(event.instant);
      requireValue(/Z$/.test(event.instant) && Number.isFinite(ms) && (index === 0 || Date.parse(events[index - 1].instant) <= ms), `${system.id}.events[${index}]: invalid or unsorted instant`);
      requireValue(
        system.bodies.some((body) => body.id === event.bodyId),
        `${system.id}.events[${index}]: unknown body ${event.bodyId}`,
      );
    });

    // Orbit calculations visit bodies in catalog order and expect each parent to be available first.
    const seen = new Set<string>();
    for (const body of system.bodies) {
      const location = `${system.id}.${body.id}`;
      requireValue(!seen.has(body.id), `${location}: duplicate body id`);
      if (body.parent === null) {
        requireValue(body.kind === 'star' || (body.kind === 'planet' && body.orbit), `${location}: invalid root body`);
      } else {
        requireValue(seen.has(body.parent), `${location}: parent ${body.parent} is missing or listed later`);
        requireValue(Boolean(body.orbit) !== Boolean(body.trajectory), `${location}: needs exactly one of orbit or trajectory`);
      }
      if (body.trajectory) {
        const { samples } = body.trajectory;
        requireValue(
          samples.length >= 2 && samples.every((sample, index) => sample.every(Number.isFinite) && (index === 0 || samples[index - 1][0] < sample[0])),
          `${location}: trajectory needs 2+ finite samples in time order`,
        );
      }
      if (body.observation) {
        const { file, width, height } = body.observation;
        requireValue(/^\/textures\/.*\.webp$/.test(file) && Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0, `${location}: invalid observation image`);
        const spectrum = body.observation.spectrum;
        if (spectrum)
          requireValue(
            spectrum.bands.length > 0 &&
              spectrum.bands.every(
                ({ wavelengthMicrons, position }, index, bands) =>
                  Number.isFinite(wavelengthMicrons) &&
                  wavelengthMicrons > (bands[index - 1]?.wavelengthMicrons ?? 0) &&
                  position.every((coordinate) => Number.isFinite(coordinate) && coordinate >= 0 && coordinate <= 1),
              ),
            `${location}: invalid spectrum bands`,
          );
      }
      if (body.cometActivity) {
        const { fadeStartAu, fadeEndAu } = body.cometActivity;
        requireValue(
          body.kind === 'small-body' && body.orbit && Number.isFinite(fadeStartAu) && Number.isFinite(fadeEndAu) && fadeStartAu > 0 && fadeEndAu > fadeStartAu,
          `${location}: invalid comet activity`,
        );
      }
      if (body.shapeModelExposure !== undefined) {
        requireValue(body.shapeModel && Number.isFinite(body.shapeModelExposure) && body.shapeModelExposure > 0, `${location}: shapeModelExposure needs a model and a positive exposure`);
      }
      if (body.shapeModelPointing) {
        const { axis, target } = body.shapeModelPointing;
        // 장면은 bodies 순서대로 위치를 갱신하므로 겨눌 천체가 먼저 나와야 한다.
        requireValue(body.shapeModel && Math.hypot(...axis) > 0 && seen.has(target), `${location}: shapeModelPointing needs a shapeModel, a non-zero axis and an earlier target body`);
      }
      // 궤도 계산(orbit.ts)이 타원 궤도만 다룬다 — e ≥ 1 이면 NaN 위치가 된다.
      if (body.orbit) requireValue(body.orbit.eccentricity >= 0 && body.orbit.eccentricity < 1 && body.orbit.axisAu > 0 && body.orbit.periodDays > 0, `${location}: invalid orbit elements`);
      seen.add(body.id);
    }
  }

  for (const galaxy of galaxies) {
    checkReference(`${galaxy.id}.parentGalaxyId`, galaxy.parentGalaxyId, galaxyIds);
    checkReference(`${galaxy.id}.superclusterId`, galaxy.superclusterId, regionIds);
  }
  for (const object of featuredObjects) {
    if (object.observationImage?.annotations) {
      const { annotations, shape } = object.observationImage;
      checkObservationAnnotations(object.id, annotations);
      requireValue(
        annotations.every(
          ({ feature }) =>
            (shape === 'crab' && feature === 'filaments') ||
            (shape === 'crab-pulsar-wind' && (feature === 'wind-rings' || feature === 'polar-jets')) ||
            (shape === 'tilted-nebula-rings' && (feature === 'upper-dust-ring' || feature === 'lower-dust-ring')),
        ),
        `${object.id}: unsupported volume annotation`,
      );
    }
    checkReference(`${object.id}.galaxyId`, object.galaxyId, galaxyIds);
    checkReference(`${object.id}.parentObjectId`, object.parentObjectId, objectIds);
  }
  for (const object of distantObjects) {
    if ('observationModel' in object && object.observationModel.annotations) {
      const { annotations, shape } = object.observationModel;
      checkObservationAnnotations(object.id, annotations);
      requireValue(
        annotations.every(
          ({ feature }) => (shape === 'cartwheel' && feature === 'collision-ring') || (shape === 'tidal-tail-pair' && (feature === 'upper-tidal-tail' || feature === 'lower-tidal-tail')),
        ),
        `${object.id}: unsupported distant volume annotation`,
      );
    }
    if (!object.comparisonImage) continue;
    const { annotations } = object.comparisonImage;
    checkObservationAnnotations(object.id, annotations);
    requireValue(
      object.kind === 'galaxy-cluster' && object.clusterModel === 'bullet' && annotations.every(({ feature }) => feature === 'gas' || feature === 'mass'),
      `${object.id}: unsupported cluster annotation`,
    );
  }
  for (const galaxy of localGroup.galaxies) {
    requireValue(galaxies.includes(galaxy), `${galaxy.id}: local group galaxy missing from galaxies`);
    const photometry = localGalaxyPhotometry(galaxy.id);
    requireValue(
      photometry && Number.isFinite(photometry.absoluteV) && (photometry.apparentV === undefined || Number.isFinite(photometry.apparentV)),
      `${galaxy.id}: invalid Local Group V magnitudes`,
    );
  }
  for (const { id, members } of galaxyAssociations) {
    for (const member of members) requireValue(member.superclusterId === undefined, `${id}.${member.id}: association members must not set superclusterId`);
  }
}

function checkCoordinates(name: string, rightAscension: number, declination: number) {
  requireValue(rightAscension >= 0 && rightAscension < 360, `${name} has invalid right ascension`);
  requireValue(declination >= -90 && declination <= 90, `${name} has invalid declination`);
}

function checkText(value: unknown, location: string) {
  // 텍스처 경로 오타는 런타임에 조용히 절차적 모양으로 대체되고, 모델 경로 오타는 장면 전체를 오류 화면으로 바꾸므로 빌드에서 막는다.
  // turbopackIgnore: 빌드 시 검사일 뿐이라 public/ 전체를 서버 트레이스에 넣지 않는다.
  if (typeof value === 'string' && /^\/(textures|models)\//.test(value))
    requireValue(existsSync(join(/* turbopackIgnore: true */ process.cwd(), 'public', value)), `${location}: missing file ${value}`);
  if (typeof value !== 'object' || value === null) return;
  if ('key' in value && 'values' in value && typeof value.key === 'string' && Array.isArray(value.values)) {
    const args = value.values;
    for (const [locale, { messages }] of Object.entries(languages)) {
      const text = (messages as Record<string, string>)[value.key];
      requireValue(text?.trim(), `${location}: missing ${locale} message ${value.key}`);
      requireValue(
        [...text.matchAll(/\{(\d+)\}/g)].every(([, id]) => Number(id) < args.length),
        `${location}: missing arguments for ${value.key}`,
      );
    }
    return;
  }
  if ('href' in value) {
    const href = value.href;
    requireValue(typeof href === 'string' && /^https?:\/\//.test(href) && URL.canParse(href), `${location}: invalid source URL`);
  }
  for (const [key, child] of Object.entries(value)) checkText(child, `${location}.${key}`);
}

export function validateCatalog() {
  checkRelationships();

  const dictionaries = Object.entries(languages);
  const reference = dictionaries[0][1].messages;
  const placeholders = (text: string) => [...new Set([...text.matchAll(/\{\d+\}/g)].map(([token]) => token))].sort().join(',');
  for (const [locale, { messages }] of dictionaries) {
    const dictionary: Record<string, string> = messages;
    requireValue(Object.keys(dictionary).length === Object.keys(reference).length, `${locale}: dictionary key count differs`);
    for (const [key, text] of Object.entries(reference)) {
      requireValue(dictionary[key]?.trim(), `${locale}: missing translation ${key}`);
      requireValue(placeholders(dictionary[key]) === placeholders(text), `${locale}: interpolation differs for ${key}`);
    }
  }

  for (const galaxy of galaxies) {
    requireValue(galaxy.sources.length > 0 && Number.isFinite(galaxy.distanceKpc) && galaxy.distanceKpc >= 0, `${galaxy.id}: invalid distance or missing sources`);
    if (galaxy.distanceKpc > 0) requireValue(galaxy.skyPosition, `${galaxy.id}: missing sky position`);
    if (galaxy.skyPosition) checkCoordinates(galaxy.id, galaxy.skyPosition.rightAscension, galaxy.skyPosition.declination);
  }
  for (const object of [...featuredObjects, ...distantObjects]) {
    checkCoordinates(object.id, object.rightAscension, object.declination);
    requireValue(object.sources.length > 0, `${object.id}: missing sources`);
    requireValue(
      'distanceLightYears' in object ? Number.isFinite(object.distanceLightYears) && object.distanceLightYears > 0 : Number.isFinite(object.redshift) && object.redshift > 0,
      `${object.id}: missing positive distance or redshift`,
    );
  }
  requireValue(new Set(galaxyAssociations.map(({ id }) => id)).size === galaxyAssociations.length, 'duplicate association id');
  for (const group of galaxyAssociations) {
    const region = superclusters.find(({ id }) => id === group.mapRegionId);
    requireValue(region && regionMarkers(region).some(({ clusterId }) => clusterId === group.id), `${group.id}: no marker in its parent map`);
    requireValue(group.gridRadiusMly > 0 && group.members.length > 1 && group.members.every((member) => member.skyPosition && member.distanceKpc > 0), `${group.id}: invalid scale or members`);
  }
  checkText({ galaxyAssociations, galaxies, systems, featuredObjects, distantObjects, superclusters, localGroup, observableUniverse }, 'data');

  for (const region of superclusters) {
    for (const id of Object.values(region.flowAnchors ?? {}))
      requireValue(
        regionMarkers(region).some(({ clusterId }) => clusterId === id),
        `${region.id}.flowAnchors: ${id} is not on the map`,
      );
  }

  const search = createSearchCatalog(systems);
  requireValue(new Set(search.map(({ path }) => path)).size === search.length, 'duplicate search destinations');
  // 모든 항목은 두 언어 이름과 별칭으로 실제 검색 결과(상위 12개)에 나와야 한다. 자기 이름은 늘 정확 일치라, 걸리는 건 검색어가 안 되는 이름·별칭(기호뿐)과
  // 13개 이상이 똑같이 쓰는 이름·별칭이다 — 몇 항목 사이의 이름 충돌이나 남의 검색을 가로채는 흔한 별칭은 막지 않는다.
  for (const entry of search) {
    for (const query of [...Object.keys(languages).map((locale) => translate(locale as Locale, entry.name)), ...entry.aliases])
      requireValue(
        searchCatalog(search, query).some(({ path }) => path === entry.path),
        `search "${query}" misses ${entry.path}`,
      );
  }
  for (const { path } of search) {
    const url = new URL(path, 'https://catalog.invalid');
    const [, segment, id] = url.pathname.split('/');
    const { target, system: systemId, view, cluster } = readExplorerQuery(url.searchParams);
    if (segment === 'galaxies') {
      const galaxy = galaxies.find((item) => item.id === id);
      requireValue(galaxy, `bad search destination ${path}`);
      if (systemId) {
        const system = systems.find((item) => item.id === systemId && (item.galaxyId ?? milkyWay.id) === id);
        requireValue(system && (!target || system.bodies.some((body) => body.id === target)), `bad system destination ${path}`);
        requireValue((view !== 'oort' || system.oortCloud) && (view !== 'outer' || system.outerRegion), `bad system view ${path}`);
      } else if (view === 'object') {
        requireValue(
          featuredObjects.some((item) => item.id === target && (item.galaxyId ?? milkyWay.id) === id),
          `bad featured destination ${path}`,
        );
      } else if (target) {
        requireValue(id === milkyWay.id && target === milkyWay.center.id, `bad galactic target ${path}`);
      }
    } else if (segment === 'superclusters') {
      requireValue(
        superclusters.some((item) => item.id === id),
        `bad region destination ${path}`,
      );
      if (view === 'cluster')
        requireValue(
          galaxyAssociations.some((item) => item.id === cluster && item.mapRegionId === id),
          `bad association destination ${path}`,
        );
    } else if (segment === 'universe') {
      requireValue(!target || distantObjects.some((item) => item.id === target), `bad distant destination ${path}`);
    } else {
      requireValue(segment === 'local-group' || path === neighborhoodPath(), `unknown search destination ${path}`);
    }
  }
}
