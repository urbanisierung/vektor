/** The life of the places down the Rhine: the gorge, Cologne, and Holland as far as the sea. */
import { Area } from "@vektor/newyork";
import { clearOf, type Life, type Strip } from "./life";
import { Lane, Thing } from "./table";

type Line = readonly (readonly [number, number])[];
type Routes = Life["waters"]["routes"];

/** Middle of the river, downstream. */
const GORGE: Line = [
  [17_200, 16_400],
  [15_600, 17_250],
  [13_700, 17_300],
  [11_500, 17_550],
  [10_000, 17_480],
  [9400, 17_000],
  [8900, 16_400],
  [8720, 15_500],
  [8600, 14_600],
  [8360, 13_500],
  [7300, 12_500],
  [6450, 12_000],
  [5550, 11_000],
  [4600, 10_100],
  [3740, 9500],
  [2670, 8500],
  [2370, 8000],
  [2380, 7000],
  [2460, 6400],
  [1950, 5480],
  [1560, 5000],
  [1140, 4500],
  [710, 4000],
  [380, 3500],
  [0, 3000],
  [-560, 2500],
  [-1100, 2000],
  [-1200, 1500],
  [-780, 1000],
  [-310, 500],
  [-60, 0],
  [-200, -500],
  [-560, -810],
  [-1000, -1050],
  [-1100, -1500],
  [-1080, -2000],
  [-1680, -2500],
  [-2270, -3000],
  [-2850, -4000],
  [-3700, -4400],
  [-5900, -5000],
  [-6750, -5500],
  [-6830, -6000],
  [-6670, -7000],
  [-6910, -8000],
  [-7260, -8500],
  [-7820, -9000],
  [-8440, -9500],
  [-8840, -10_500],
  [-9230, -11_000],
  [-10_300, -11_480],
  [-11_200, -11_650],
  [-11_500, -12_300],
  [-11_100, -13_000],
  [-10_140, -13_430],
  [-9000, -12_980],
  [-7500, -12_950],
  [-6450, -13_500],
  [-6260, -14_000],
  [-6490, -15_000],
  [-6870, -15_500],
  [-7890, -16_500],
  [-8930, -17_500],
  [-9790, -18_500],
  [-10_330, -19_500],
];
const COLOGNE_RHINE: Line = [
  [10_500, 20_000],
  [10_230, 19_000],
  [9600, 18_000],
  [8150, 17_000],
  [6430, 16_000],
  [5390, 15_000],
  [4930, 14_000],
  [4900, 13_000],
  [4890, 12_000],
  [4290, 11_000],
  [2900, 10_550],
  [1600, 10_000],
  [1340, 9000],
  [1950, 8000],
  [3560, 7000],
  [4300, 6000],
  [5940, 5000],
  [6440, 4000],
  [5200, 3050],
  [3400, 2800],
  [1900, 2000],
  [1260, 1000],
  [830, 0],
  [570, -1000],
  [400, -2000],
  [530, -3000],
  [1300, -4000],
  [2530, -5000],
  [2690, -6000],
  [1720, -7000],
  [370, -8000],
  [180, -9000],
  [620, -10_000],
  [980, -11_000],
  [670, -12_000],
  [-310, -13_000],
  [-1660, -14_000],
  [-3000, -15_000],
  [-4280, -16_000],
  [-6630, -17_000],
  [-7540, -18_000],
  [-6940, -19_000],
];
/** Along the IJ and the ship canal to the locks. */
const IJ: Line = [
  [14_500, 2400],
  [11_800, 1400],
  [10_000, 900],
  [8600, 800],
  [7300, 800],
  [6000, 300],
  [4500, -600],
  [2600, -1900],
  [0, -3000],
  [-3000, -4600],
  [-7000, -7000],
  [-10_500, -7900],
  [-12_600, -8350],
];
const barges = (line: Line): Routes => [
  { lane: Lane.ship, line },
  { lane: Lane.tug, line },
];
const round = (x: number, z: number, r: number): Routes[number] => ({
  lane: Lane.sail,
  loop: true,
  line: [
    [x + r, z],
    [x + r * 0.2, z + r],
    [x - r, z + r * 0.3],
    [x - r * 0.3, z - r * 0.8],
  ],
});

interface Low extends Pick<Life, "flocks"> {
  town: readonly (readonly [number, number, number])[];
  strips: readonly Strip[];
  routes: Routes;
  trains: Life["looks"]["trains"];
  /** Share of wood without trees, of grass without trees. */
  bare: number;
  grass: number;
  cab: Life["looks"]["cab"];
}
const low = (o: Low): Life => ({
  crowded: (x, z) => o.town.some(([a, b, r]) => Math.hypot(x - a, z - b) < r),
  open: clearOf(o.strips),
  growth: [
    { area: Area.wood, apart: 10.5, size: 60, bare: o.bare, conifers: 0.16, high: 0.7, grown: 1.3 },
    { area: Area.grass, apart: 15, size: 60, bare: o.grass, conifers: 0.02, high: 0.15 },
    { area: Area.orchard, apart: 10, size: 1, bare: 0.12, conifers: 0 },
    { area: Area.allotments, apart: 17, size: 1, bare: 0.3, conifers: 0.08 },
    { area: Area.farm, apart: 38, size: 90, bare: 0.84, conifers: 0 },
    { area: Area.marsh, apart: 14, size: 50, bare: 0.55, conifers: 0 },
    { area: Area.cemetery, apart: 14, size: 1, bare: 0, conifers: 0.3 },
  ],
  waters: { apart: 42, routes: o.routes },
  flocks: o.flocks,
  quays: [],
  looks: {
    cab: o.cab,
    trains: o.trains,
    barges: true,
    leaves: (tint) => (tint[0] > 1.6 * tint[1] ? [tint[0] * 0.75, tint[0] * 0.55, tint[2]] : tint),
  },
});
const CAB = [0.86, 0.8, 0.64] as const;
const RED = [0.68, 0.04, 0.05] as const;
const WHITE = [0.84, 0.84, 0.84] as const;

