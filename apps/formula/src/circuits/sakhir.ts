/**
 * Gulf (Sakhir): a race at night. Masts light the road all the way round, the desert behind the walls stays dark; stands and pits under roofs
 * of cloth, a tower with sails at the first bends, palms, a refinery's flares in the east and a town's lights in the north. Our own arrangement.
 */
import type { Side, Thing, Venue } from "../venue/plan";
import type { BarrierSide } from "../road/barriers";
import type { Dress } from "../land/ground";
import type { Hours } from "../sky";
import type { Circuit } from "./circuit";
import { cast, paint, sheet } from "../venue/kit";

/** As many as the sim has bits for: `Word.flags` by post. */
const POSTS: readonly (readonly [number, Side])[] = [
  [60, "left"],
  [414, "left"],
  [634, "left"],
  [920, "left"],
  [1202, "left"],
  [1549, "right"],
  [1673, "left"],
  [1917, "left"],
  [2277, "right"],
  [2680, "right"],
  [3077, "right"],
  [3401, "left"],
  [3692, "left"],
  [4120, "left"],
  [4556, "left"],
  [4910, "left"],
];

/** Palms in a row behind the wall, not quite in line. */
const row = (from: number, to: number, side: Side, behind: number, every = 13): Thing[] =>
  Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => ({
    model: "palm",
    s: from + i * every,
    side,
    behind: behind + ((i * 7) % 3) * 0.5,
    turn: i * 2.1,
  }));
/** Some together, around a place. */
const grove = (s: number, side: Side, behind: number, count: number): Thing[] =>
  Array.from({ length: count }, (_, i) => ({
    model: "palm",
    s: s + Math.cos(i * 2.4) * 3.4 * Math.sqrt(i),
    side,
    behind: behind + Math.sin(i * 2.4) * 3.4 * Math.sqrt(i),
    turn: i * 1.7,
  }));

const rest: BarrierSide["base"] = [{ from: 385, to: 5140, kind: "rail" }];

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
    { kind: "roofed", s: 252, side: "left", behind: 5, bays: 8 },
    { kind: "open", s: 382, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 494, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 700, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 1290, side: "left", behind: 6, bays: 8 },
    { kind: "open", s: 1405, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 1985, side: "left", behind: 6, bays: 5 },
    { kind: "roofed", s: 2405, side: "right", behind: 6, bays: 7 },
    { kind: "roofed", s: 3225, side: "right", behind: 6, bays: 8 },
    { kind: "open", s: 3810, side: "left", behind: 6, bays: 7 },
    { kind: "roofed", s: 4622, side: "left", behind: 6, bays: 7 },
    { kind: "open", s: 4745, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 5085, side: "left", behind: 5, bays: 8 },
  ],
  banks: [],
  things: [
    // Ahead of everybody who stands on the grid.
    { model: "sail-tower", s: 470, side: "left", behind: 78, pad: [30, 30] },
    // The horizon.
    { model: "refinery", s: 1290, side: "left", behind: 1250 },
    { model: "town", s: 1050, side: "left", behind: 6800 },
    { model: "pipeline", s: 860, side: "left", behind: 62 },
    { model: "pipeline", s: 922, side: "left", behind: 62 },
    { model: "pipeline", s: 984, side: "left", behind: 62 },
    { model: "pipeline", s: 1046, side: "left", behind: 62 },
    ...row(150, 384, "right", 5),
    ...row(4830, 5020, "left", 6),
    ...row(4850, 5080, "right", 6),
    ...row(3950, 4150, "left", 7, 16),
    ...grove(640, "right", 16, 7),
    ...grove(1480, "left", 18, 8),
    ...grove(2160, "left", 14, 6),
    ...grove(3420, "right", 16, 6),
    ...grove(4520, "left", 18, 8),
    { model: "screen", s: 128, side: "right", behind: 12, turn: 0.3, pad: [14, 6] },
    { model: "screen", s: 560, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 1330, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 2010, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 2420, side: "left", behind: 10, pad: [14, 6] },
    { model: "screen", s: 3230, side: "left", behind: 14, pad: [14, 6] },
    { model: "screen", s: 4640, side: "right", behind: 12, pad: [14, 6] },
    { model: "camera-tower", s: 410, side: "right", behind: 7 },
    { model: "camera-tower", s: 800, side: "right", behind: 6 },
    { model: "camera-tower", s: 1180, side: "right", behind: 6 },
    { model: "camera-tower", s: 1720, side: "left", behind: 6 },
    { model: "camera-tower", s: 2230, side: "left", behind: 6 },
    { model: "camera-tower", s: 2820, side: "right", behind: 6 },
    { model: "camera-tower", s: 3480, side: "right", behind: 6 },
    { model: "camera-tower", s: 4300, side: "right", behind: 6 },
    { model: "camera-tower", s: 4560, side: "right", behind: 6 },
    { model: "recovery", s: 760, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 2130, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3960, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 1440, side: "right", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 4480, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 1000, model: "bridge" },
    { s: 2900, model: "bridge" },
    { s: 4250, model: "bridge" },
  ],
  boards: [
    { from: 600, to: 660, side: "right", brand: 4 },
    { from: 820, to: 900, side: "left", brand: 0 },
    { from: 1100, to: 1180, side: "right", brand: 6 },
    { from: 1590, to: 1670, side: "left", brand: 1 },
    { from: 1730, to: 1810, side: "right", brand: 7 },
    { from: 2080, to: 2150, side: "left", brand: 3 },
    { from: 2540, to: 2640, side: "right", brand: 5 },
    { from: 2960, to: 3060, side: "left", brand: 2 },
    { from: 3440, to: 3560, side: "left", brand: 0 },
    { from: 3640, to: 3690, side: "left", brand: 4 },
    { from: 4170, to: 4240, side: "left", brand: 6 },
    { from: 4380, to: 4470, side: "right", brand: 1 },
    { from: 5080, to: 5140, side: "right", brand: 3 },
  ],
  posts: POSTS,
  tents: true,
  masts: { every: 42, behind: 3, roofs: 7 },
  fields: [{ kind: "parking", at: [-560, 60], size: [170, 150], yaw: 0.05 }],
  helipad: { s: -205, side: "right", behind: 95 },
};

