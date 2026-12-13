import { message } from '@/i18n/messages';
import type { StarSystem } from '../../types';

const archive = { label: 'NASA Exoplanet Archive · Fomalhaut', href: 'https://exoplanetarchive.ipac.caltech.edu/overview/Fomalhaut' };
const webb = { label: 'NASA, ESA, CSA, A. Pagan & A. Gáspár · Webb MIRI', href: 'https://esawebb.org/images/weic2312a/' };
const diskStudy = { label: 'Gáspár et al. · Fomalhaut dust belts', href: 'https://doi.org/10.1038/s41550-023-01962-6' };

export const fomalhaut: StarSystem = {
  id: 'fomalhaut',
  name: message('catalog.fomalhaut.name'),
  aliases: ['Fomalhaut', 'Alpha Piscis Austrini', 'HD 216956'],
  overviewDistance: 4400,
  initialView: [0.9, 0.55, 0.45],
  neighborhood: { distanceLightYears: 25.1, rightAscension: 344.4127, declination: -29.62224, source: archive },
  summary: message('catalog.fomalhaut.summary'),
  observation: {
    file: '/textures/star-systems/fomalhaut/webb.webp',
    width: 1600,
    height: 1432,
    alt: message('catalog.fomalhaut.alt'),
    caption: message('catalog.fomalhaut.caption'),
    source: webb,
  },
  protoplanetaryDisk: {
    color: '#ef9c5d',
    bands: [
      { radiusAu: 26, widthAu: 20, opacity: 0.66 },
      { radiusAu: 48, widthAu: 19, opacity: 0.4 },
      { radiusAu: 83, widthAu: 10, opacity: 0.6 },
      { radiusAu: 140, widthAu: 10, opacity: 0.88 },
    ],
  },
  bodies: [
    {
      id: 'fomalhaut-a',
      name: message('catalog.fomalhaut.star'),
      aliases: ['Fomalhaut A', 'HD 216956'],
      kind: 'star',
      parent: null,
      displayRadius: 5.9,
      tilt: 0,
      colors: ['#586eaa', '#b6d1ff', '#eef5ff'],
      sources: [archive],
    },
  ],
  sources: [archive, diskStudy],
};
