import { message } from '@/i18n/messages';
import type { FeaturedObject } from '../types';

export const observedNebulae = [
  {
    id: 'ngc-1514', name: 'NGC 1514',
    designation: 'NGC 1514 · Crystal Ball Nebula', aliases: ['Crystal Ball Nebula', 'ngc1514'],
    description: message('catalog.batch.ngc1514'),
    kind: 'planetary-nebula', observationStatus: 'observed', distanceLightYears: 1500,
    rightAscension: 62.3204, declination: 30.77596, extentLightYears: 2, color: '#d8a1ae',
    observationImage: { file: '/textures/nebulae/planetary/ngc-1514/webb.jpg', shape: 'dust-rings' },
    sources: [{ label: 'NASA, ESA, CSA, STScI, M. Ressler and D. Jones', href: 'https://esawebb.org/images/weic2508a/' }],
  },
  {
    id: 'ngc-602', name: 'NGC 602',
    designation: 'NGC 602 · N90', aliases: ['N90', 'ngc602'],
    description: message('catalog.batch.ngc602'),
    kind: 'star-forming-region', observationStatus: 'observed', distanceLightYears: 200000,
    rightAscension: 22.34833, declination: -73.56099, extentLightYears: 110, color: '#f6b37f',
    galaxyId: 'small-magellanic-cloud',
    observationImage: { file: '/textures/nebulae/star-forming/ngc-602/webb.jpg', shape: 'stellar-nursery-wall' },
    embeddedCluster: [[-0.57, 0.25, 0.20], [-0.18, 0.47, 0.27], [0.17, 0.34, -0.34], [0.37, 0.58, 0.12], [0.56, 0.22, -0.17], [0.02, 0.66, 0.29]],
    sources: [{ label: 'ESA/Webb, NASA & CSA, P. Zeidler', href: 'https://esawebb.org/images/weic2425a/' }],
  },
  {
    id: 'snr-0509', name: message('catalog.batch.snr.name'),
    designation: 'SNR 0509−67.5 · SNR B0509-67.5', aliases: ['SNR B0509-67.5', 'snr0509'],
    description: message('catalog.batch.snr'),
    kind: 'supernova-remnant', observationStatus: 'observed', distanceLightYears: 160000,
    rightAscension: 77.3841, declination: -67.52175, extentLightYears: 23, color: '#dd8892',
    galaxyId: 'large-magellanic-cloud',
    observationImage: { file: '/textures/nebulae/supernova-remnants/snr-0509/hubble-chandra.jpg', shape: 'nova-bubble', telescope: 'hubble' },
    sources: [{ label: 'NASA, ESA, the Hubble Heritage Team and NASA/CXC/SAO/J. Hughes', href: 'https://esahubble.org/images/heic1018b/' }],
  },
  {
    id: 'hh-212', name: 'HH 212',
    designation: 'HH 212 · Herbig-Haro 212', aliases: ['Herbig-Haro 212', 'hh212'],
    description: message('catalog.batch.hh212'),
    kind: 'star-forming-region', observationStatus: 'observed', distanceLightYears: 1300,
    rightAscension: 85.96421, declination: -1.04808, extentLightYears: 1.6, color: '#e9af8e',
    observationImage: { file: '/textures/nebulae/stellar-outflows/hh-212/eso.jpg', shape: 'collimated-protostar', telescope: 'eso' },
    sources: [{ label: 'ESO · VLT/ISAAC', href: 'https://www.eso.org/public/images/potw1541a/' }],
  },
  {
    id: 'pismis-24', name: 'Pismis 24',
    designation: 'Pismis 24 · NGC 6357', aliases: ['NGC 6357', 'pismis24'],
    description: message('catalog.batch.pismis'),
    kind: 'star-forming-region', observationStatus: 'observed', distanceLightYears: 5500,
    rightAscension: 261.185, declination: -34.19332, extentLightYears: 9, color: '#dfae7e',
    observationImage: { file: '/textures/nebulae/star-forming/pismis-24/webb.jpg', shape: 'stellar-nursery-wall' },
    embeddedCluster: [[-0.57, 0.25, 0.20], [-0.18, 0.47, 0.27], [0.17, 0.34, -0.34], [0.37, 0.58, 0.12], [0.56, 0.22, -0.17], [0.02, 0.66, 0.29]],
    sources: [{ label: 'NASA, ESA, CSA, STScI and A. Pagan', href: 'https://esawebb.org/images/weic2518a/' }],
  },
] satisfies readonly FeaturedObject[];
