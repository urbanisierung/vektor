/**
 * Port Phillip (Melbourne): park roads around a long lake, black swans and white sails on it, palms, gums and cricket grounds beside it, and the
 * glass towers of a big city over the trees. Our own arrangement.
 */
import type { BarrierSide } from "../road/barriers";
import { CLADDING, paint, seats, sheet } from "../venue/kit";
import { TIMBER } from "../venue/models/pits-parts";
import type { Side, Thing, Venue } from "../venue/plan";
import type { Circuit } from "./circuit";

const POSTS: readonly (readonly [number, Side])[] = [
  [60, "left"],
  [286, "right"],
  [640, "left"],
  [1002, "right"],
  [1146, "right"],
  [1374, "right"],
  [1790, "right"],
  [2105, "left"],
  [2385, "left"],
  [2700, "left"],
  [3209, "left"],
  [3349, "right"],
  [4029, "left"],
  [4269, "right"],
  [4545, "right"],
  [4669, "left"],
];

type Afloat = readonly [model: string, s: number, behind: number, turn: number];
/** On the lake, that is always on the right. */
const LAKE: readonly Thing[] = (
  [
    // A race of dinghies around the wide northern water, two with their spinnakers up.
    ["dinghy", 1959, 102, 1.04],
    ["dinghy-red", 2053, 53, 0.85],
    ["dinghy", 1954, 199, 0.96],
    ["dinghy", 2246, 103, 2.26],
    ["dinghy", 2326, 206, 1.99],
    ["dinghy-red", 2539, 136, -0.01],
    ["dinghy", 2583, 231, 2.77],
    ["dinghy", 2684, 147, -0.68],
    ["dinghy-red", 2675, 260, 2.46],
    ["dinghy", 1208, 219, -0.75],
    ["dinghy", 773, 118, -1.72],
    ["dinghy", 1208, 157, 2.57],
    ["dinghy-red", 2719, 74, 2.63],
    ["dinghy", 2831, 39, 2.06],
    ["rowing-eight", 3080, 39, 0.02],
    ["rowing-eight", 3275, 77, -0.41],
    ["rowing-eight", 4599, 146, 2.47],
    ["rowing-eight", 621, 183, -2.89],
    ["black-swans", 2089, 5, 0.82],
    ["black-swans", 2330, 24, 1.73],
    ["black-swans", 2700, 9, 2.11],
    ["black-swans", 2960, 12, 1.5],
    ["black-swans", 3640, 24, 1.1],
    ["black-swans", 3930, 35, 1.65],
    ["black-swans", 4150, 45, 3.11],
  ] as readonly Afloat[]
).map(([model, s, behind, turn]) => ({ model, s, side: "right", behind, turn }));

const thing = (
  model: string,
  s: number,
  side: Side,
  behind: number,
  pad?: readonly [number, number],
  turn?: number,
): Thing => ({ model, s, side, behind, ...(pad && { pad }), ...(turn && { turn }) });

const PALMS: readonly Thing[] = [
  // Thick old ones in rows along the paddock's lawn and the sweep beside the lake.
  ...[4800, 4830, 4860, 4890, 4920, 4950].map((s) => thing("palm", s, "right", 14)),
  ...[1955, 1985, 2015, 2045, 2255, 2285, 2315].map((s) => thing("palm", s, "right", 3)),
  ...[640, 672, 704, 736, 768, 800, 832].map((s) => thing("palm", s, "right", 11)),
  ...[2900, 2930, 2960, 2990, 3020, 3050].map((s) => thing("palm", s, "left", 9)),
];