export const LORELEY = low({
  town: [
    [1980, 7950, 200],
    [12_900, 16_850, 260],
    [-10_650, -11_330, 300],
    [-500, -1350, 90],
  ],
  strips: [
    [-18_925, 17_931, -18_394, 17_596, 160],
    [-480, -1300, -479, -1300, 70],
  ],
  routes: [
    ...barges(GORGE),
    { lane: Lane.ferry, line: GORGE },
    // The ferries of Kaub, Sankt Goar and Bingen.
    {
      lane: Lane.smallFerry,
      line: [
        [1548, 5151],
        [1737, 4913],
      ],
    },
    {
      lane: Lane.smallFerry,
      line: [
        [-1560, -2250],
        [-1330, -2400],
      ],
    },
    {
      lane: Lane.smallFerry,
      line: [
        [12_354, 17_708],
        [12_254, 17_080],
      ],
    },
  ],
  flocks: [
    [1822, 45, 5206, 25, 60, Thing.gull],
    [-900, 90, -1000, 25, 110, Thing.gull],
    [-1140, 140, -2456, 20, 50, Thing.pigeon],
    [-6486, 160, -15_768, 20, 50, Thing.pigeon],
    [10_000, 40, 17_500, 30, 110, Thing.gull],
  ],
  trains: [RED, WHITE, RED],
  bare: 0.1,
  // Vines and meadows on the slopes: bushes, few trees.
  grass: 0.7,
  cab: CAB,
});
export const COLOGNE = low({
  town: [
    [-200, -2150, 620],
    [-1000, -1850, 300],
    [-3600, 10_250, 200],
    [10_200, 19_000, 300],
  ],
  strips: [
    [11_866, 4389, 14_435, 7196, 320],
    [11_288, 5458, 12_544, 6831, 260],
    [11_493, 6648, 13_706, 5588, 260],
    [13_826, 16_505, 14_786, 16_828, 160],
    [1640, 1000, 1641, 1000, 80],
  ],
  routes: [...barges(COLOGNE_RHINE), { lane: Lane.ferry, line: COLOGNE_RHINE.slice(18, 32) }],
  flocks: [
    [-134, 130, -2367, 40, 70, Thing.pigeon],
    [-220, 50, -2300, 40, 45, Thing.pigeon],
    [400, 40, -2200, 40, 120, Thing.gull],
    [560, 30, -900, 30, 100, Thing.gull],
  ],
  trains: [RED, WHITE, RED],
  bare: 0.13,
  grass: 0.62,
  cab: CAB,
});
export const AMSTERDAM = low({
  town: [
    [6300, 1800, 560],
    [5850, 2900, 260],
    [6830, 1400, 220],
    [-11_050, 1000, 260],
    [1150, -9400, 220],
  ],
  strips: [
    [-6193, 6821, -5982, 3035, 280],
    [-4258, 9797, -4074, 6508, 280],
    [-4469, 11_332, -1564, 9509, 280],
    [-3654, 8146, -210, 7955, 280],
    [-1539, 11_007, -1348, 7626, 280],
    [-1116, 9947, 205, 8438, 220],
    [5600, 3620, 5601, 3620, 90],
  ],
  routes: [
    ...barges(IJ),
    // The free ferries behind the station, every few minutes.
    {
      lane: Lane.smallFerry,
      line: [
        [6850, 1010],
        [6800, 760],
      ],
    },
    {
      lane: Lane.smallFerry,
      line: [
        [6700, 950],
        [5900, 200],
        [5500, -150],
      ],
    },
    // Flat boats with glass roofs along the Amstel.
    {
      lane: Lane.smallFerry,
      line: [
        [6840, 2550],
        [6960, 2930],
        [7330, 3560],
        [7560, 4400],
      ],
    },
    {
      lane: Lane.ship,
      line: [
        [-13_600, -8600],
        [-16_500, -8700],
        [-19_600, -8900],
      ],
    },
    round(15_200, 2500, 900),
    round(17_200, 3700, 700),
    round(13_300, 2300, 500),
    round(-18_900, -2500, 800),
    round(-19_300, 800, 500),
  ],
  flocks: [
    [6830, 40, 1000, 40, 120, Thing.gull],
    [6205, 60, 1950, 40, 50, Thing.pigeon],
    [-18_300, 30, 1500, 50, 160, Thing.gull],
    [-16_500, 30, -6500, 40, 160, Thing.gull],
    [1200, 40, -9300, 25, 80, Thing.gull],
    [18_431, 40, 6300, 20, 60, Thing.pigeon],
  ],
  // Yellow and blue.
  trains: [
    [0.9, 0.68, 0.05],
    [0.9, 0.68, 0.05],
    [0.08, 0.14, 0.38],
  ],
  bare: 0.2,
  grass: 0.9,
  cab: [0.1, 0.1, 0.11],
});
