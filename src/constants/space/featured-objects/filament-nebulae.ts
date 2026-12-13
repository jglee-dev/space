import { message } from '@/i18n/messages';
import type { FeaturedObject } from '../types';

export const filamentNebulae = [
  {
    id: 'veil-nebula', name: message('catalog.filaments.veil.name'), designation: 'Cygnus Loop · SNR G74.0−8.5',
    aliases: ['Veil Nebula', 'Cygnus Loop', 'NGC 6960', 'NGC 6992', '면사포 성운'],
    description: message('catalog.filaments.veil.summary'), kind: 'supernova-remnant', observationStatus: 'observed',
    distanceLightYears: 2100, rightAscension: 312.75, declination: 30.70, extentLightYears: 110, color: '#81cbd7',
    observationImage: { file: '/textures/nebulae/supernova-remnants/veil/hubble.jpg', shape: 'veil-filaments', telescope: 'hubble' },
    sources: [{ label: 'NASA, ESA, and the Hubble Heritage Team · Veil Nebula', href: 'https://esahubble.org/news/heic1520/' }],
  },
  {
    id: 'ngc-3324', name: message('catalog.filaments.cliffs.name'), designation: 'NGC 3324 · Cosmic Cliffs',
    aliases: ['NGC3324', 'Cosmic Cliffs'], description: message('catalog.filaments.cliffs.summary'),
    kind: 'star-forming-region', observationStatus: 'observed',
    distanceLightYears: 7600, rightAscension: 159.212625, declination: -58.620017, extentLightYears: 16, color: '#dfa273',
    observationImage: { file: '/textures/nebulae/star-forming/ngc-3324/webb.jpg', shape: 'cosmic-cliffs' },
    sources: [{ label: 'NASA, ESA, CSA, and STScI · Webb NIRCam', href: 'https://esawebb.org/images/weic2205a/' }],
  },
  {
    id: 'ngc-6888', name: message('catalog.filaments.crescent.name'), designation: 'NGC 6888 · Caldwell 27',
    aliases: ['NGC6888', 'Crescent Nebula', 'WR 136'], description: message('catalog.filaments.crescent.summary'),
    kind: 'wolf-rayet', observationStatus: 'observed',
    distanceLightYears: 5000, rightAscension: 303.025, declination: 38.355, extentLightYears: 25, color: '#db927d',
    observationImage: { file: '/textures/nebulae/stellar-outflows/ngc-6888/hubble.jpg', shape: 'crescent-shell', telescope: 'hubble' },
    embeddedCluster: [[0, 0, 0]],
    sources: [{ label: 'NASA, ESA, and J. Hester · Hubble Crescent Nebula', href: 'https://esahubble.org/images/opo0023a/' },
      { label: 'NASA Hubble · Caldwell 27', href: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-27/' }],
  },
] satisfies readonly FeaturedObject[];