const venue: Venue = {
  pits: {
    side: "right",
    from: -140,
    to: 110,
    lane: 17,
    doors: 27,
    back: 118,
    first: -105,
    bay: 18,
  },
  tribunes: [
    { kind: "main", s: 8, side: "left", behind: 5, bays: 22 },
    { kind: "open", s: -190, side: "left", behind: 5, bays: 9 },
    { kind: "roofed", s: 190, side: "left", behind: 6, bays: 6 },
    // Around the first two bends.
    { kind: "roofed", s: 344, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 474, side: "right", behind: 6, bays: 6 },
    { kind: "open", s: 562, side: "right", behind: 6, bays: 4 },
    { kind: "open", s: 960, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 1062, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 1222, side: "right", behind: 6, bays: 6 },
    { kind: "roofed", s: 1438, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 1530, side: "left", behind: 6, bays: 5 },
    { kind: "roofed", s: 1846, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 2130, side: "left", behind: 6, bays: 8 },
    { kind: "roofed", s: 2476, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 3420, side: "left", behind: 6, bays: 7 },
    { kind: "roofed", s: 4086, side: "left", behind: 6, bays: 7 },
    { kind: "open", s: 4350, side: "left", behind: 6, bays: 7 },
    { kind: "open", s: 4602, side: "right", behind: 6, bays: 6 },
    { kind: "roofed", s: 4750, side: "left", behind: 6, bays: 7 },
  ],
  banks: [
    { from: 590, to: 880, side: "left", near: 6, deep: 34, crowd: 0.24, high: 2.8 },
    { from: 1260, to: 1370, side: "left", near: 6, deep: 30, crowd: 0.24, high: 2.6 },
    { from: 1590, to: 1770, side: "left", near: 6, deep: 34, crowd: 0.24, high: 3 },
    { from: 2240, to: 2400, side: "left", near: 6, deep: 34, crowd: 0.22, high: 2.8 },
    { from: 2590, to: 2860, side: "left", near: 6, deep: 34, crowd: 0.2, high: 2.8 },
    { from: 3090, to: 3300, side: "left", near: 6, deep: 34, crowd: 0.2, high: 2.8 },
    { from: 3520, to: 3700, side: "left", near: 6, deep: 34, crowd: 0.22, high: 3 },
    { from: 3800, to: 4000, side: "left", near: 6, deep: 30, crowd: 0.2, high: 2.6 },
    { from: 4190, to: 4270, side: "left", near: 6, deep: 32, crowd: 0.24, high: 2.8 },
    { from: 4440, to: 4540, side: "right", near: 6, deep: 30, crowd: 0.24, high: 2.6 },
    { from: 4860, to: 5030, side: "left", near: 6, deep: 34, crowd: 0.24, high: 2.8 },
    // Families on the lawn between road and lake.
    { from: 2268, to: 2400, side: "right", near: 5, deep: 9, crowd: 0.16 },
    { from: 2760, to: 2880, side: "right", near: 4, deep: 7, crowd: 0.16 },
    { from: 3480, to: 3600, side: "right", near: 6, deep: 14, crowd: 0.16 },
    { from: 3820, to: 3960, side: "right", near: 6, deep: 14, crowd: 0.14 },
  ],
  things: [
    ...LAKE,
    thing("jetty", 2560, "right", 16, undefined, Math.PI),
    thing("jetty", 3700, "right", 30, undefined, Math.PI),
    thing("clubhouse", 3732, "right", 14, [28, 18]),
    // On the far side of the wide water, its veranda towards it.
    thing("clubhouse", 1665, "right", 267, [30, 18], -1.9),
    thing("clubhouse", 159, "right", 91, [30, 18], -1.12),
    thing("cricket-oval", 247, "right", 80, [118, 108]),
    thing("cricket-oval", 4660, "right", 94, [118, 108]),
    thing("marquees", 690, "right", 24, [54, 12]),
    thing("marquees", 1640, "right", 12, [54, 12]),
    thing("marquees", 4470, "left", 10, [54, 12]),
    thing("marquees", 4900, "right", 40, [54, 12]),
    thing("food-trucks", 916, "left", 14, [36, 14]),
    thing("food-trucks", 3056, "left", 40, [36, 14]),
    thing("food-trucks", 1340, "right", 12, [36, 14]),
    thing("food-trucks", 4300, "right", 20, [36, 14]),
    ...PALMS,
    { model: "screen", s: 95, side: "right", behind: 30, turn: 0.35, pad: [14, 6] },
    { model: "screen", s: 400, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 1040, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 1450, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 1850, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 2440, side: "right", behind: 9, pad: [14, 6] },
    { model: "screen", s: 4120, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 4700, side: "right", behind: 14, pad: [14, 6] },
    { model: "camera-tower", s: 372, side: "right", behind: 5 },
    { model: "camera-tower", s: 900, side: "right", behind: 5 },
    { model: "camera-tower", s: 1130, side: "left", behind: 5 },
    { model: "camera-tower", s: 1480, side: "right", behind: 5 },
    { model: "camera-tower", s: 1910, side: "left", behind: 5 },
    { model: "camera-tower", s: 2240, side: "right", behind: 4 },
    { model: "camera-tower", s: 2570, side: "left", behind: 5 },
    { model: "camera-tower", s: 3000, side: "left", behind: 5 },
    { model: "camera-tower", s: 3340, side: "right", behind: 5 },
    { model: "camera-tower", s: 3760, side: "left", behind: 5 },
    { model: "camera-tower", s: 4160, side: "right", behind: 5 },
    { model: "camera-tower", s: 4560, side: "left", behind: 5 },
    { model: "camera-tower", s: 4830, side: "right", behind: 5 },
    { model: "recovery", s: 1005, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 2210, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3470, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 1560, side: "right", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 4420, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 600, model: "bridge" },
    { s: 1680, model: "bridge" },
    { s: 3900, model: "bridge" },
    { s: 4980, model: "bridge" },
  ],
  boards: [
    { from: 420, to: 470, side: "left", brand: 4 },
    { from: 900, to: 990, side: "right", brand: 6 },
    { from: 1120, to: 1190, side: "left", brand: 0 },
    { from: 1300, to: 1390, side: "right", brand: 3 },
    { from: 1700, to: 1780, side: "right", brand: 7 },
    { from: 2320, to: 2400, side: "right", brand: 1 },
    { from: 2860, to: 2990, side: "left", brand: 5 },
    { from: 3480, to: 3560, side: "right", brand: 2 },
    { from: 3950, to: 4030, side: "right", brand: 4 },
    { from: 4500, to: 4570, side: "left", brand: 6 },
    { from: 4840, to: 4930, side: "right", brand: 0 },
  ],
  posts: POSTS,
  fields: [],
  helipad: { s: -205, side: "right", behind: 95 },
};

