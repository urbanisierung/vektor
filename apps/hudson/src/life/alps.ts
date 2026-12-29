/** The life of the alpine places: spruce and larch up to the last trees, red trains, no boats but on the map. */
import type { Rgb } from "@vektor/engine";
import { Area } from "@vektor/newyork";
import type { Flock } from "./birds";
import { clearOf, type Life, type Strip } from "./life";
import { Thing } from "./table";

/** Spruce, and in autumn a few larches of gold. */
const SPRUCE: readonly Rgb[] = [
  [0.07, 0.15, 0.08],
  [0.09, 0.18, 0.09],
  [0.06, 0.13, 0.08],
  [0.1, 0.17, 0.08],
  [0.08, 0.16, 0.1],
];
const LARCH: Rgb = [0.55, 0.38, 0.08];

interface Valley {
  town: readonly (readonly [number, number, number])[];
  strips: readonly Strip[];
  treeline: number;
  flocks: readonly Flock[];
  larches: number;
}
const alpine = ({ town, strips, treeline, flocks, larches }: Valley): Life => ({
  crowded: (x, z) => town.some(([a, b, r]) => Math.hypot(x - a, z - b) < r),
  open: clearOf(strips),
  treeline,
  growth: [
    { area: Area.wood, apart: 10.5, size: 60, bare: 0.08, conifers: 0.88, high: 0.9, grown: 1.35 },
    // Single trees and small groups on the meadows.
    { area: Area.grass, apart: 24, size: 80, bare: 0.72, conifers: 0.55 },
    { area: Area.farm, apart: 40, size: 90, bare: 0.8, conifers: 0.3 },
    { area: Area.marsh, apart: 16, size: 50, bare: 0.45, conifers: 0.5 },
    { area: Area.cemetery, apart: 14, size: 1, bare: 0, conifers: 0.3 },
  ],
  waters: { routes: [], apart: 20 },
  flocks,
  quays: [],
  looks: {
    cab: [0.86, 0.8, 0.64],
    trains: [
      [0.68, 0.04, 0.05],
      [0.8, 0.8, 0.78],
    ],
    conifers: [...SPRUCE, ...SPRUCE, ...Array.from({ length: larches }, () => LARCH)],
    leaves: (tint) => (tint[0] > 1.6 * tint[1] ? [tint[0] * 0.85, tint[0] * 0.6, tint[2]] : tint),
  },
});

export const ALLGAEU = alpine({
  town: [
    [-9750, -9700, 300],
    [-8200, -700, 260],
  ],
  // The grass of Höfen beside Reutte, and of Füssen.
  strips: [
    [-10_659, 1230, -10_122, 702, 160],
    [-10_972, -11_512, -9963, -11_383, 160],
  ],
  treeline: 1850,
  flocks: [
    // Jackdaws round the castle and the summit.
    [-6030, 1010, -8610, 30, 70, Thing.pigeon],
    [11_650, 2975, 6530, 25, 60, Thing.pigeon],
  ],
  larches: 0,
});
export const DOLOMITES = alpine({
  town: [[-1700, -1950, 260]],
  strips: [],
  treeline: 2080,
  flocks: [
    [10_930, 2880, -10_700, 30, 130, Thing.pigeon],
    [-1770, 1300, -1930, 40, 40, Thing.pigeon],
  ],
  larches: 3,
});
/** Round Mont Blanc: larches turn gold among the spruce, choughs round the summit station. */
export const MONTBLANC = alpine({
  town: [[-2370, -1521, 300]],
  strips: [],
  treeline: 2000,
  flocks: [
    [-976, 3880, 3465, 25, 60, Thing.pigeon],
    [1363, 1960, -2410, 25, 60, Thing.pigeon],
  ],
  larches: 4,
});
