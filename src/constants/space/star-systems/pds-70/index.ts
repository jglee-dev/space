import { message } from '@/i18n/messages';
import type { Body, StarSystem } from '../../types';
import { DAYS_PER_YEAR, LIGHT_YEARS_PER_KPC, SOLAR_LUMINOSITY_W, SOLAR_RADIUS_KM, SOLAR_TEMPERATURE_K } from '../../units';

const archive = { label: 'NASA Exoplanet Archive · PDS 70', href: 'https://exoplanetarchive.ipac.caltech.edu/overview/PDS%2070' };
const webb = {
  label: 'NASA Webb · Blakely et al. · Webb/ALMA composite',
  href: 'https://science.nasa.gov/blogs/webb/2026/08/04/webb-unravels-small-cosmic-details-with-interferometry-observing-mode/',
};
const diskStudy = { label: 'Keppler et al. · ALMA outer dust ring', href: 'https://doi.org/10.1051/0004-6361/201935034' };
const innerDiskStudy = { label: 'ALMA · Benisty et al.', href: 'https://www.almaobservatory.org/wp-content/uploads/2021/07/eso2111a.pdf' };
const starRadiusSolar = 1.06;
const temperatureK = 4226;

const planets: Body[] = [
  { letter: 'b', axisAu: 20.8, phase: 210, colors: ['#502925', '#b66846', '#efaa77'] },
  { letter: 'c', axisAu: 34.3, phase: 48, colors: ['#3e2831', '#9f6363', '#dfaa93'] },
].map(({ letter, axisAu, phase, colors }, index) => ({
  id: `pds-70-${letter}`,
  name: `PDS 70 ${letter}`,
  kind: 'planet',
  parent: 'pds-70-star',
  displayRadius: 2.5,
  tilt: 0,
  colors: colors as [string, string, string],
  appearance: 'bands',
  cloudBands: [270 + index, 12, 6, 0.58],
  orbit: {
    axisAu,
    eccentricity: 0,
    inclination: 0,
    ascendingNode: 0,
    perihelionLongitude: 0,
    meanLongitude: phase,
    periodDays: DAYS_PER_YEAR * Math.sqrt(axisAu ** 3 / 0.76),
  },
  note: message('catalog.pds-70.planetNote'),
  sources: [archive, webb],
}));

export const pds70: StarSystem = {
  id: 'pds-70',
  name: 'PDS 70',
  aliases: ['PDS70', '피디에스 70'],
  overviewDistance: 2200,
  initialView: [0.18, 1, 0.86],
  neighborhood: {
    distanceLightYears: (113.064 * LIGHT_YEARS_PER_KPC) / 1000,
    rightAscension: 212.042125,
    declination: -41.398042,
    source: archive,
  },
  summary: message('catalog.pds-70.summary'),
  observation: {
    file: '/textures/star-systems/pds-70/webb-alma.webp',
    width: 1200,
    height: 1199,
    alt: message('catalog.pds-70.observationAlt'),
    caption: message('catalog.pds-70.observationCaption'),
    source: webb,
  },
  protoplanetaryDisk: {
    color: '#dca775',
    bands: [
      { radiusAu: 8, widthAu: 4, opacity: 0.52 },
      { radiusAu: 74, widthAu: 8, opacity: 0.86 },
    ],
  },
  bodies: [
    {
      id: 'pds-70-star',
      name: message('catalog.pds-70.starName'),
      kind: 'star',
      parent: null,
      radiusKm: Math.round(starRadiusSolar * SOLAR_RADIUS_KM),
      displayRadius: 5,
      tilt: 0,
      colors: ['#824436', '#ffc49b', '#ffdebc'],
      stellar: {
        evolutionaryStage: message('catalog.protoplanetary.youngStar'),
        spectralType: 'K7',
        temperatureK,
        luminosityWatts: SOLAR_LUMINOSITY_W * starRadiusSolar ** 2 * (temperatureK / SOLAR_TEMPERATURE_K) ** 4,
        emissionColor: '#ffaf75',
      },
      sources: [archive],
    },
    ...planets,
  ],
  sources: [archive, diskStudy, innerDiskStudy],
};
