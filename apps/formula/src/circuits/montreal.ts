/**
 * Saint Lawrence (Montreal): a park on a narrow island, the river on one side and a long rowing basin on the other, concrete close to the road, a
 * white wall after the last chicane; across the water a city, a steel bridge and what a world's fair left behind. Our own arrangement.
 */
import type { BarrierSide } from "../road/barriers";
import type { Side, Thing, Venue } from "../venue/plan";
import type { Circuit } from "./circuit";
import { cast, sheet } from "../venue/kit";

const POSTS: readonly (readonly [number, Side])[] = [
  [60, "right"],
  [238, "right"],
  [470, "left"],
  [698, "left"],
  [969, "right"],
  [1221, "right"],
  [1600, "left"],
  [1985, "left"],
  [2320, "left"],
  [2648, "left"],
  [2784, "left"],
  [3050, "left"],
  [3320, "left"],
  [3590, "left"],
  [3852, "left"],
  [4060, "right"],
];

/** Buoys of the rowing course, a hundred metres each, all along the basin beside the return straight. */
const COURSE: readonly Thing[] = [3300, 3400, 3500, 3600, 3700, 3800].map((s) => ({
  model: "rowing-course",
  s,
  side: "left",
  behind: 68,
}));
/** Under way on the river. */
const SAILS: readonly Thing[] = [
  [1480, 210, 0.7],
  [1560, 330, 0.9],
  [1625, 170, 0.5],
  [1700, 420, 0.8],
  [1790, 260, 0.6],
  [1880, 180, 1],
  [700, 260, 0.4],
  [620, 380, 0.7],
  [560, 200, 0.5],
].map(([s, behind, turn]) => ({
  model: "sailboat",
  s: s!,
  side: "left",
  behind: behind!,
  turn: turn!,
}));

