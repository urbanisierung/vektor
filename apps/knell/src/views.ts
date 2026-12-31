import type { Pose } from "@vektor/shell";
/** `shot=play` keeps the game's own camera. */
export const VIEWS: Record<string, Pose> = {
  stair: { eye: [3.5, 2.2, 5], at: [0, 2.5, -8] },
  lane: { eye: [0.5, 1.8, -10], at: [0, 2.6, -28] },
  market: { eye: [15, 3.4, -30], at: [-14, 2.4, -50] },
  yard: { eye: [-3.5, 2.4, -64], at: [-3.5, 5, -92] },
  cistern: { eye: [-46, -3.6, -60], at: [-70, -4.6, -80] },
  basin: { eye: [-92, -3.4, -73], at: [-116, -4.6, -76] },
  walk: { eye: [34, 6, -62], at: [40, 5.6, -92] },
  garden: { eye: [70, 7, -69], at: [50, 5.6, -86] },
  books: { eye: [38, 6.5, -110], at: [62, 6.4, -122] },
  court: { eye: [79, 6.4, -113], at: [100, 7, -121] },
  nave: { eye: [-3.5, 4, -113.5], at: [-3.5, 9, -160] },
  choir: { eye: [-3.5, 4.4, -174.5], at: [-3.5, 8, -206] },
  ringing: { eye: [45, 32.6, -183], at: [34, 34, -198] },
  clock: { eye: [36, 32.6, -210], at: [36, 38, -236] },
  // In the yard, with `on=-3.5,-72,180`: whoever stands there, from the front, from behind, and the great ones.
  foes: { eye: [-2, 1.7, -71.4], at: [-3.6, 1.1, -75] },
  founder: { eye: [-1.7, 1.5, -74.4], at: [-3.5, 1, -72] },
  behind: { eye: [-1.6, 2, -68], at: [-3.8, 1.2, -74] },
  great: { eye: [-0.8, 1.9, -67.6], at: [-3.6, 1.9, -76] },
  hero: { eye: [1.6, 1.0, -68.6], at: [-3.2, 3.0, -76] },
  belfry: { eye: [47, 38.2, -246], at: [30, 40.5, -264] },
};
