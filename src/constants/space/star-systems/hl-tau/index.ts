import { message } from '@/i18n/messages';
import type { StarSystem } from '../../types';
import { LIGHT_YEARS_PER_KPC } from '../../units';

const catalog = { label: 'NASA/JPL · Catalog of Circumstellar Disks', href: 'https://webdisks.jpl.nasa.gov/show.php?id=80' };
const alma = { label: 'ALMA (ESO/NAOJ/NRAO) · HL Tauri', href: 'https://www.eso.org/public/images/eso1436a/' };
const diskStudy = { label: 'ALMA Partnership et al. · HL Tau Table 2', href: 'https://doi.org/10.1088/2041-8205/808/1/l3' };

export const hlTau: StarSystem = {
  id: 'hl-tau',
  name: message('catalog.hl-tau.name'),
  aliases: ['HL Tau', 'HL Tauri', 'HL 타우', '황소자리 HL'],
  overviewDistance: 2500,
  initialView: [0, 1, 1.07],
  neighborhood: {
    distanceLightYears: (140 * LIGHT_YEARS_PER_KPC) / 1000,
    rightAscension: 67.910292,
    declination: 18.232806,
    source: catalog,
  },
  summary: message('catalog.hl-tau.summary'),
  observation: {
    file: '/textures/star-systems/hl-tau/alma.webp',
    width: 1280,
    height: 1280,
    alt: message('catalog.hl-tau.observationAlt'),
    caption: message('catalog.hl-tau.observationCaption'),
    source: alma,
  },
  protoplanetaryDisk: {
    color: '#ec9061',
    bands: [
      { radiusAu: 5, widthAu: 3, opacity: 0.88 },
      { radiusAu: 20.4, widthAu: 4.2, opacity: 0.84 },
      { radiusAu: 38.1, widthAu: 2.6, opacity: 0.64 },
      { radiusAu: 47, widthAu: 2.2, opacity: 0.6 },
      { radiusAu: 55, widthAu: 3.4, opacity: 0.54 },
      { radiusAu: 68.8, widthAu: 2.6, opacity: 0.56 },
      { radiusAu: 81.3, widthAu: 3.6, opacity: 0.47 },
      { radiusAu: 97, widthAu: 5.2, opacity: 0.33 },
    ],
  },
  bodies: [
    {
      id: 'hl-tau-star',
      name: message('catalog.hl-tau.starName'),
      kind: 'star',
      parent: null,
      displayRadius: 4.5,
      tilt: 0,
      colors: ['#6e3625', '#f1a671', '#ffe0ba'],
      sources: [catalog],
    },
  ],
  sources: [catalog, diskStudy],
};