const venue: Venue = {
  pits: {
    side: "right",
    from: -140,
    to: 110,
    lane: 17,
    doors: 27,
    back: 90,
    first: -105,
    bay: 18,
  },
  tribunes: [
    { kind: "main", s: 8, side: "left", behind: 5, bays: 22 },
    { kind: "roofed", s: 214, side: "left", behind: 6, bays: 6 },
    // Around the first two bends.
    { kind: "open", s: 336, side: "left", behind: 6, bays: 5 },
    { kind: "roofed", s: 420, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 818, side: "right", behind: 6, bays: 6 },
    { kind: "open", s: 900, side: "left", behind: 6, bays: 7 },
    { kind: "roofed", s: 1290, side: "right", behind: 6, bays: 6 },
    { kind: "open", s: 1346, side: "left", behind: 6, bays: 4 },
    { kind: "open", s: 2180, side: "left", behind: 6, bays: 6 },
    // The hairpin, from three sides.
    { kind: "open", s: 2420, side: "left", behind: 6, bays: 8 },
    { kind: "roofed", s: 2530, side: "left", behind: 6, bays: 8 },
    { kind: "open", s: 2632, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 2737, side: "left", behind: 6, bays: 7 },
    { kind: "open", s: 2824, side: "left", behind: 6, bays: 7 },
    { kind: "roofed", s: 2925, side: "left", behind: 6, bays: 7 },
    // Outside of the last chicane.
    { kind: "open", s: 3998, side: "left", behind: 6, bays: 4 },
    { kind: "roofed", s: 4082, side: "left", behind: 6, bays: 6 },
  ],
  banks: [
    { from: 520, to: 690, side: "right", near: 6, deep: 38, crowd: 0.24, high: 3.2 },
    { from: 1010, to: 1140, side: "right", near: 6, deep: 42, crowd: 0.24, high: 3.6 },
    { from: 1680, to: 1890, side: "right", near: 6, deep: 42, crowd: 0.2, high: 3.4 },
    { from: 2400, to: 2456, side: "right", near: 6, deep: 24, crowd: 0.2, high: 2.4 },
    { from: 3370, to: 3600, side: "right", near: 6, deep: 40, crowd: 0.2, high: 3.4 },
  ],
  things: [
    // Turned so that their x runs from west to east.
    { model: "steel-bridge", s: 2720, side: "left", behind: 400, turn: 2.901 },
    { model: "river-skyline", s: 1532, side: "left", behind: 2560 },
    { model: "silos", s: 1416, side: "left", behind: 1460 },
    { model: "port-crane", s: 1500, side: "left", behind: 1150, turn: 0.2 },
    { model: "port-crane", s: 1540, side: "left", behind: 1160, turn: -0.1 },
    { model: "port-crane", s: 1700, side: "left", behind: 1140, turn: 0.4 },
    { model: "pavilion", s: 2028, side: "left", behind: 300, pad: [84, 84] },
    { model: "freighter", s: 3700, side: "left", behind: 232 },
    ...COURSE,
    ...SAILS,
    { model: "tents", s: 1190, side: "right", behind: 84, pad: [62, 20] },
    { model: "tents", s: 3300, side: "right", behind: 36, pad: [62, 20] },
    { model: "screen", s: 95, side: "right", behind: 30, turn: 0.35, pad: [14, 6] },
    { model: "screen", s: 420, side: "right", behind: 9, pad: [14, 6] },
    { model: "screen", s: 900, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 1330, side: "left", behind: 40, pad: [14, 6] },
    { model: "screen", s: 2400, side: "right", behind: 9, pad: [14, 6] },
    { model: "screen", s: 4050, side: "right", behind: 9, pad: [14, 6] },
    { model: "camera-tower", s: 380, side: "right", behind: 5 },
    { model: "camera-tower", s: 755, side: "right", behind: 5 },
    { model: "camera-tower", s: 1220, side: "right", behind: 5 },
    { model: "camera-tower", s: 1465, side: "right", behind: 5 },
    { model: "camera-tower", s: 2065, side: "right", behind: 5 },
    { model: "camera-tower", s: 2590, side: "left", behind: 4 },
    { model: "camera-tower", s: 3180, side: "left", behind: 5 },
    { model: "camera-tower", s: 3620, side: "right", behind: 5 },
    { model: "camera-tower", s: 3930, side: "right", behind: 5 },
    { model: "recovery", s: 960, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 1660, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3340, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 2320, side: "left", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 3650, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 500, model: "bridge" },
    { s: 1200, model: "bridge" },
    { s: 4125, model: "bridge" },
  ],
  boards: [
    { from: 285, to: 335, side: "right", brand: 4 },
    { from: 470, to: 560, side: "left", brand: 6 },
    { from: 845, to: 890, side: "right", brand: 0 },
    { from: 1080, to: 1170, side: "left", brand: 3 },
    { from: 1480, to: 1560, side: "right", brand: 7 },
    { from: 1900, to: 1970, side: "right", brand: 1 },
    { from: 2240, to: 2340, side: "right", brand: 5 },
    { from: 3000, to: 3090, side: "left", brand: 2 },
    { from: 3260, to: 3370, side: "right", brand: 4 },
    { from: 3700, to: 3800, side: "right", brand: 6 },
  ],
  posts: POSTS,
  fields: [
    { kind: "camping", at: [-45, 300], size: [76, 84], yaw: 0 },
    { kind: "parking", at: [30, -452], size: [36, 96], yaw: 0.2 },
  ],
  helipad: { s: 3664, side: "right", behind: 60 },
};

const concrete = (from: number, to: number) => ({ from, to, kind: "concrete" }) as const;
const left: BarrierSide = {
  base: [concrete(4132, 210), concrete(210, 4132)],
  tyres: [
    { from: 338, to: 430, rows: 3 },
    { from: 730, to: 786, rows: 2 },
    { from: 1005, to: 1070, rows: 2 },
    { from: 1350, to: 1440, rows: 3 },
    { from: 2020, to: 2076, rows: 2 },
    { from: 2692, to: 2800, rows: 3 },
    { from: 3892, to: 3944, rows: 2 },
  ],
  openings: [],
};
const right: BarrierSide = {
  base: [
    concrete(4132, 4228),
    { from: 4228, to: 88, kind: "none" },
    concrete(88, 210),
    concrete(210, 4132),
  ],
  tyres: [
    { from: 276, to: 340, rows: 2 },
    { from: 800, to: 866, rows: 2 },
    { from: 1262, to: 1338, rows: 2 },
    { from: 2084, to: 2164, rows: 2 },
  ],
  openings: [],
  white: [{ from: 3934, to: 4060 }],
};

