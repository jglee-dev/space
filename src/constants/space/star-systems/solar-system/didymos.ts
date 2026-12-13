import { message } from '@/i18n/messages';
import type { Body } from '../../types';
import { KM_PER_AU } from '../../units';

const dart = { label: 'NASA · Didymos & Dimorphos', href: 'https://science.nasa.gov/solar-system/asteroids/didymos/' };
const shapes = { label: 'NASA PDS · DART derived shape models', href: 'https://doi.org/10.26007/96fn-p578' };
const orbitalStudy = { label: 'Naidu et al. · Post-impact orbit', href: 'https://doi.org/10.3847/PSJ/ad12cf' };
const epoch = 2_461_200.5;
const periodDays = 769.0235207660371;
const node = 72.9858236207145;
const perihelion = node + 319.5807001349104;

export const didymos: Body = {
  id: 'didymos',
  name: message('catalog.didymos.name'),
  aliases: ['Didymos', '65803', '1996 GT'],
  kind: 'small-body',
  parent: 'sun',
  radiusKm: 0.39,
  spinDays: 2.26 / 24,
  tilt: 0,
  displayRadius: 0.12,
  appearance: 'rock',
  colors: ['#403934', '#716156', '#b7a596'],
  orbit: {
    axisAu: 1.642709608529702,
    eccentricity: 0.3831233242624545,
    inclination: 3.413876519313629,
    ascendingNode: node,
    perihelionLongitude: perihelion,
    meanLongitude: perihelion + 260.8612886320632 - ((epoch - 2_451_545) * 360) / periodDays,
    periodDays,
  },
  shapeModel: '/models/star-systems/solar/small-bodies/didymos/dart-pds.glb',
  note: message('catalog.didymos.note'),
  sources: [dart, shapes, { label: 'JPL Small-Body Database · 65803 Didymos', href: 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=65803' }],
};

export const dimorphos: Body = {
  id: 'dimorphos',
  name: message('catalog.dimorphos.name'),
  aliases: ['Dimorphos', 'Didymos I', 'Didymoon'],
  kind: 'moon',
  parent: didymos.id,
  radiusKm: 0.075,
  tilt: 0,
  displayRadius: 0.036,
  appearance: 'rock',
  colors: ['#3d352e', '#74675a', '#aaa08f'],
  orbit: {
    axisAu: 1.152 / KM_PER_AU,
    eccentricity: 0.03,
    inclination: 0,
    ascendingNode: 0,
    perihelionLongitude: 0,
    meanLongitude: 0,
    periodDays: (11 + 22 / 60) / 24,
    referencePlane: 'parent-equator',
  },
  shapeModel: '/models/star-systems/solar/small-bodies/dimorphos/dart-pds.glb',
  note: message('catalog.dimorphos.note'),
  sources: [dart, shapes, orbitalStudy],
};
