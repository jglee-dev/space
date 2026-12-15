import { message } from '@/i18n/messages';
import type { StarSystem } from '../../types';

const archive = { label: 'NASA Exoplanet Archive · WASP-107', href: 'https://exoplanetarchive.ipac.caltech.edu/overview/WASP-107' };
const orbitStudy = { label: 'Piaulet et al. · WASP-107 system', href: 'https://doi.org/10.3847/1538-3881/abcd3c' };
const spectrum = {
  label: 'NASA, ESA, CSA, STScI · Webb NIRSpec',
  href: 'https://science.nasa.gov/asset/webb/warm-gas-giant-exoplanet-wasp-107-b-transmission-spectrum-nirspec/',
};

export const wasp107: StarSystem = {
  id: 'wasp-107',
  name: 'WASP-107',
  aliases: ['WASP 107', 'WASP107'],
  summary: message('catalog.wasp-107.summary'),
  overviewDistance: 66,
  neighborhood: { distanceLightYears: 211, rightAscension: 188.3868505, declination: -10.1461738, source: archive },
  bodies: [
    { id: 'wasp-107-star', name: 'WASP-107', kind: 'star', parent: null, displayRadius: 0.28, tilt: 0, colors: ['#944322', '#ffaa6a', '#ffe0a5'], sources: [archive] },
    {
      id: 'wasp-107-b',
      name: 'WASP-107 b',
      aliases: ['WASP107b', 'WASP-107b'],
      kind: 'planet',
      parent: 'wasp-107-star',
      radiusKm: 67_200,
      tilt: 0,
      displayRadius: 0.064,
      appearance: 'bands',
      colors: ['#49353a', '#b48b80', '#f1d1c3'],
      cloudBands: [107, 5.4, 0.55, 0.33],
      orbit: { axisAu: 0.0553, periodDays: 5.7214875, eccentricity: 0.06, inclination: 0, ascendingNode: 0, perihelionLongitude: 0, meanLongitude: 0 },
      note: message('catalog.wasp-107.b.note'),
      observation: {
        file: '/textures/star-systems/wasp-107/nirspec.webp',
        width: 1600,
        height: 1023,
        alt: message('catalog.wasp-107.b.alt'),
        caption: message('catalog.wasp-107.b.caption'),
        source: spectrum,
        spectrum: {
          instrument: 'JWST NIRSpec',
          bands: [
            { label: message('spectrum.waterAndCarbonDioxide'), wavelengthMicrons: 2.75, position: [0.106, 0.4] },
            { label: message('spectrum.methane'), wavelengthMicrons: 3.3, position: [0.289, 0.54] },
            { label: message('spectrum.sulfurDioxide'), wavelengthMicrons: 4, position: [0.518, 0.49] },
            { label: message('spectrum.carbonDioxide'), wavelengthMicrons: 4.3, position: [0.615, 0.38] },
            { label: message('spectrum.carbonMonoxide'), wavelengthMicrons: 4.75, position: [0.763, 0.51] },
          ],
        },
      },
      sources: [archive, orbitStudy],
    },
    {
      id: 'wasp-107-c',
      name: 'WASP-107 c',
      aliases: ['WASP107c', 'WASP-107c'],
      kind: 'planet',
      parent: 'wasp-107-star',
      tilt: 0,
      displayRadius: 0.058,
      appearance: 'bands',
      colors: ['#363850', '#737b9c', '#b4bdd6'],
      orbit: { axisAu: 1.83, periodDays: 1088, eccentricity: 0.28, inclination: 0, ascendingNode: 0, perihelionLongitude: 0, meanLongitude: 145 },
      note: message('catalog.wasp-107.c.note'),
      sources: [archive, orbitStudy],
    },
  ],
  sources: [archive, orbitStudy],
};
