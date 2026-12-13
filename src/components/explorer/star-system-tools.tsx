import { useId, useMemo, useState } from 'react';
import type { StarSystem } from '@/constants/space';
import { useLanguage } from '@/i18n/language';
import { LIGHT_YEARS_PER_KPC } from '@/constants/space/units';
import { GALAXY_NEIGHBOR_RADIUS_KPC, nearbyPositions, type SystemDistance } from '../utils/nearby-positions';
import { Sources } from '../details';
import styles from './star-system-tools.module.scss';

function systemStats(system: StarSystem) {
  const planets = system.bodies.filter(({ kind }) => kind === 'planet');
  const outerOrbit = Math.max(0, ...planets.map(({ orbit }) => orbit?.axisAu ?? 0));
  return { stars: system.bodies.filter(({ kind }) => kind === 'star').length, planets: planets.length, outerOrbit };
}

export function StarSystemTools({
  anchor,
  active,
  systems,
  open,
  clustered,
  distancePair,
  onToggle,
  onShowAll,
  onDistanceChange,
  onSelect,
}: {
  anchor: StarSystem;
  active: StarSystem;
  systems: readonly StarSystem[];
  open: boolean;
  clustered: boolean;
  distancePair?: SystemDistance;
  onToggle: () => void;
  onShowAll: () => void;
  onDistanceChange: (pair?: SystemDistance) => void;
  onSelect: (system: StarSystem, bodyId?: string) => void;
}) {
  const { t, catalogText, number } = useLanguage();
  const id = useId();
  const [referenceId, setReferenceId] = useState(anchor.id);
  const [comparisonId, setComparisonId] = useState(() => (active.id === anchor.id ? systems.find((system) => system.id !== anchor.id && system.neighborhood)?.id : active.id));
  const positions = useMemo(() => nearbyPositions(systems), [systems]);
  const reference = positions.find(({ system }) => system.id === (clustered ? anchor.id : referenceId)) ?? positions[0];
  const neighbors = useMemo(
    () =>
      reference
        ? positions
            .filter((item) => item !== reference)
            .map(({ system, position }) => ({ system, distance: position.distanceTo(reference.position) }))
            .sort((a, b) => a.distance - b.distance)
        : [],
    [positions, reference],
  );
  const visibleNeighbors = clustered ? neighbors.filter(({ distance }) => distance <= GALAXY_NEIGHBOR_RADIUS_KPC * LIGHT_YEARS_PER_KPC) : neighbors;
  const selected = neighbors.find(({ system }) => system.id === distancePair?.to);
  const alternatives = positions.filter(({ system }) => system.id !== anchor.id);
  const comparison = alternatives.find(({ system }) => system.id === comparisonId)?.system ?? alternatives[0]?.system;
  if (!reference || !comparison) return null;

  const solar = systemStats(anchor);
  const other = systemStats(comparison);
  return (
    <div className={styles.tools}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        {t('systems.tools')}
      </button>
      {open && (
        <section id={id} className={styles.panel} aria-label={t('systems.tools')}>
          <h2>{t(clustered ? 'systems.clusterMembers' : 'systems.nearby')}</h2>
          {clustered && (
            <button type="button" onClick={onShowAll}>
              {t('systems.showAll')}
            </button>
          )}
          <label>
            {t('systems.reference')}
            <select
              value={reference.system.id}
              onChange={(event) => {
                const next = positions.find(({ system }) => system.id === event.target.value);
                if (!next) return;
                setReferenceId(next.system.id);
                if (clustered) onShowAll();
                const destination = positions.find(({ system }) => system.id === selected?.system.id);
                onDistanceChange(destination && next !== destination ? { from: next.system.id, to: destination.system.id, lightYears: next.position.distanceTo(destination.position) } : undefined);
              }}
            >
              {positions.map(({ system }) => (
                <option key={system.id} value={system.id}>
                  {catalogText(system.name)}
                </option>
              ))}
            </select>
          </label>
          <p>{t('systems.distanceNote')}</p>
          <ol className={styles.neighbors} aria-label={t(clustered ? 'systems.clusterMembers' : 'systems.nearby')}>
            {visibleNeighbors.map(({ system, distance }) => (
              <li key={system.id}>
                <button type="button" aria-pressed={system.id === distancePair?.to} onClick={() => onDistanceChange({ from: reference.system.id, to: system.id, lightYears: distance })}>
                  <span>{catalogText(system.name)}</span>
                  <span>{t('systems.lightYears', [number(distance, 2)])}</span>
                </button>
              </li>
            ))}
          </ol>
          {selected && (
            <>
              <details className={styles.sources}>
                <summary>{t('systems.distanceSources')}</summary>
                <ul>
                  {[reference.system, selected.system].map((item) => (
                    <li key={item.id}>
                      <strong>{catalogText(item.name)}</strong>
                      <div>{item.neighborhood ? <Sources sources={[item.neighborhood.source]} /> : t(item.id === anchor.id ? 'systems.coordinateOrigin' : 'systems.unavailable')}</div>
                    </li>
                  ))}
                </ul>
              </details>
              <div className={styles.actions}>
                <button type="button" onClick={() => onSelect(selected.system)}>
                  {t('systems.openSelected', [catalogText(selected.system.name)])}
                </button>
                <button type="button" onClick={() => onDistanceChange()}>
                  {t('systems.clearDistance')}
                </button>
              </div>
            </>
          )}
          <h2>{t('systems.compare')}</h2>
          <label>
            {t('systems.comparisonTarget')}
            <select value={comparison.id} onChange={(event) => setComparisonId(event.target.value)}>
              {alternatives.map(({ system }) => (
                <option key={system.id} value={system.id}>
                  {catalogText(system.name)}
                </option>
              ))}
            </select>
          </label>
          <table>
            <thead>
              <tr>
                <td />
                <th scope="col">{catalogText(anchor.name)}</th>
                <th scope="col">{catalogText(comparison.name)}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t('systems.starCount')}</th>
                <td>{number(solar.stars, 0)}</td>
                <td>{number(other.stars, 0)}</td>
              </tr>
              <tr>
                <th scope="row">{t('systems.planetCount')}</th>
                <td>{number(solar.planets, 0)}</td>
                <td>{number(other.planets, 0)}</td>
              </tr>
              <tr>
                <th scope="row">{t('systems.outerOrbit')}</th>
                <td>{solar.outerOrbit ? t('systems.au', [number(solar.outerOrbit, 3)]) : t('systems.unavailable')}</td>
                <td>{other.outerOrbit ? t('systems.au', [number(other.outerOrbit, 3)]) : t('systems.unavailable')}</td>
              </tr>
            </tbody>
          </table>
          <OrbitComparison first={anchor} second={comparison} maxAu={Math.max(solar.outerOrbit, other.outerOrbit)} onSelect={onSelect} />
        </section>
      )}
    </div>
  );
}

