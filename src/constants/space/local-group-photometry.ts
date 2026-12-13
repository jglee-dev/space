import type { Source } from './types';

export const localVolumePhotometrySource: Source = {
  label: 'Pace · Local Volume Database v1.1.2',
  href: 'https://github.com/apace7/local_volume_database/releases/tag/v1.1.2',
};

const localGroupStudy: Source = { label: 'van den Bergh · Local Group photometry', href: 'https://doi.org/10.1086/300977' };
const andromedaStudy: Source = { label: 'MNRAS · Local Group Table 1', href: 'https://academic.oup.com/mnras/article/389/2/1001/974725' };

// Integrated V-band magnitudes from M_V and apparent_magnitude_v in LVDB v1.1.2.
const magnitudesById: Readonly<Record<string, readonly [absoluteV: number, apparentV?: number] | undefined>> = {
  'andromeda-i': [-11.35, 13.1],
  'andromeda-ii': [-11.72, 12.4],
  'andromeda-iii': [-9.49, 14.8],
  'andromeda-ix': [-8.63, 15.6],
  'andromeda-v': [-9.3, 15.1],
  'andromeda-vi': [-11.3, 13.3],
  'andromeda-vii': [-12.78, 11.8],
  'andromeda-x': [-7.3, 16.7],
  'andromeda-xiv': [-8.64, 15.8],
  'andromeda-xix': [-10.05, 14.5],
  'andromeda-xv': [-8.37, 16.0],
  'andromeda-xvi': [-7.47, 16.1],
  'andromeda-xxi': [-8.94, 15.5],
  'andromeda-xxiii': [-9.76, 14.6],
  'andromeda-xxv': [-9.08, 15.3],
  'andromeda-xxviii': [-8.51, 15.85],
  'andromeda-xxxi': [-11.21, 13.15],
  'andromeda-xxxii': [-12.4, 12.12],
  'antlia-ii': [-9.73, 10.74],
  'aquarius-dwarf': [-10.47, 14.5],
  'bootes-i': [-6.02, 13.09],
  'canes-venatici-i': [-8.73, 12.89],
  'carina-dwarf': [-9.43, 10.688],
  'cetus-dwarf': [-11.19, 13.2],
  'crater-ii': [-8.18, 12.15],
  'draco-dwarf': [-8.87, 10.69],
  'eridanus-ii': [-7.12, 15.72],
  'fornax-dwarf': [-13.39, 7.377],
  'ic-10': [-14.93, 9.5],
  'ic-1613': [-15.12, 9.2],
  'large-magellanic-cloud': [-18.08, 0.4],
  'leo-a': [-12.11, 12.4],
  'leo-dwarf-i': [-11.82, 10.24],
  'leo-dwarf-ii': [-9.48, 12.12],
  'lgs-3': [-9.61, 14.3],
  m110: [-16.51, 8.1],
  m32: [-16.34, 8.1],
  'ngc-147': [-16.57, 7.76],
  'ngc-185': [-15.6, 8.46],
  'ngc-6822': [-15.68, 8.1],
  'pegasus-dig': [-12.14, 12.6],
  'phoenix-dwarf': [-9.87, 13.19],
  'sag-dig': [-11.79, 13.6],
  'sagittarius-dsph': [-13.5, 3.6],
  'sculptor-dwarf': [-10.77, 8.85],
  'sextans-dsph': [-8.72, 10.95],
  'small-magellanic-cloud': [-16.79, 2.2],
  triangulum: [-18.97, 5.7],
  'tucana-dwarf': [-9.54, 15.2],
  'ursa-major-i': [-5.14, 14.8],
  'ursa-minor-dwarf': [-8.86, 10.37],
  wlm: [-14.38, 10.6],
};

export function localGalaxyPhotometry(id: string): { absoluteV: number; apparentV?: number; source: Source } | undefined {
  if (id === 'milky-way') return { absoluteV: -20.9, source: localGroupStudy };
  if (id === 'andromeda') return { absoluteV: -21.2, source: andromedaStudy };
  const magnitudes = magnitudesById[id];
  if (!magnitudes) return undefined;
  const [absoluteV, apparentV] = magnitudes;
  return { absoluteV, apparentV, source: localVolumePhotometrySource };
}
