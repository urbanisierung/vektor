/** The life of the places by the lake and the sea on the ways to Barcelona, Rome and the Riviera. */
import type { Rgb } from "@vektor/engine";
import { Area } from "@vektor/newyork";
import type { Flock } from "./birds";
import { clearOf, type Life, type Strip } from "./life";
import { Lane, Thing } from "./table";

type Spot = readonly [x: number, z: number, radius: number];
type Boats = Life["waters"]["routes"];
/** Pines, holm oaks and cypresses: green all the year. */
const EVERGREEN: readonly Rgb[] = [
  [0.09, 0.15, 0.06],
  [0.11, 0.17, 0.07],
  [0.07, 0.12, 0.06],
  [0.12, 0.16, 0.08],
];
const RED_WHITE: readonly Rgb[] = [
  [0.68, 0.04, 0.05],
  [0.82, 0.82, 0.8],
];

interface South {
  town: readonly Spot[];
  strips?: readonly Strip[];
  /** Share of evergreens in the woods. */
  green: number;
  /** Share of the grass without trees. */
  bare?: number;
  boats: Boats;
  flocks: readonly Flock[];
  quays?: Life["quays"];
  cab?: Rgb;
  trains?: readonly Rgb[];
  treeline?: number;
}
const south = (o: South): Life => ({
  crowded: (x, z) => o.town.some(([a, b, r]) => Math.hypot(x - a, z - b) < r),
  open: clearOf(o.strips ?? []),
  ...(o.treeline !== undefined && { treeline: o.treeline }),
  growth: [
    { area: Area.wood, apart: 10, size: 50, bare: 0.14, conifers: o.green, high: 0.5 },
    { area: Area.grass, apart: 17, size: 60, bare: o.bare ?? 0.7, conifers: o.green * 0.6 },
    { area: Area.orchard, apart: 9, size: 1, bare: 0.1, conifers: 0 },
    { area: Area.farm, apart: 40, size: 100, bare: 0.8, conifers: 0.3 },
    { area: Area.marsh, apart: 16, size: 50, bare: 0.55, conifers: 0 },
    { area: Area.cemetery, apart: 13, size: 1, bare: 0, conifers: 0.9 },
  ],
  waters: { apart: 45, routes: o.boats },
  flocks: o.flocks,
  quays: o.quays ?? [],
  looks: {
    cab: o.cab ?? [0.86, 0.86, 0.84],
    trains: o.trains ?? RED_WHITE,
    conifers: EVERGREEN,
    // Little turns red there, much stays green or goes yellow.
    leaves: (tint) => (tint[0] > 1.6 * tint[1] ? [tint[0] * 0.7, tint[0] * 0.58, tint[2]] : tint),
  },
});
/** A round for sails. */
const round = (x: number, z: number, r: number): Boats[number] => ({
  lane: Lane.sail,
  loop: true,
  line: [
    [x + r, z],
    [x + r * 0.2, z + r],
    [x - r, z + r * 0.3],
    [x - r * 0.3, z - r * 0.8],
  ],
});

