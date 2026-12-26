/**
 * Monza: a royal park with old trees right behind the rails. Long open stands of the old kind along the straights, people behind fences
 * between the trunks, and the banked oval of long ago, which crosses the road at 3352. Our own arrangement.
 */
import { CLADDING, paint, seats } from "../venue/kit";
import type { Side, Venue } from "../venue/plan";
import type { Circuit } from "./circuit";
import line from "./monza-oval.json";

/** As many as the sim has bits for: `Word.flags` by post. */
const POSTS: readonly (readonly [number, Side])[] = [
  [100, "left"],
  [345, "left"],
  [640, "right"],
  [815, "left"],
  [1110, "right"],
  [1470, "right"],
  [1840, "left"],
  [2005, "left"],
  [2215, "right"],
  [2430, "left"],
  [2580, "right"],
  [2765, "left"],
  [3230, "right"],
  [3650, "left"],
  [3975, "left"],
  [4840, "right"],
];

const venue: Venue = {
  pits: {
    side: "right",
    from: -215,
    to: 166,
    lane: 17,
    doors: 27,
    back: 118,
    first: -162,
    bay: 18,
  },
  tribunes: [
    { kind: "main", s: -49, side: "left", behind: 5, bays: 22 },
    { kind: "open", s: 215, side: "left", behind: 5, bays: 16 },
    { kind: "open", s: 436, side: "left", behind: 5, bays: 12 },
    { kind: "roofed", s: 590, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 890, side: "left", behind: 6, bays: 8 },
    { kind: "open", s: 1890, side: "right", behind: 6, bays: 6 },
    { kind: "roofed", s: 2350, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 2650, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 3700, side: "right", behind: 6, bays: 6 },
    { kind: "open", s: 3790, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 4070, side: "right", behind: 5, bays: 14 },
    { kind: "open", s: 4715, side: "left", behind: 5, bays: 18 },
    { kind: "roofed", s: 4960, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 5130, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 5400, side: "left", behind: 5, bays: 14 },
  ],
  banks: [
    { from: 830, to: 1080, side: "right", near: 4, deep: 14, crowd: 0.3 },
    { from: 960, to: 1200, side: "left", near: 4, deep: 13, crowd: 0.26 },
    { from: 1780, to: 1850, side: "right", near: 4, deep: 16, crowd: 0.3 },
    { from: 1960, to: 2120, side: "right", near: 4, deep: 18, crowd: 0.3 },
    { from: 2430, to: 2590, side: "left", near: 4, deep: 13, crowd: 0.28 },
    { from: 2700, to: 2860, side: "left", near: 4, deep: 14, crowd: 0.26 },
    { from: 3170, to: 3300, side: "right", near: 5, deep: 14, crowd: 0.24 },
    { from: 3490, to: 3650, side: "right", near: 4, deep: 16, crowd: 0.28 },
    { from: 3860, to: 4030, side: "left", near: 4, deep: 24, crowd: 0.3 },
    { from: 4110, to: 4330, side: "left", near: 5, deep: 26, crowd: 0.26 },
    { from: 5015, to: 5070, side: "left", near: 5, deep: 22, crowd: 0.3 },
    { from: 5180, to: 5290, side: "left", near: 5, deep: 22, crowd: 0.3 },
  ],
  things: [
    { model: "screen", s: 95, side: "right", behind: 40, turn: 0.35 },
    { model: "screen", s: 640, side: "right", behind: 14 },
    { model: "screen", s: 1050, side: "right", behind: 22 },
    { model: "screen", s: 1940, side: "left", behind: 9 },
    { model: "screen", s: 2340, side: "right", behind: 14 },
    { model: "screen", s: 2640, side: "right", behind: 14 },
    { model: "screen", s: 3730, side: "right", behind: 32 },
    { model: "screen", s: 4230, side: "right", behind: 14 },
    { model: "screen", s: 4960, side: "right", behind: 16 },
    { model: "camera-tower", s: 520, side: "right", behind: 7 },
    { model: "camera-tower", s: 800, side: "right", behind: 6 },
    { model: "camera-tower", s: 1400, side: "left", behind: 6 },
    { model: "camera-tower", s: 1990, side: "left", behind: 6 },
    { model: "camera-tower", s: 2290, side: "left", behind: 6 },
    { model: "camera-tower", s: 2700, side: "right", behind: 6 },
    { model: "camera-tower", s: 3440, side: "left", behind: 6 },
    { model: "camera-tower", s: 3900, side: "right", behind: 7 },
    { model: "camera-tower", s: 4590, side: "left", behind: 7 },
    { model: "camera-tower", s: 5080, side: "left", behind: 7 },
    { model: "recovery", s: 720, side: "left", behind: 10, pad: [12, 8] },
    { model: "recovery", s: 1960, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 2440, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3920, side: "right", behind: 14, pad: [12, 8] },
    { model: "recovery", s: 4900, side: "right", behind: 10, pad: [12, 8] },
    { model: "ambulance", s: 1100, side: "left", behind: 20, pad: [10, 8] },
    { model: "ambulance", s: 2760, side: "right", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 4350, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 1600, model: "bridge" },
    { s: 4470, model: "bridge" },
  ],
  boards: [
    { from: 520, to: 670, side: "right", brand: 0 },
    { from: 780, to: 830, side: "left", brand: 1 },
    { from: 1300, to: 1460, side: "right", brand: 2 },
    { from: 1700, to: 1830, side: "left", brand: 3 },
    { from: 2130, to: 2210, side: "right", brand: 4 },
    { from: 2245, to: 2310, side: "left", brand: 5 },
    { from: 2870, to: 3000, side: "left", brand: 6 },
    { from: 3560, to: 3640, side: "left", brand: 7 },
    { from: 4500, to: 4600, side: "left", brand: 1 },
    { from: 4720, to: 4830, side: "right", brand: 2 },
    { from: 5075, to: 5090, side: "left", brand: 0 },
    { from: 5260, to: 5380, side: "right", brand: 3 },
  ],
  posts: POSTS,
  fields: [
    { kind: "camping", at: [40, 420], size: [170, 120], yaw: -0.1 },
    { kind: "parking", at: [20, 760], size: [190, 130], yaw: -0.1 },
  ],
  helipad: { s: -262, side: "right", behind: 95 },
  banking: { line, over: 3352 },
};