const HOURS: Hours = {
  // An hour after sunset: a last band of light in the west, stars.
  dusk: {
    up: 4,
    from: 285,
    sun: [0, 0, 0],
    sky: 0.5,
    clouds: 0,
    haze: 0.00004,
    mist: { density: 0, height: 0, depth: 40 },
    exposure: 1.85,
    lamps: 1,
    night: 0.12,
  },
  // Half an hour before it: lamps already burn, the dust is gold.
  evening: {
    up: 8,
    from: 262,
    sun: [4.4, 2.6, 1.3],
    clouds: 0.16,
    haze: 0.00011,
    mist: { density: 0.0004, height: 10, depth: 60 },
    lamps: 0.12,
  },
  // White, hot, and dust in the air.
  noon: {
    up: 62,
    from: 185,
    sun: [4, 3.75, 3.35],
    clouds: 0,
    haze: 0.0002,
    mist: { density: 0.0004, height: 10, depth: 80 },
  },
  mist: { from: 96, mist: { density: 0.0028, height: 4, depth: 40 } },
  overcast: { sun: [1.1, 1, 0.86], clouds: 0.85, haze: 0.00022 },
};

const bare = { grass: undefined, dense: 0 };
const SAND: Dress = {
  turf: { layer: "crop", color: [0.8, 0.66, 0.46], ...bare },
  // Stony plain, bare sand, tufts on sand, low scrub: `dunes` in country.py.
  meadow: { layer: "gravel", color: [1.05, 0.88, 0.66], size: 2.4, ...bare },
  wheat: { color: [0.86, 0.71, 0.5], ...bare },
  barley: {
    color: [0.74, 0.61, 0.43],
    size: 1.7,
    grass: { height: 0.22, color: [0.27, 0.25, 0.13], dry: 0.9 },
    dense: 14,
  },
  maize: {
    color: [0.62, 0.52, 0.36],
    grass: { height: 0.42, color: [0.17, 0.18, 0.1], dry: 0.5 },
    dense: 70,
  },
  wood: { layer: "soil", color: [2.6, 3.2, 3.4], ...bare },
  gravel: { color: [0.95, 0.82, 0.62] },
  soil: { color: [2.2, 2.6, 2.7] },
  crowns: { color: [0.05, 0.062, 0.034] },
  rock: { color: [0.52, 0.43, 0.3] },
};