const concrete = (from: number, to: number) => ({ from, to, kind: "concrete" }) as const;
const left: BarrierSide = {
  base: [concrete(5073, 235), concrete(235, 5073)],
  tyres: [
    { from: 326, to: 420, rows: 3 },
    { from: 1052, to: 1130, rows: 3 },
    { from: 1424, to: 1496, rows: 2 },
    { from: 1836, to: 1910, rows: 2 },
    { from: 2440, to: 2540, rows: 2 },
    { from: 3400, to: 3480, rows: 2 },
    { from: 4076, to: 4150, rows: 3 },
    { from: 4330, to: 4430, rows: 2 },
    { from: 4730, to: 4830, rows: 2 },
  ],
  openings: [],
};
const right: BarrierSide = {
  base: [
    concrete(5073, 5169),
    { from: 5169, to: 88, kind: "none" },
    concrete(88, 235),
    concrete(235, 5073),
  ],
  tyres: [
    { from: 430, to: 530, rows: 2 },
    { from: 1200, to: 1270, rows: 2 },
    { from: 1920, to: 2000, rows: 2 },
    { from: 3270, to: 3350, rows: 2 },
    { from: 4594, to: 4664, rows: 2 },
  ],
  openings: [],
};

const GREEN: [number, number, number] = [0.012, 0.13, 0.085];
const GOLD: [number, number, number] = [0.68, 0.42, 0.035];
const BONE: [number, number, number] = [0.62, 0.61, 0.56];

