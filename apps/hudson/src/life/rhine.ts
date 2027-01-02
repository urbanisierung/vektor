/** The life of the places down the Rhine: the gorge, Cologne, and Holland as far as the sea. */
import { Area } from "@vektor/newyork";
import { clearOf, type Life, type Strip } from "./life";
import { Lane, Thing } from "./table";

type Line = readonly (readonly [number, number])[];
type Routes = Life["waters"]["routes"];

/** Middle of the river, downstream. */
const GORGE: Line = [
  [17_205, 16_405],
  [15_785, 17_025],
  [14_155, 17_085],
  [11_965, 17_345],
  [10_405, 17_465],
  [9825, 17_305],
  [9335, 16_935],
  [9035, 16_635],
  [8445, 14_355],
  [8455, 13_705],
  [8095, 13_195],
  [7575, 12_655],
  [6785, 12_215],
  [6065, 11_615],
  [4465, 10_035],
  [2575, 8315],
  [2375, 7875],
  [2465, 6945],
  [2385, 6085],
  [-245, 2795],
  [-1105, 1995],
  [-1215, 1815],
  [-1225, 1525],
  [-1075, 1205],
  [-165, 405],
  [-55, -35],
  [-265, -625],
  [-525, -765],
  [-805, -825],
  [-945, -935],
  [-1075, -1345],
  [-1075, -1995],
  [-2375, -3105],
  [-2695, -3755],
  [-2905, -4035],
  [-3205, -4245],
  [-3575, -4405],
  [-4645, -4525],
  [-5315, -4725],
  [-5935, -4965],
  [-6515, -5335],
  [-6775, -5555],
  [-6795, -6205],
  [-6685, -6645],
  [-6745, -7645],
  [-7405, -8645],
  [-8405, -9485],
  [-9005, -10_765],
  [-9715, -11_325],
  [-9985, -11_455],
  [-10_205, -11_535],
  [-11_135, -11_615],
  [-11_485, -12_165],
  [-11_455, -12_605],
  [-11_045, -13_015],
  [-10_785, -13_135],
  [-9645, -13_375],
  [-8015, -12_975],
  [-7575, -12_935],
  [-7135, -12_975],
  [-6465, -13_485],
  [-6255, -14_125],
  [-6485, -14_985],
  [-9785, -18_445],
  [-10_325, -19_495],
];
const COLOGNE_RHINE: Line = [
  [10_505, 20_005],
  [9955, 18_445],
  [9535, 17_935],
  [5855, 15_425],
  [5305, 14_815],
  [4935, 13_955],
  [4725, 11_625],
  [4265, 11_005],
  [3825, 10_785],
  [2215, 10_355],
  [1575, 9945],
  [1425, 9575],
  [1385, 9285],
  [1445, 8635],
  [2115, 7975],
  [3115, 7335],
  [3695, 6875],
  [4715, 5695],
  [6075, 4815],
  [6305, 4445],
  [6375, 4245],
  [6375, 3665],
  [5735, 3025],
  [5295, 2925],
  [3035, 2745],
  [2665, 2525],
  [1875, 1975],
  [925, 355],
  [555, -1205],
  [395, -2345],
  [405, -2715],
  [935, -3575],
  [2255, -4705],
  [2535, -5005],
  [2665, -5585],
  [2665, -6025],
  [2405, -6465],
  [2065, -6815],
  [855, -7525],
  [405, -7955],
  [245, -8535],
  [275, -9395],
  [835, -10_605],
  [985, -11_185],
  [835, -11_695],
  [535, -12_135],
  [-445, -13_125],
  [-4385, -16_015],
  [-5385, -16_635],
  [-6735, -17_005],
  [-7005, -17_175],
  [-7295, -17_455],
  [-7495, -17_755],
  [-7505, -18_335],
  [-7235, -18_705],
  [-6935, -18_995],
];
/** Along the IJ and the ship canal to the locks. */
const IJ: Line = [
  [10_305, 905],
  [7975, 1025],
  [7675, 1085],
  [7165, 1065],
  [6965, 945],
  [6455, 435],
  [6435, -75],
  [6095, -655],
  [4745, -2235],
  [4445, -2515],
  [4075, -2745],
  [3785, -2875],
  [1015, -3415],
  [-3405, -4365],
  [-5455, -4935],
  [-6195, -5315],
  [-7755, -6525],
  [-8995, -7625],
  [-9255, -7795],
  [-9975, -8085],
  [-10_275, -8145],
  [-12_565, -8325],
];
export const barges = (line: Line): Routes => [
  { lane: Lane.ship, line },
  { lane: Lane.tug, line },
];
export const round = (x: number, z: number, r: number): Routes[number] => ({
  lane: Lane.sail,
  loop: true,
  line: [
    [x + r, z],
    [x + r * 0.2, z + r],
    [x - r, z + r * 0.3],
    [x - r * 0.3, z - r * 0.8],
  ],
});

export interface Low extends Pick<Life, "flocks"> {
  town: readonly (readonly [number, number, number])[];
  strips: readonly Strip[];
  routes: Routes;
  trains: Life["looks"]["trains"];
  /** Share of wood without trees, of grass without trees. */
  bare: number;
  grass: number;
  /** Share of marsh without trees. Default 0.55. */
  marsh?: number;
  cab: Life["looks"]["cab"];
}
export const low = (o: Low): Life => ({
  crowded: (x, z) => o.town.some(([a, b, r]) => Math.hypot(x - a, z - b) < r),
  open: clearOf(o.strips),
  growth: [
    { area: Area.wood, apart: 10.5, size: 60, bare: o.bare, conifers: 0.16, high: 0.7, grown: 1.3 },
    { area: Area.grass, apart: 15, size: 60, bare: o.grass, conifers: 0.02, high: 0.15 },
    { area: Area.orchard, apart: 10, size: 1, bare: 0.12, conifers: 0 },
    { area: Area.allotments, apart: 17, size: 1, bare: 0.3, conifers: 0.08 },
    { area: Area.farm, apart: 38, size: 90, bare: 0.84, conifers: 0 },
    { area: Area.marsh, apart: 14, size: 50, bare: o.marsh ?? 0.55, conifers: 0 },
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
    // The ferries of Kaub, Sankt Goar and Bingen.
    {
      lane: Lane.smallFerry,
      line: [
        [1585, 5115],
        [1695, 4945],
      ],
    },
    {
      lane: Lane.smallFerry,
      line: [
        [-1535, -2275],
        [-1365, -2355],
      ],
    },
    {
      lane: Lane.smallFerry,
      line: [
        [12_305, 17_605],
        [12_255, 17_135],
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
  routes: barges(COLOGNE_RHINE),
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
        [6735, 925],
        [6435, -75],
        [6245, -355],
        [6145, -455],
        [6085, -455],
        [5865, -135],
      ],
    },
    // Flat boats with glass roofs along the Amstel.
    {
      lane: Lane.smallFerry,
      apart: 22,
      line: [
        [7015, 3155],
        [7025, 3165],
        [7025, 3175],
        [7035, 3185],
        [7055, 3275],
        [7065, 3285],
        [7085, 3375],
        [7095, 3385],
        [7095, 3395],
        [7105, 3405],
        [7185, 3705],
        [7245, 3865],
        [7335, 4025],
        [7555, 4405],
      ],
    },
    {
      lane: Lane.ship,
      line: [
        [-13_595, -8595],
        [-16_625, -8455],
        [-16_685, -8415],
        [-19_225, -8725],
        [-19_595, -8895],
      ],
    },
    round(15_550, 1900, 900),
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
