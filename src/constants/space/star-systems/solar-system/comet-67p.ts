import { message } from '@/i18n/messages';
import type { Body } from '../../types';

const epoch = 2_457_305.5;
const periodDays = 2353.076067903661;
const node = 50.13557377155012;
const perihelion = node + 12.79824970228189;

export const comet67p: Body = {
  id: 'comet-67p',
  name: message('catalog.comet-67p.name'),
  aliases: ['67P', 'Churyumov-Gerasimenko', 'Rosetta comet'],
  kind: 'small-body',
  parent: 'sun',
  spinDays: 12.4 / 24,
  tilt: 0,
  displayRadius: 0.12,
  appearance: 'rock',
  colors: ['#333035', '#746b68', '#b1a5a0'],
  cometActivity: { fadeStartAu: 1.25, fadeEndAu: 3.2 },
  orbit: {
    axisAu: 3.462249490129549,
    eccentricity: 0.6409081308996354,
    inclination: 7.040294937543767,
    ascendingNode: node,
    perihelionLongitude: perihelion,
    meanLongitude: perihelion + 8.859927425218402 - ((epoch - 2_451_545) * 360) / periodDays,
    periodDays,
  },
  shapeModel: '/models/star-systems/solar/small-bodies/comet-67p/rosetta.glb',
  shapeModelExposure: 1.5,
  note: message('catalog.comet-67p.note'),
  sources: [
    { label: 'NASA PDS / ESA PSA · Rosetta shape archive', href: 'https://data.nasa.gov/dataset/shape-models-of-67p-churyumov-gerasimenko-v2-0-10b1a' },
    { label: 'ESA / Rosetta · 67P nucleus and rotation', href: 'https://blogs.esa.int/rosetta/2014/10/03/measuring-comet-67pc-g/' },
    { label: 'JPL Small-Body Database · 67P', href: 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=67P' },
  ],
};