export const MONZA: Circuit = {
  folder: "monza",
  name: "Lombardy",
  laps: 5,
  medals: { gold: 81, silver: 85.5, bronze: 92 },
  venue,
  barriers: {
    left: {
      base: [
        { from: 5529, to: 385, kind: "concrete" },
        { from: 385, to: 5529, kind: "rail" },
      ],
      tyres: [
        { from: 650, to: 728, rows: 3 },
        { from: 1925, to: 1985, rows: 3 },
        { from: 2290, to: 2410, rows: 3 },
        { from: 2625, to: 2725, rows: 3 },
        { from: 3750, to: 3850, rows: 3 },
        { from: 4880, to: 5060, rows: 3 },
      ],
      openings: [540, 950, 1250, 1600, 2130, 2500, 2850, 3100, 3500, 4100, 4450, 5300],
    },
    right: {
      base: [
        { from: 5529, to: 5625, kind: "concrete" },
        { from: 5625, to: 31, kind: "none" },
        { from: 31, to: 385, kind: "concrete" },
        { from: 385, to: 5529, kind: "rail" },
      ],
      tyres: [
        { from: 768, to: 830, rows: 2 },
        { from: 1865, to: 1935, rows: 3 },
        { from: 3665, to: 3745, rows: 3 },
        { from: 3875, to: 3960, rows: 3 },
      ],
      openings: [600, 900, 1200, 1550, 2100, 2440, 2760, 3050, 3450, 4350, 4900, 5200],
    },
    braking: [
      { s: 570, side: "left" },
      { s: 1790, side: "right" },
      { s: 2170, side: "left" },
      { s: 2540, side: "left" },
      { s: 3590, side: "right" },
      { s: 4760, side: "left" },
    ],
    boards: [150, 100, 50],
  },
  // Where cars run wide.
  painted: [
    { from: 640, to: 725, side: "left", out: [2.4, 13] },
    { from: 722, to: 805, side: "right", out: [2.4, 10] },
    { from: 1852, to: 1935, side: "right", out: [2.4, 8] },
    { from: 3872, to: 4010, side: "right", out: [2.4, 10] },
    { from: 4850, to: 5060, side: "left", out: [2.4, 9] },
  ],
  humps: [
    { from: 660, to: 692, side: "right" },
    { from: 756, to: 788, side: "left" },
    { from: 1866, to: 1894, side: "left" },
    { from: 1918, to: 1946, side: "right" },
    { from: 3662, to: 3690, side: "left" },
    { from: 3734, to: 3762, side: "right" },
    { from: 3858, to: 3886, side: "left" },
  ],
  colours: {
    grass: [0.135, 0.135, 0.045],
    gravel: [0.43, 0.365, 0.27],
    paint: [
      [0.02, 0.13, 0.055],
      [0.6, 0.57, 0.48],
    ],
  },
  look: {
    // A late September afternoon: dust and the breath of the wood in the light, which falls across the straights.
    hours: {
      evening: {
        up: 17,
        from: 258,
        sun: [4.9, 3.35, 1.95],
        clouds: 0.24,
        haze: 0.00012,
        mist: { density: 0.0005, height: 6, depth: 45 },
      },
      noon: { up: 44, haze: 0.00009, clouds: 0.25 },
      mist: { from: 98 },
      dusk: { from: 276 },
    },
    ground: {
      turf: {
        color: [1.95, 1.34, 0.95],
        grass: { height: 0.07, color: [0.185, 0.175, 0.055], dry: 0.55 },
      },
      mown: {
        color: [1.6, 1.35, 1.05],
        grass: { height: 0.09, color: [0.19, 0.2, 0.06], dry: 0.45 },
      },
      meadow: {
        color: [1.3, 1.08, 0.95],
        grass: { height: 0.42, color: [0.2, 0.2, 0.065], dry: 0.65 },
      },
      grass: {
        color: [1.35, 1.1, 0.95],
        grass: { height: 0.46, color: [0.2, 0.2, 0.065], dry: 0.6 },
      },
      wood: {
        color: [1.12, 0.96, 0.74],
        grass: { height: 0.2, color: [0.1, 0.11, 0.035], dry: 0.35 },
      },
      // Ripe, and what the harvest has left.
      maize: {
        color: [0.27, 0.22, 0.085],
        grass: { height: 0.6, color: [0.21, 0.18, 0.06], dry: 0.7 },
      },
      wheat: {
        color: [0.5, 0.4, 0.2],
        grass: { height: 0.16, color: [0.36, 0.29, 0.13], dry: 1 },
      },
    },
    leaves: [
      [0.78, 0.76, 0.62],
      [0.98, 0.72, 0.42],
    ],
    // Yellow plaster, brick and clay tiles.
    houses: {
      wall0: [0.8, 0.68, 0.44],
      wall1: [0.8, 0.6, 0.28],
      wall2: [0.76, 0.48, 0.2],
      wall3: [0.42, 0.18, 0.11],
      wall4: [0.76, 0.56, 0.42],
      roofRed: [0.29, 0.125, 0.07],
      roofGrey: [0.23, 0.11, 0.07],
    },
    venue: [
      [CLADDING, [0.62, 0.46, 0.22]],
      [paint([0.23, 0.11, 0.045], 0.7), [0.27, 0.09, 0.05]],
      [seats([0.012, 0.035, 0.16]), [0.03, 0.1, 0.045]],
      [seats([0.04, 0.14, 0.4]), [0.2, 0.19, 0.12]],
      [paint([0.025, 0.065, 0.2], 0.6), [0.07, 0.12, 0.065]],
    ],
    crowd: [0.8, 0.07, 0.06, 0.95, 0.75, 0.12, 0.93, 0.91, 0.86, 0.78, 0.1, 0.08],
  },
};
