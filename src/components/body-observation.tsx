import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import type { OrbitElements, SystemObservation } from '@/constants/space';
import { useLanguage } from '@/i18n/language';
import { J2000_UTC_MS, MS_PER_DAY } from './utils/orbit';
import type { SkyEventClock } from './sky-events';
import styles from './explore.module.scss';

export function CometApsides({ orbit, clock }: { orbit: OrbitElements; clock: SkyEventClock }) {
  const { t, number, locale } = useLanguage();
  const [jump, setJump] = useState<{ kind: 'perihelion' | 'aphelion'; time: number }>();
  const points = [
    { kind: 'perihelion', distance: orbit.axisAu * (1 - orbit.eccentricity), fraction: 0 },
    { kind: 'aphelion', distance: orbit.axisAu * (1 + orbit.eccentricity), fraction: 0.5 },
  ] as const;
  function go(point: (typeof points)[number]) {
    const perihelionDays = ((orbit.perihelionLongitude - orbit.meanLongitude) / 360) * orbit.periodDays;
    const nowDays = (clock.readMs() - J2000_UTC_MS) / MS_PER_DAY;
    const cycle = Math.floor((nowDays - perihelionDays) / orbit.periodDays + 1e-8);
    const time = Math.round(J2000_UTC_MS + (perihelionDays + (cycle + point.fraction) * orbit.periodDays) * MS_PER_DAY);
    setJump({ kind: point.kind, time });
    clock.onJumpDate(time);
  }
  return (
    <section className={styles.observationComparison} aria-label={t('comet.orbitPoints')}>
      <strong>{t('comet.orbitPoints')}</strong>
      <div className={styles.observationChoices}>
        {points.map((point) => (
          <button key={point.kind} type="button" onClick={() => go(point)}>
            {t(`comet.${point.kind}`)} · {number(point.distance, 2)} AU
          </button>
        ))}
      </div>
      <p>{t('comet.orbitModelNote')}</p>
      {jump && (
        <p role="status">
          {t(`comet.${jump.kind}`)} · {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(jump.time)} UTC
        </p>
      )}
    </section>
  );
}

export function BodyObservation({ observation }: { observation: SystemObservation }) {
  const { t, number, catalogText } = useLanguage();
  const [selected, setSelected] = useState<number>();
  const { spectrum } = observation;
  const band = selected === undefined ? undefined : spectrum?.bands[selected];
  const photo = <Image unoptimized src={observation.file} alt={catalogText(observation.alt)} width={observation.width} height={observation.height} />;
  return (
    <figure className={styles.systemObservation}>
      {spectrum ? (
        <>
          <div className={styles.annotatedObservation}>
            {photo}
            {spectrum.bands.map(({ label, position: [x, y] }, index) => (
              <button
                key={index}
                type="button"
                className={styles.observationPin}
                style={{ left: `${x * 100}%`, top: `${y * 100}%`, '--feature-color': '#9addff' } as CSSProperties}
                aria-label={catalogText(label)}
                aria-pressed={selected === index}
                onClick={() => setSelected(index)}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <div className={styles.observationChoices}>
            {spectrum.bands.map(({ wavelengthMicrons }, index) => (
              <button key={wavelengthMicrons} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
                {number(wavelengthMicrons, 2)} μm
              </button>
            ))}
          </div>
          {band && <p role="status">{t('spectrum.bandReading', [catalogText(band.label), number(band.wavelengthMicrons, 2), catalogText(spectrum.instrument)])}</p>}
        </>
      ) : (
        <a href={observation.source.href}>{photo}</a>
      )}
      <figcaption>
        {catalogText(observation.caption)}
        {spectrum && (
          <>
            {' '}
            <a href={observation.source.href}>{t('spectrum.original')}</a>
          </>
        )}
      </figcaption>
    </figure>
  );
}
