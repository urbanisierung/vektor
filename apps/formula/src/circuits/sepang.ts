/**
 * Sepang: a wide road through low hills of oil palms. One long stand serves two straights, back to back, under pleated roofs of woven bands on
 * hands of bamboo; a round tower like a basket stands where the last bend turns around its end. Heat, high clouds, and the rain that
 * comes over the hills as a wall. Our own arrangement.
 */
import { CAST, CLADDING, DARK_CLADDING, paint, seats } from "../venue/kit";
import { TIMBER } from "../venue/models/pits-parts";
import type { Side, Venue } from "../venue/plan";
import type { Circuit } from "./circuit";

type Things = Venue["things"];

const LEAF: [number, number, number] = [0.02, 0.13, 0.09];
const SUN: [number, number, number] = [0.62, 0.33, 0.03];
const SAND: [number, number, number] = [0.34, 0.31, 0.25];

/** Things in a row along the road: model, from, to, metres from one to the next, side, metres behind the wall, turn. */
const row = (
  model: string,
  from: number,
  to: number,
  every: number,
  side: Side,
  behind: number,
  turn = 0,
): Things =>
  Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => ({
    model,
    s: from + i * every,
    side,
    behind,
    turn,
  }));

/** Where cars run wide: painted bars on the asphalt. */
const WIDE = [
  [628, 770, "left"],
  [780, 880, "right"],
  [890, 1010, "left"],
  [1060, 1225, "left"],
  [1560, 1665, "left"],
  [1910, 2130, "right"],
  [2165, 2320, "left"],
  [2545, 2640, "left"],
  [2660, 2745, "left"],
  [3130, 3240, "right"],
  [3340, 3590, "left"],
  [3825, 3940, "right"],
  [4095, 4290, "left"],
  [5105, 5250, "right"],
] as const satisfies readonly (readonly [number, number, Side])[];

