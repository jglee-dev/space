import { localGalaxyPhotometry } from '@/constants/space';

/** Convert relative V luminosity to a display gain with a visibility floor for faint dwarfs. */
export function galaxyDisplayGain(id: string) {
  const absoluteV = localGalaxyPhotometry(id)?.absoluteV;
  if (absoluteV === undefined) return 1;
  const relativeLuminosity = Math.min(1, 10 ** (-0.4 * (absoluteV + 21.2)));
  return 0.22 + 0.78 * relativeLuminosity ** 0.18;
}