export const MONTREAL: Circuit = {
  folder: "montreal",
  name: "Saint Lawrence",
  laps: 6,
  medals: { gold: 71.5, silver: 75, bronze: 81 },
  venue,
  barriers: {
    left,
    right,
    braking: [
      { s: 240, side: "right" },
      { s: 690, side: "left" },
      { s: 1215, side: "right" },
      { s: 1975, side: "left" },
      { s: 2630, side: "left" },
      { s: 3830, side: "left" },
    ],
    boards: [150, 100, 50],
  },
  painted: [
    { from: 350, to: 430, side: "left", out: [1.8, 5.4] },
    { from: 734, to: 790, side: "left", out: [2.4, 5.6] },
    { from: 802, to: 870, side: "right", out: [2.4, 5.6] },
    { from: 1360, to: 1440, side: "left", out: [2.4, 5.6] },
    { from: 2084, to: 2160, side: "right", out: [2.4, 5.6] },
    { from: 2706, to: 2796, side: "left", out: [2.4, 5.6] },
    { from: 3886, to: 3944, side: "left", out: [2.4, 5.6] },
  ],
  humps: [
    { from: 716, to: 740, side: "right" },
    { from: 788, to: 812, side: "left" },
    { from: 990, to: 1010, side: "right" },
    { from: 2004, to: 2026, side: "right" },
    { from: 2070, to: 2096, side: "left" },
    { from: 3870, to: 3894, side: "right" },
    { from: 3926, to: 3950, side: "left" },
  ],
  colours: {
    grass: [0.082, 0.138, 0.032],
    gravel: [0.4, 0.38, 0.34],
    kerbs: [
      [0.46, 0.03, 0.022],
      [0.64, 0.63, 0.6],
    ],
    paint: [
      [0.02, 0.1, 0.24],
      [0.6, 0.6, 0.58],
    ],
  },
  look: {
    hours: {
      // Half past seven in June, seen over the river: clear air from the north, the sun over the city.
      evening: {
        up: 11,
        from: 281,
        sun: [4.7, 2.95, 1.75],
        sky: 3.9,
        clouds: 0.3,
        haze: 0.00004,
        mist: { density: 0.0001, height: -4, depth: 40 },
      },
      noon: { up: 62, from: 190, clouds: 0.34, haze: 0.000022 },
      mist: { from: 66, mist: { density: 0.0034, height: -2, depth: 14 } },
      overcast: { haze: 0.00008 },
      dusk: {
        up: 2.4,
        from: 300,
        sun: [2.9, 1.0, 0.5],
        clouds: 0.34,
        haze: 0.00005,
        mist: { density: 0.0006, height: -6, depth: 18 },
      },
    },
    ground: {
      turf: {
        color: [0.9, 1.08, 0.86],
        grass: { height: 0.07, color: [0.1, 0.2, 0.035], dry: 0 },
      },
      meadow: {
        color: [0.88, 1.06, 0.84],
        grass: { height: 0.3, color: [0.11, 0.2, 0.04], flowers: [0.8, 0.8, 0.74], dry: 0.1 },
      },
      wood: {
        grass: { height: 0.24, color: [0.055, 0.12, 0.025], dry: 0 },
      },
      // Blocks of grey limestone along the water.
      stones: { color: [0.92, 0.9, 0.86], size: 2.6 },
      crowns: { color: [0.034, 0.062, 0.018] },
      rock: { color: [0.2, 0.2, 0.19] },
    },
    trees: { leaves: [1.02, 1.12, 0.86], bush: [0.95, 1.08, 0.85] },
    // Maple, and poplars and silver maples between them, greyer and lighter.
    leaves: [
      [0.62, 0.8, 0.6],
      [0.8, 0.92, 0.8],
    ],
    // Red with white, and blue with white.
    crowd: [0.8, 0.06, 0.07, 0.94, 0.93, 0.9, 0.1, 0.24, 0.58, 0.9, 0.91, 0.92],
    houses: {
      wall0: [0.5, 0.24, 0.17],
      wall1: [0.42, 0.2, 0.15],
      wall2: [0.6, 0.55, 0.47],
      wall3: [0.44, 0.43, 0.41],
      wall4: [0.74, 0.73, 0.7],
      roofRed: [0.09, 0.085, 0.085],
      roofGrey: [0.12, 0.12, 0.125],
      boards: [0.3, 0.29, 0.27],
    },
    roofs: 20,
    water: true,
    venue: [
      [sheet([0.09, 0.095, 0.105]), [0.5, 0.52, 0.54]],
      [cast([0.45, 0.44, 0.42]), [0.5, 0.49, 0.47]],
    ],
  },
};