export const COSTABRAVA = south({
  town: [
    [8906, -9850, 260],
    [577, -6885, 260],
    [-17_318, -7407, 420],
  ],
  strips: [[-5093, -7084, -4863, -6313, 170]],
  green: 0.75,
  bare: 0.82,
  boats: [
    {
      lane: Lane.smallFerry,
      apart: 40,
      line: [
        [645, -6015],
        [485, -5715],
        [495, -5655],
        [875, -5075],
        [1005, -4955],
        [2825, -4275],
        [3065, -4055],
        [3925, -3515],
        [4195, -3495],
        [9255, -4245],
        [10_405, -8995],
      ],
    },
    {
      lane: Lane.smallFerry,
      apart: 40,
      line: [
        [2905, 17_005],
        [4675, 17_725],
        [4875, 17_675],
        [4925, 17_595],
        [4905, 17_305],
      ],
    },
    round(10_700, -8300, 900),
    round(1500, -3800, 1300),
    round(-1500, -1200, 1100),
    round(6200, 15_800, 1000),
  ],
  flocks: [
    [4350, 60, 16_900, 60, 110, Thing.gull],
    [9100, 25, -9700, 30, 90, Thing.gull],
    [12_300, 50, -13_100, 30, 110, Thing.gull],
    [-3500, 25, -5000, 30, 120, Thing.gull],
  ],
});
export const BARCELONA = south({
  town: [
    [13_040, 7950, 520],
    [12_515, 7551, 400],
    [12_882, 5708, 160],
  ],
  strips: [
    [3943, 17_964, 6988, 16_577, 420],
    [4534, 19_179, 6950, 18_076, 300],
    [6735, -7591, 7608, -6930, 200],
  ],
  green: 0.7,
  boats: [
    {
      lane: Lane.ship,
      line: [
        [13_700, 13_400],
        [15_300, 14_300],
        [20_000, 15_500],
      ],
    },
    {
      lane: Lane.ferry,
      line: [
        [13_835, 10_205],
        [13_645, 10_785],
        [13_665, 10_835],
        [19_505, 17_005],
      ],
    },
    round(16_600, 9000, 900),
    round(18_300, 7200, 1000),
    round(17_800, 11_600, 1200),
  ],
  flocks: [
    [12_515, 70, 7551, 90, 60, Thing.pigeon],
    [13_300, 35, 8850, 40, 90, Thing.gull],
    [15_000, 25, 8300, 40, 120, Thing.gull],
    [12_500, 30, 13_000, 40, 140, Thing.gull],
  ],
  // The cranes of the container port.
  quays: [[[12_050, 13_150], [11_700, 14_250], 6, 0]],
  // Black and yellow.
  cab: [0.9, 0.68, 0.05],
});
export const COMO = south({
  town: [
    [1702, -777, 160],
    [-12_083, 18_690, 420],
    [11_836, 13_770, 420],
  ],
  green: 0.3,
  bare: 0.72,
  treeline: 1650,
  boats: [
    {
      lane: Lane.ferry,
      line: [
        [500, -4200],
        [2300, -2900],
        [1500, -1500],
      ],
    },
    {
      lane: Lane.smallFerry,
      line: [
        [-12_465, 17_175],
        [-9185, 12_415],
        [-7415, 11_055],
        [-7255, 9725],
        [-7465, 9365],
        [-6905, 3815],
        [-1465, 1075],
        [2875, -5945],
        [4415, -10_795],
        [5375, -15_155],
        [5515, -15_445],
        [6505, -16_495],
      ],
    },
    round(2700, -5500, 700),
    round(4960, -14_150, 1100),
    round(3700, 900, 500),
  ],
  flocks: [
    [1500, 40, -900, 30, 80, Thing.gull],
    [-12_300, 30, 18_200, 40, 90, Thing.gull],
    [3000, 30, -3300, 30, 80, Thing.gull],
  ],
});
export const CINQUETERRE = south({
  town: [
    [-9291, -4986, 120],
    [-5645, -1855, 130],
    [-4989, -1033, 130],
    [2718, 4331, 160],
    [1999, -1444, 500],
  ],
  strips: [[15_023, 917, 15_038, -184, 220]],
  green: 0.62,
  boats: [
    {
      lane: Lane.smallFerry,
      line: [
        [-12_000, -5000],
        [-10_100, -4300],
        [-8000, -2500],
        [-6300, -1000],
        [-5500, 0],
        [-2000, 3000],
        [1200, 4900],
      ],
    },
    {
      lane: Lane.ferry,
      line: [
        [2605, 205],
        [4395, 2415],
        [8005, 12_005],
      ],
    },
    {
      lane: Lane.ship,
      line: [
        [4305, 205],
        [4375, 2395],
        [9505, 15_005],
      ],
    },
    round(6900, 2900, 800),
    round(-9500, -1500, 1000),
    round(-3500, 4600, 900),
  ],
  flocks: [
    [-9500, 40, -4800, 30, 90, Thing.gull],
    [-5900, 40, -1700, 30, 90, Thing.gull],
    [2400, 45, 4600, 40, 90, Thing.gull],
    [8600, 30, 1700, 30, 90, Thing.gull],
  ],
});
export const LATIUM = south({
  town: [
    [8036, -6508, 700],
    [6129, -6907, 260],
    [9305, -5575, 220],
  ],
  strips: [
    [-12_742, 2718, -11_577, 6439, 420],
    [-8666, 3057, -9823, -657, 420],
    [-12_257, 4516, -9166, 3373, 420],
    [17_323, 3554, 18_326, 5501, 420],
    [9954, -12_989, 10_319, -11_974, 200],
  ],
  // Stone pines.
  green: 0.7,
  boats: [
    round(-15_500, 9500, 1100),
    round(-13_800, 14_200, 1200),
    round(-17_500, 2500, 1000),
    {
      lane: Lane.ship,
      line: [
        [-20_000, 9000],
        [-17_000, 13_500],
        [-12_500, 19_500],
      ],
    },
  ],
  flocks: [
    [8250, 45, -6300, 90, 60, Thing.pigeon],
    [6500, 60, -6900, 60, 60, Thing.pigeon],
    [-12_900, 25, 8800, 40, 120, Thing.gull],
    [-11_000, 25, 11_600, 40, 120, Thing.gull],
  ],
});
export const RIVIERA = south({
  town: [
    [-1900, -1950, 420],
    [9850, -5680, 300],
    [4990, -5415, 110],
    [16_600, -10_800, 240],
  ],
  strips: [
    [-7849, 3693, -5762, 1600, 260],
    [-7662, 3068, -5915, 1314, 260],
  ],
  green: 0.72,
  bare: 0.66,
  boats: [
    {
      lane: Lane.ferry,
      line: [
        [-900, -1000],
        [200, 600],
        [3000, 5000],
        [9000, 18_000],
      ],
    },
    {
      lane: Lane.ship,
      line: [
        [10_800, -5700],
        [12_500, -4500],
        [16_000, 2000],
        [19_000, 12_000],
      ],
    },
    {
      lane: Lane.smallFerry,
      apart: 40,
      line: [
        [10_750, -5850],
        [10_950, -5300],
        [8895, -3455],
        [3300, 300],
        [1795, 1205],
        [600, 900],
        [-695, -695],
      ],
    },
    round(1150, -1000, 420),
    round(-3500, 700, 1000),
    round(-9500, 6500, 1400),
    round(5200, -2800, 900),
    round(12_600, -4900, 1000),
    round(16_500, -8200, 900),
  ],
  flocks: [
    [10_000, 40, -5900, 40, 110, Thing.gull],
    [-900, 30, -1300, 30, 90, Thing.gull],
    [2100, 60, 700, 40, 110, Thing.gull],
    [-1950, 60, -1900, 60, 60, Thing.pigeon],
    [-4200, 25, -900, 40, 150, Thing.gull],
  ],
});