function OrbitComparison({ first, second, maxAu, onSelect }: { first: StarSystem; second: StarSystem; maxAu: number; onSelect: (system: StarSystem, bodyId: string) => void }) {
  const { t, catalogText, number } = useLanguage();
  const [selectedPlanet, setSelectedPlanet] = useState<string>();
  const [scale, setScale] = useState<'log' | 'linear'>('log');
  const lanes = [first, second].map((system) => ({
    system,
    planets: system.bodies.flatMap((body) => (body.kind === 'planet' && body.orbit && body.orbit.axisAu > 0 ? [{ body, au: body.orbit.axisAu }] : [])),
  }));
  const selectedLane = lanes.find(({ planets }) => planets.some(({ body }) => body.id === selectedPlanet));
  const selected = selectedLane?.planets.find(({ body }) => body.id === selectedPlanet);
  const minAu = Math.min(...lanes.flatMap(({ planets }) => planets.map(({ au }) => au)));
  if (!(maxAu > 0)) return null;
  const logMin = 10 ** Math.floor(Math.log10(minAu) - 0.001);
  const logMax = 10 ** Math.ceil(Math.log10(maxAu) + 0.001);
  const left = 8;
  const width = 284;
  const x = (au: number) => left + width * (scale === 'linear' ? au / maxAu : Math.log(au / logMin) / Math.log(logMax / logMin));
  const ticks = scale === 'linear' ? [0, maxAu / 2, maxAu] : Array.from({ length: Math.round(Math.log10(logMax / logMin)) + 1 }, (_, i) => logMin * 10 ** i);
  return (
    <figure className={styles.orbits}>
      <figcaption>{t('systems.orbitChart')}</figcaption>
      <label>
        {t('systems.axisScale')}
        <select value={scale} onChange={(event) => setScale(event.target.value === 'linear' ? 'linear' : 'log')}>
          <option value="log">{t('systems.logScale')}</option>
          <option value="linear">{t('systems.linearScale')}</option>
        </select>
      </label>
      <svg viewBox="0 0 300 76" role="group" aria-label={t('systems.orbitChartDescription', [catalogText(first.name), catalogText(second.name)])}>
        {ticks.map((value, index) => (
          <g key={value} transform={`translate(${x(value)} 0)`}>
            <line y1="7" y2="54" stroke="#929db4" opacity=".55" />
            <text y="68" textAnchor={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'} fill="currentColor" fontSize="9">
              {number(value, 5)}
            </text>
          </g>
        ))}
        {lanes.map(({ system, planets }, index) => (
          <g key={system.id} transform={`translate(0 ${index === 0 ? 20 : 43})`}>
            <line x1={left} x2={left + width} stroke="#929db4" />
            {planets.map(({ body, au }) => (
              <g
                key={body.id}
                transform={`translate(${x(au)} 0)`}
                role="button"
                tabIndex={0}
                aria-pressed={selectedPlanet === body.id}
                aria-label={t('systems.selectOrbit', [catalogText(body.name), number(au, 5)])}
                className={styles.orbitPoint}
                onClick={() => setSelectedPlanet(body.id)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  setSelectedPlanet(body.id);
                }}
              >
                <circle r="6" fill="transparent" />
                <circle r={selectedPlanet === body.id ? 5 : 3.8} fill={body.colors[2]} stroke={selectedPlanet === body.id ? '#fff' : '#111722'} />
                <title>
                  {catalogText(body.name)} · {t('systems.au', [number(au, 5)])}
                </title>
              </g>
            ))}
          </g>
        ))}
      </svg>
      <p>{t('systems.orbitOrder', [catalogText(first.name), catalogText(second.name)])}</p>
      {selected && selectedLane && (
        <div className={styles.orbitSelection} aria-live="polite">
          <strong>
            {catalogText(selected.body.name)} · {t('systems.au', [number(selected.au, 5)])}
          </strong>
          <div>
            {t('systems.orbitSources')} {selected.body.sources.length ? <Sources sources={selected.body.sources} /> : t('systems.unavailable')}
          </div>
          <button type="button" onClick={() => onSelect(selectedLane.system, selected.body.id)}>
            {t('systems.openSelected', [catalogText(selected.body.name)])}
          </button>
        </div>
      )}
      <details>
        <summary>{t('systems.orbitValues')}</summary>
        {lanes.map(({ system, planets }) => (
          <div key={system.id}>
            <strong>{catalogText(system.name)}</strong>
            {planets.length ? (
              <ul>
                {planets.map(({ body, au }) => (
                  <li key={body.id}>
                    <button type="button" aria-pressed={selectedPlanet === body.id} onClick={() => setSelectedPlanet(body.id)}>
                      {catalogText(body.name)} · {t('systems.au', [number(au, 5)])}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t('systems.unavailable')}</p>
            )}
          </div>
        ))}
      </details>
    </figure>
  );
}