export const MELBOURNE: Circuit = {
  folder: "melbourne",
  name: "Port Phillip",
  laps: 5,
  medals: { gold: 86.5, silver: 91, bronze: 97.5 },
  venue,
  barriers: {
    left,
    right,
    braking: [
      { s: 262, side: "left" },
      { s: 1027, side: "left" },
      { s: 1392, side: "left" },
      { s: 3225, side: "right" },
      { s: 4046, side: "left" },
      { s: 4560, side: "right" },
    ],
    boards: [150, 100, 50],
  },
  painted: [
    { from: 324, to: 408, side: "left", out: [1.6, 4.6] },
    { from: 420, to: 540, side: "right", out: [1.6, 4.6] },
    { from: 1048, to: 1136, side: "left", out: [1.6, 4.6] },
    { from: 1196, to: 1280, side: "right", out: [1.6, 4.6] },
    { from: 1416, to: 1500, side: "left", out: [1.6, 4.6] },
    { from: 1836, to: 1920, side: "left", out: [1.6, 4.6] },
    { from: 1916, to: 2010, side: "right", out: [1.6, 4.6] },
    { from: 2450, to: 2566, side: "left", out: [1.6, 4.6] },
    { from: 2572, to: 2650, side: "right", out: [1.6, 4.6] },
    { from: 3264, to: 3364, side: "right", out: [1.6, 4.6] },
    { from: 3398, to: 3490, side: "left", out: [1.6, 4.6] },
    { from: 4072, to: 4150, side: "left", out: [1.6, 4.6] },
    { from: 4330, to: 4440, side: "left", out: [1.6, 4.6] },
    { from: 4590, to: 4674, side: "right", out: [1.6, 4.6] },
    { from: 4730, to: 4840, side: "left", out: [1.6, 4.6] },
  ],
  humps: [
    { from: 334, to: 352, side: "right" },
    { from: 1060, to: 1080, side: "right" },
    { from: 1424, to: 1444, side: "right" },
    { from: 4080, to: 4100, side: "right" },
    { from: 4600, to: 4620, side: "left" },
  ],
  colours: {
    grass: [0.115, 0.15, 0.042],
    gravel: [0.56, 0.42, 0.2],
    kerbs: [GREEN, [0.7, 0.5, 0.06]],
    paint: [
      [0.01, 0.17, 0.17],
      [0.6, 0.59, 0.55],
    ],
  },
  look: {
    hours: {
      // Late on an afternoon in March, at 38 degrees south: the sun goes down in the west, over the bay, and stands in the north at noon.
      evening: {
        up: 21,
        from: 297,
        sun: [4.6, 3.35, 2.15],
        sky: 3.8,
        clouds: 0.27,
        haze: 0.00005,
        mist: { density: 0.00012, height: 0, depth: 50 },
      },
      noon: { up: 50, from: 8, clouds: 0.3, haze: 0.000032 },
      mist: { from: 84, mist: { density: 0.0034, height: 2, depth: 12 } },
      overcast: { from: 320, haze: 0.00009 },
      dusk: { up: 3, from: 268, clouds: 0.32, mist: { density: 0.0007, height: 0, depth: 14 } },
      // A front out of the south-west, cold and dark over the bay.
      rain: { from: 225, haze: 0.00034 },
    },
    ground: {
      turf: {
        color: [1.25, 1.16, 1.15],
        grass: { height: 0.07, color: [0.15, 0.19, 0.05], dry: 0.22 },
      },
      meadow: {
        color: [1.35, 1.12, 1.2],
        grass: { height: 0.2, color: [0.18, 0.19, 0.06], dry: 0.5 },
      },
      wood: { grass: { height: 0.18, color: [0.1, 0.12, 0.035], dry: 0.4 } },
      // The path around the lake, of crushed granite.
      stones: { color: [0.92, 0.72, 0.5], size: 0.7 },
      crowns: { color: [0.042, 0.056, 0.022] },
      asphalt: { color: [1.2, 1.18, 1.15] },
    },
    trees: { palm: [1, 1, 1.1], bush: [0.95, 0.95, 0.9] },
    // Elms and planes, a little tired after the summer; figs, dark and glossy.
    leaves: [
      [0.62, 0.7, 0.5],
      [0.4, 0.52, 0.42],
    ],
    gums: [0.68, 0.74, 0.68],
    // Green with gold, and orange with navy.
    crowd: [0.05, 0.36, 0.24, 0.95, 0.74, 0.12, 0.95, 0.5, 0.1, 0.9, 0.9, 0.88],
    city: true,
    far: "mown",
    towers: {
      glass: [
        [0.62, 0.8, 1],
        [0.95, 1.02, 1.05],
        [0.36, 0.5, 0.62],
        [0.72, 0.88, 0.86],
      ],
      tops: true,
    },
    edge: [0.62, 0.61, 0.6],
    water: true,
    ponds: [0.46, 0.56, 0.42],
    wind: [1.8, -2.4],
    venue: [
      [TIMBER, [0.5, 0.5, 0.48]],
      [CLADDING, [0.72, 0.73, 0.72]],
      [sheet([0.09, 0.095, 0.105]), [0.5, 0.52, 0.53]],
      [seats([0.24, 0.012, 0.016]), GREEN],
      [paint([0.24, 0.012, 0.016], 0.7), GREEN],
      [paint([0.24, 0.06, 0.06], 0.6), [0.06, 0.12, 0.09]],
      [seats([0.8, 0.2, 0.015]), GOLD],
      [paint([0.8, 0.2, 0.015], 0.7), GOLD],
      [paint([0.38, 0.22, 0.15], 0.6), [0.36, 0.27, 0.12]],
      [seats([0.02, 0.09, 0.32]), BONE],
    ],
  },
};