const venue: Venue = {
  pits: {
    side: "right",
    from: -140,
    to: 110,
    lane: 17,
    doors: 27,
    back: 98,
    first: -105,
    bay: 18,
    roof: "wing",
  },
  sails: true,
  storms: true,
  runway: {
    at: [-3500, -1370],
    heading: 146,
    parked: [
      [-1950, 1490, 56],
      [-1902, 1562, 56],
      [-1806, 1706, 56],
    ],
  },
  tribunes: [
    // The long stand, back to back: the start straight, and the one before it.
    { kind: "main", s: 72, side: "left", behind: 3.1, bays: 48, level: 16 },
    { kind: "main", s: 4560, side: "left", behind: 3.1, bays: 32, level: 16 },
    { kind: "open", s: 4850, side: "left", behind: 3.1, bays: 13 },
    { kind: "roofed", s: 560, side: "left", behind: 6, bays: 9 },
    { kind: "roofed", s: 664, side: "left", behind: 8, bays: 4 },
    { kind: "open", s: 850, side: "right", behind: 6, bays: 6 },
    { kind: "open", s: 1130, side: "left", behind: 6, bays: 8 },
    { kind: "roofed", s: 1590, side: "left", behind: 6, bays: 7 },
    { kind: "open", s: 1980, side: "right", behind: 6, bays: 8 },
    { kind: "open", s: 2235, side: "left", behind: 6, bays: 8 },
    { kind: "roofed", s: 2440, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 3160, side: "right", behind: 6, bays: 7 },
    { kind: "open", s: 3400, side: "left", behind: 8, bays: 8 },
    { kind: "open", s: 3885, side: "right", behind: 6, bays: 6 },
    { kind: "open", s: 4160, side: "left", behind: 6, bays: 8 },
    { kind: "open", s: 4560, side: "right", behind: 6, bays: 12 },
    { kind: "open", s: 5160, side: "right", behind: 6, bays: 8 },
  ],
  banks: [
    { from: 905, to: 1060, side: "left", near: 5, deep: 34, crowd: 0.28, high: 4 },
    { from: 1290, to: 1480, side: "left", near: 6, deep: 32, crowd: 0.2, high: 4 },
    { from: 2300, to: 2370, side: "left", near: 5, deep: 32, crowd: 0.26, high: 4 },
    { from: 2580, to: 2700, side: "left", near: 5, deep: 36, crowd: 0.3, high: 5 },
    { from: 3240, to: 3335, side: "left", near: 5, deep: 40, crowd: 0.34, high: 5 },
    // The hill at the bend that turns away downhill: people under the trees all around.
    { from: 3470, to: 3640, side: "left", near: 5, deep: 46, crowd: 0.4, high: 6 },
    { from: 3990, to: 4100, side: "left", near: 5, deep: 34, crowd: 0.28, high: 4 },
    { from: 4225, to: 4330, side: "left", near: 5, deep: 30, crowd: 0.26, high: 3 },
  ],
  things: [
    { model: "basket-tower", s: 5120, side: "left", behind: 46, pad: [24, 24] },
    // Hedges and fans at the paddock and the gates.
    ...row("hibiscus", 128, 320, 6, "right", 3.2),
    ...row("hibiscus", 392, 470, 6, "left", 3.2),
    ...row("hibiscus", 4950, 5060, 6, "left", 3.2),
    ...row("hibiscus", 5280, 5312, 6, "left", 3.2),
    ...row("travellers-palm", 140, 320, 18, "right", 9),
    ...row("travellers-palm", 400, 470, 14, "left", 9),
    ...row("travellers-palm", 4955, 5050, 16, "left", 10),
    ...row("travellers-palm", 5262, 5310, 12, "left", 8),
    ...row("travellers-palm", 4640, 4720, 16, "right", 9),
    ...row("shade", 150, 300, 25, "right", 26),
    ...row("shade", 930, 1050, 30, "left", 48),
    ...row("shade", 3490, 3640, 30, "left", 58),
    ...row("shade", 1300, 1480, 36, "left", 46),
    { model: "screen", s: 430, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 690, side: "right", behind: 9, pad: [14, 6] },
    { model: "screen", s: 960, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 1380, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 1625, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 2060, side: "left", behind: 14, pad: [14, 6] },
    { model: "screen", s: 2230, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 2470, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 3190, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 3440, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 4140, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 4480, side: "right", behind: 12, pad: [14, 6] },
    { model: "camera-tower", s: 520, side: "right", behind: 6 },
    { model: "camera-tower", s: 800, side: "left", behind: 6 },
    { model: "camera-tower", s: 1260, side: "left", behind: 6 },
    { model: "camera-tower", s: 1700, side: "left", behind: 6 },
    { model: "camera-tower", s: 2150, side: "right", behind: 6 },
    { model: "camera-tower", s: 2530, side: "right", behind: 6 },
    { model: "camera-tower", s: 2850, side: "left", behind: 6 },
    { model: "camera-tower", s: 3090, side: "left", behind: 6 },
    { model: "camera-tower", s: 3700, side: "left", behind: 6 },
    { model: "camera-tower", s: 3960, side: "right", behind: 6 },
    { model: "camera-tower", s: 4350, side: "right", behind: 6 },
    { model: "camera-tower", s: 5260, side: "right", behind: 6 },
    { model: "recovery", s: 580, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 1750, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 2790, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3740, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 1200, side: "right", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 2960, side: "left", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 4400, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 1420, model: "bridge" },
    { s: 2900, model: "bridge" },
    { s: 4300, model: "bridge" },
  ],
  boards: [
    { from: 640, to: 690, side: "left", brand: 0 },
    { from: 800, to: 880, side: "right", brand: 1 },
    { from: 1090, to: 1180, side: "left", brand: 2 },
    { from: 1570, to: 1650, side: "left", brand: 3 },
    { from: 1930, to: 2030, side: "right", brand: 4 },
    { from: 2190, to: 2290, side: "left", brand: 5 },
    { from: 2560, to: 2640, side: "left", brand: 6 },
    { from: 2960, to: 3070, side: "right", brand: 7 },
    { from: 3140, to: 3220, side: "right", brand: 0 },
    { from: 3500, to: 3600, side: "left", brand: 2 },
    { from: 3840, to: 3930, side: "right", brand: 3 },
    { from: 4120, to: 4240, side: "left", brand: 5 },
    { from: 5110, to: 5220, side: "right", brand: 1 },
  ],
  posts: [
    [60, "left"],
    [562, "left"],
    [718, "left"],
    [974, "left"],
    [1514, "left"],
    [1794, "right"],
    [2074, "right"],
    [2506, "left"],
    [2790, "right"],
    [3083, "right"],
    [3206, "left"],
    [3490, "left"],
    [3771, "right"],
    [3931, "left"],
    [4480, "right"],
    [5039, "right"],
  ],
  fields: [{ kind: "parking", at: [-560, 330], size: [190, 150], yaw: 0.1 }],
  helipad: { s: -205, side: "right", behind: 95 },
};