export const SAKHIR: Circuit = {
  folder: "sakhir",
  name: "Gulf",
  laps: 5,
  medals: { gold: 91, silver: 95.5, bronze: 103 },
  venue,
  barriers: {
    left: {
      base: [{ from: 5140, to: 385, kind: "concrete" }, ...rest],
      tyres: [
        { from: 462, to: 540, rows: 3 },
        { from: 1255, to: 1340, rows: 3 },
        { from: 1960, to: 2050, rows: 3 },
        { from: 3780, to: 3900, rows: 2 },
        { from: 4595, to: 4670, rows: 3 },
      ],
      openings: [760, 1100, 1500, 1860, 2300, 2700, 3000, 3380, 3660, 4080, 4400, 4980],
    },
    right: {
      base: [
        { from: 5140, to: 5236, kind: "concrete" },
        { from: 5236, to: 88, kind: "none" },
        { from: 88, to: 385, kind: "concrete" },
        ...rest,
      ],
      tyres: [
        { from: 570, to: 640, rows: 2 },
        { from: 1735, to: 1815, rows: 2 },
        { from: 2370, to: 2480, rows: 3 },
        { from: 3190, to: 3350, rows: 2 },
      ],
      openings: [480, 860, 1240, 1560, 1900, 2250, 2700, 3000, 3560, 3900, 4200, 4800],
    },
    braking: [
      { s: 439, side: "left" },
      { s: 1227, side: "left" },
      { s: 2302, side: "right" },
      { s: 3102, side: "right" },
      { s: 4581, side: "left" },
    ],
    boards: [150, 100, 50],
  },
  // Wide asphalt outside of the bends, half of it in stripes.
  painted: [
    { from: 456, to: 572, side: "left", out: [2.2, 9.5] },
    { from: 556, to: 660, side: "right", out: [2.2, 9.5] },
    { from: 1252, to: 1380, side: "left", out: [2.2, 12] },
    { from: 1596, to: 1724, side: "left", out: [2.2, 8] },
    { from: 1720, to: 1840, side: "right", out: [2.2, 8] },
    { from: 1964, to: 2092, side: "left", out: [2.2, 10] },
    { from: 2356, to: 2532, side: "right", out: [2.2, 10] },
    { from: 3180, to: 3412, side: "right", out: [2.2, 8] },
    { from: 3476, to: 3648, side: "left", out: [2.2, 8] },
    { from: 3768, to: 3948, side: "left", out: [2.2, 10] },
    { from: 4592, to: 4700, side: "left", out: [2.2, 11] },
  ],
  humps: [],
  colours: {
    // Raked sand in the run-off and beside the road.
    gravel: [0.5, 0.41, 0.29],
    grass: [0.5, 0.41, 0.29],
    kerbs: [
      [0.4, 0.02, 0.03],
      [0.68, 0.68, 0.65],
    ],
    paint: [
      [0.015, 0.17, 0.12],
      [0.55, 0.53, 0.47],
    ],
  },
  look: {
    first: "dusk",
    verge: "gravel",
    hours: HOURS,
    ground: SAND,
    sand: true,
    offshore: {
      clarity: [0.55, 0.8, 0.78],
      colour: [0.03, 0.09, 0.1],
      ships: [
        [-9000, 3000, 0.4],
        [-7500, -3500, 1.2],
      ],
    },
    // White robes, and red; white, and the bright shirts of the guests.
    crowd: [0.93, 0.91, 0.87, 0.72, 0.09, 0.12, 0.88, 0.87, 0.84, 0.1, 0.45, 0.62],
    leaves: [
      [0.5, 0.55, 0.42],
      [0.56, 0.58, 0.46],
    ],
    trees: { leaves: [0.72, 0.72, 0.6], bush: [0.95, 0.85, 0.75] },
    houses: {
      wall0: [0.78, 0.72, 0.6],
      wall1: [0.7, 0.62, 0.48],
      wall2: [0.62, 0.53, 0.4],
      wall3: [0.72, 0.68, 0.6],
      wall4: [0.8, 0.77, 0.7],
      roofRed: [0.55, 0.49, 0.4],
      roofGrey: [0.5, 0.46, 0.4],
    },
    roofs: 3,
    venue: [
      [sheet([0.62, 0.64, 0.66]), [0.78, 0.76, 0.7]],
      [sheet([0.09, 0.095, 0.105]), [0.5, 0.45, 0.37]],
      [paint([0.42, 0.5, 0.55], 0.2), [0.72, 0.7, 0.65]],
      [paint([0.23, 0.11, 0.045], 0.7), [0.6, 0.57, 0.5]],
      [cast([0.45, 0.44, 0.42]), [0.6, 0.55, 0.46]],
    ],
  },
};