export const SEPANG: Circuit = {
  folder: "sepang",
  name: "Klang Valley",
  laps: 5,
  medals: { gold: 94.5, silver: 99.5, bronze: 107 },
  venue,
  barriers: {
    left: {
      base: [
        { from: 5319, to: 385, kind: "concrete" },
        { from: 385, to: 5319, kind: "rail" },
      ],
      tyres: [
        { from: 650, to: 740, rows: 4 },
        { from: 1090, to: 1200, rows: 2 },
        { from: 1575, to: 1655, rows: 4 },
        { from: 2190, to: 2300, rows: 2 },
        { from: 2560, to: 2640, rows: 3 },
        { from: 3490, to: 3590, rows: 4 },
        { from: 4120, to: 4270, rows: 3 },
      ],
      openings: [600, 860, 1240, 1500, 1800, 2360, 2820, 3060, 3300, 3700, 3960, 4340],
    },
    right: {
      base: [
        { from: 5319, to: 5415, kind: "concrete" },
        { from: 5415, to: 88, kind: "none" },
        { from: 88, to: 385, kind: "concrete" },
        { from: 385, to: 5319, kind: "rail" },
      ],
      tyres: [
        { from: 805, to: 870, rows: 3 },
        { from: 1930, to: 2060, rows: 2 },
        { from: 3145, to: 3220, rows: 4 },
        { from: 3840, to: 3920, rows: 3 },
        { from: 5110, to: 5220, rows: 4 },
      ],
      openings: [560, 960, 1320, 1700, 2120, 2480, 2860, 3280, 3660, 4080, 4420, 4900],
    },
    braking: [
      { s: 587, side: "left" },
      { s: 1539, side: "left" },
      { s: 1819, side: "right" },
      { s: 3108, side: "right" },
      { s: 5064, side: "right" },
    ],
    boards: [150, 100, 50],
  },
  painted: WIDE.map(([from, to, side]) => ({ from, to, side, out: [2.2, 5.4] as const })),
  humps: [
    { from: 672, to: 706, side: "right" },
    { from: 780, to: 812, side: "left" },
    { from: 1586, to: 1612, side: "right" },
    { from: 3142, to: 3172, side: "left" },
    { from: 5140, to: 5176, side: "left" },
  ],
  colours: {
    grass: [0.066, 0.122, 0.03],
    gravel: [0.44, 0.33, 0.2],
    kerbs: [
      [0.72, 0.42, 0.012],
      [0.012, 0.06, 0.3],
    ],
    paint: [
      [0.012, 0.075, 0.24],
      [0.62, 0.4, 0.03],
    ],
  },
  look: {
    hours: {
      // Late afternoon: towers of cloud, the air thick and violet, the sun in the haze beyond the pits, on the faces of the long stand.
      evening: {
        up: 25,
        from: 281,
        sun: [5.2, 3.75, 2.5],
        sky: 3.6,
        clouds: 0.5,
        haze: 0.00017,
        mist: { density: 0.0005, height: 0, depth: 40 },
        exposure: 1.2,
      },
      noon: {
        up: 78,
        from: 20,
        sun: [3.6, 3.45, 3.1],
        clouds: 0.5,
        haze: 0.00015,
        exposure: 0.92,
      },
      mist: { up: 9, from: 80, mist: { density: 0.0036, height: 2, depth: 16 } },
      overcast: { haze: 0.0002, sky: 2.2 },
      dusk: { up: 3, from: 268, sun: [2.6, 0.85, 0.42], haze: 0.00015 },
      rain: {
        sun: [0.19, 0.185, 0.25],
        sky: 1.6,
        haze: 0.0005,
        mist: { density: 0.0016, height: 40, depth: 120 },
      },
    },
    wind: [2.6, -0.7],
    ground: {
      turf: {
        color: [0.8, 0.92, 0.72],
        grass: { height: 0.08, color: [0.078, 0.142, 0.03], dry: 0.04 },
      },
      meadow: {
        color: [0.78, 0.92, 0.68],
        grass: { height: 0.6, color: [0.085, 0.145, 0.032], dry: 0.12 },
      },
      wood: {
        color: [0.8, 0.85, 0.6],
        grass: { height: 0.4, color: [0.035, 0.09, 0.015], dry: 0 },
      },
      // The floor between the palms: ferns, dead fronds, the red ruts of the harvest.
      maize: {
        layer: "litter",
        color: [0.85, 0.8, 0.55],
        grass: { height: 0.3, color: [0.05, 0.12, 0.02], dry: 0.05 },
        dense: 90,
      },
      soil: { color: [1.75, 0.82, 0.5] },
      gravel: { color: [0.62, 0.42, 0.27] },
      crowns: { color: [0.02, 0.043, 0.014] },
      asphalt: { color: [1.7, 1.65, 1.6] },
    },
    rows: { maize: { work: "ruts", apart: 15.6, strength: 0.7 } },
    far: "crowns",
    // Rainforest: many greens, tall, no two trees alike.
    leaves: [
      [0.36, 0.5, 0.36],
      [0.5, 0.56, 0.3],
    ],
    trees: { leaves: [0.6, 0.72, 0.5], bush: [0.55, 0.85, 0.5] },
    ponds: [0.3, 0.32, 0.12],
    roofs: 27,
    // Plaster in pale colours under sheet metal, red, blue and rusty.
    houses: {
      wall0: [0.62, 0.6, 0.54],
      wall1: [0.5, 0.58, 0.55],
      wall2: [0.62, 0.52, 0.38],
      wall3: [0.3, 0.2, 0.12],
      wall4: [0.6, 0.6, 0.6],
      roofRed: [0.26, 0.09, 0.06],
      roofGrey: [0.2, 0.25, 0.32],
    },
    venue: [
      [CAST, [0.55, 0.54, 0.5]],
      [CLADDING, [0.66, 0.65, 0.6]],
      [DARK_CLADDING, [0.05, 0.12, 0.11]],
      [TIMBER, [0.62, 0.59, 0.51]],
      [seats([0.24, 0.012, 0.016]), LEAF],
      [paint([0.24, 0.012, 0.016], 0.7), LEAF],
      [paint([0.24, 0.06, 0.06], 0.6), [0.06, 0.17, 0.13]],
      [seats([0.012, 0.035, 0.16]), SUN],
      [paint([0.012, 0.035, 0.16], 0.7), SUN],
      [paint([0.025, 0.065, 0.2], 0.6), [0.4, 0.24, 0.05]],
      [seats([0.8, 0.2, 0.015]), SAND],
      [paint([0.8, 0.2, 0.015], 0.7), SAND],
      [paint([0.38, 0.22, 0.15], 0.6), [0.27, 0.25, 0.21]],
    ],
    crowd: [0.95, 0.94, 0.9, 0.95, 0.72, 0.1, 0.1, 0.52, 0.46, 0.86, 0.16, 0.2],
  },
};
