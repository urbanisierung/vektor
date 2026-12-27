/**
 * North Sea (Zandvoort): a road up and down through dunes, 400 m behind the beach. Two banked bends with stands high above them, a full arena
 * around the first bend, everybody in orange, the sea with ships and wind turbines behind the last ridge. Our own arrangement.
 */

import type { Side, Venue } from "../venue/plan";
import { cast, CLADDING, paint, sheet } from "../venue/kit";
import type { Circuit } from "./circuit";

const POSTS: readonly (readonly [number, Side])[] = [
  [60, "left"],
  [206, "left"],
  [554, "right"],
  [698, "right"],
  [1000, "left"],
  [1310, "left"],
  [1526, "left"],
  [1730, "left"],
  [1934, "left"],
  [2140, "left"],
  [2354, "right"],
  [2680, "left"],
  [3006, "left"],
  [3386, "left"],
  [3558, "left"],
  [3890, "left"],
];

/** Wind turbines in rows, 11 km and more out in the west. */
const mills = Array.from({ length: 36 }, (_, i): [number, number] => {
  const [row, place] = [Math.floor(i / 9), i % 9];
  return [-10200 - row * 850 + place * 130, -5200 + place * 820 + row * 210];
});

const venue: Venue = {
  pits: {
    side: "right",
    from: -54,
    to: 110,
    lane: 17,
    doors: 27,
    back: 56,
    first: -45,
    bay: 15,
  },
  tribunes: [
    { kind: "main", s: 8, side: "left", behind: 5, bays: 22 },
    { kind: "open", s: -175, side: "left", behind: 5, bays: 7, level: 4 },
    // The arena around the end of the straight.
    { kind: "roofed", s: 181, side: "left", behind: 5, bays: 6 },
    { kind: "roofed", s: 262, side: "left", behind: 5, bays: 5 },
    { kind: "open", s: 304, side: "left", behind: 5, bays: 4 },
    { kind: "roofed", s: 342, side: "left", behind: 5, bays: 4 },
    { kind: "roofed", s: 384, side: "left", behind: 5, bays: 5 },
    { kind: "open", s: 470, side: "left", behind: 6, bays: 6, level: 2 },
    { kind: "roofed", s: 590, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 660, side: "left", behind: 6, bays: 4 },
    // Behind the banked hairpin, as far as the start straight leaves room.
    { kind: "roofed", s: 898, side: "right", behind: 5, bays: 5 },
    { kind: "open", s: 970, side: "right", behind: 5, bays: 5, level: 2 },
    { kind: "open", s: 1430, side: "left", behind: 6, bays: 6, level: 2 },
    { kind: "roofed", s: 1560, side: "left", behind: 6, bays: 7 },
    { kind: "open", s: 1980, side: "left", behind: 6, bays: 6, level: 3 },
    { kind: "roofed", s: 2190, side: "left", behind: 6, bays: 7 },
    { kind: "roofed", s: 2478, side: "right", behind: 6, bays: 6 },
    { kind: "roofed", s: 3195, side: "right", behind: 6, bays: 5 },
    { kind: "roofed", s: 3470, side: "left", behind: 6, bays: 6 },
    // Over the last bend, which they take flat out.
    { kind: "roofed", s: 3610, side: "left", behind: 5, bays: 5 },
    { kind: "roofed", s: 3695, side: "left", behind: 5, bays: 5 },
    { kind: "roofed", s: 3780, side: "left", behind: 5, bays: 5 },
    { kind: "open", s: 3865, side: "left", behind: 5, bays: 5 },
    { kind: "open", s: 3960, side: "left", behind: 5, bays: 6, level: 2 },
  ],
  banks: [
    { from: 1040, to: 1290, side: "left", near: 5, deep: 34, crowd: 0.34, high: 5 },
    { from: 1310, to: 1388, side: "left", near: 5, deep: 34, crowd: 0.36, high: 4 },
    { from: 1625, to: 1850, side: "left", near: 5, deep: 38, crowd: 0.36, high: 6 },
    { from: 2035, to: 2130, side: "left", near: 5, deep: 32, crowd: 0.34, high: 4 },
    { from: 2250, to: 2350, side: "left", near: 5, deep: 30, crowd: 0.32, high: 4 },
    { from: 2540, to: 2700, side: "right", near: 5, deep: 26, crowd: 0.28, high: 4 },
    { from: 2860, to: 3010, side: "left", near: 5, deep: 24, crowd: 0.26, high: 3 },
    { from: 3270, to: 3400, side: "left", near: 5, deep: 30, crowd: 0.3, high: 4 },
  ],
  things: [
    { model: "lighthouse", s: 3985, side: "left", behind: 350, pad: [22, 16] },
    { model: "tents", s: -40, side: "left", behind: 76, pad: [62, 20] },
    { model: "screen", s: 200, side: "right", behind: 9, pad: [14, 6] },
    { model: "screen", s: 640, side: "right", behind: 9, pad: [14, 6] },
    { model: "screen", s: 1000, side: "left", behind: 9, pad: [14, 6] },
    { model: "screen", s: 1480, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 1760, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 2120, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 2470, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 3440, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 3760, side: "right", behind: 14, pad: [14, 6] },
    { model: "camera-tower", s: 232, side: "left", behind: 5 },
    { model: "camera-tower", s: 440, side: "right", behind: 6 },
    { model: "camera-tower", s: 700, side: "left", behind: 6 },
    { model: "camera-tower", s: 1010, side: "right", behind: 6 },
    { model: "camera-tower", s: 1300, side: "right", behind: 6 },
    { model: "camera-tower", s: 1500, side: "left", behind: 6 },
    { model: "camera-tower", s: 1905, side: "right", behind: 6 },
    { model: "camera-tower", s: 2370, side: "right", behind: 6 },
    { model: "camera-tower", s: 2820, side: "right", behind: 6 },
    { model: "camera-tower", s: 3060, side: "left", behind: 6 },
    { model: "camera-tower", s: 3550, side: "right", behind: 6 },
    { model: "camera-tower", s: 4030, side: "right", behind: 6 },
    { model: "recovery", s: 500, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 1580, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3010, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3330, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 1890, side: "left", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 2930, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 1200, model: "bridge" },
    { s: 2790, model: "bridge" },
    { s: 4040, model: "bridge" },
  ],
  boards: [
    { from: 400, to: 520, side: "right", brand: 0 },
    { from: 700, to: 790, side: "left", brand: 1 },
    { from: 880, to: 1000, side: "left", brand: 2 },
    { from: 1100, to: 1190, side: "left", brand: 3 },
    { from: 1350, to: 1460, side: "right", brand: 4 },
    { from: 1660, to: 1780, side: "left", brand: 5 },
    { from: 1860, to: 1930, side: "right", brand: 6 },
    { from: 2050, to: 2130, side: "left", brand: 7 },
    { from: 2400, to: 2530, side: "right", brand: 0 },
    { from: 2620, to: 2740, side: "left", brand: 1 },
    { from: 2820, to: 2960, side: "right", brand: 2 },
    { from: 3100, to: 3200, side: "right", brand: 3 },
    { from: 3260, to: 3370, side: "right", brand: 4 },
    { from: 3590, to: 3740, side: "left", brand: 5 },
    { from: 3760, to: 3880, side: "left", brand: 6 },
    { from: 3900, to: 4010, side: "left", brand: 7 },
  ],
  posts: POSTS,
  fields: [
    { kind: "parking", at: [-326, -330], size: [54, 260], yaw: -0.4 },
    { kind: "parking", at: [0, 510], size: [110, 70], yaw: 0.6 },
    { kind: "camping", at: [470, 380], size: [90, 60], yaw: 0.5 },
  ],
  flares: [
    { s: 262, side: "left", behind: 21 },
    { s: 384, side: "left", behind: 21 },
    { s: 640, side: "left", behind: 4 },
    { s: 948, side: "right", behind: 16 },
    { s: 1250, side: "left", behind: 20 },
    { s: 1740, side: "left", behind: 24 },
    { s: 3740, side: "left", behind: 22 },
    { s: 3900, side: "left", behind: 16 },
  ],
  helipad: { s: 420, side: "left", behind: 90 },
};

export const ZANDVOORT: Circuit = {
  folder: "zandvoort",
  name: "North Sea",
  laps: 6,
  medals: { gold: 75, silver: 79, bronze: 84.5 },
  venue,
  barriers: {
    left: {
      base: [
        { from: 4098, to: 175, kind: "concrete" },
        { from: 175, to: 3575, kind: "rail" },
        // Outside of a banked bend there is a wall.
        { from: 3575, to: 3940, kind: "concrete" },
        { from: 3940, to: 4098, kind: "rail" },
      ],
      tyres: [
        { from: 270, to: 400, rows: 4 },
        { from: 600, to: 700, rows: 3 },
        { from: 1370, to: 1480, rows: 3 },
        { from: 1640, to: 1790, rows: 3 },
        { from: 1985, to: 2080, rows: 3 },
        { from: 2160, to: 2330, rows: 3 },
        { from: 3052, to: 3112, rows: 3 },
        { from: 3450, to: 3560, rows: 3 },
      ],
      openings: [450, 780, 1010, 1300, 1560, 1880, 2120, 2400, 2620, 2830, 3220, 3380],
    },
    right: {
      base: [
        { from: 4098, to: 4242, kind: "concrete" },
        { from: 4242, to: 88, kind: "none" },
        { from: 88, to: 175, kind: "concrete" },
        { from: 175, to: 715, kind: "rail" },
        { from: 715, to: 935, kind: "concrete" },
        { from: 935, to: 4098, kind: "rail" },
      ],
      tyres: [
        { from: 2430, to: 2580, rows: 3 },
        { from: 3120, to: 3230, rows: 3 },
      ],
      openings: [480, 660, 1060, 1280, 1560, 1840, 2100, 2340, 2700, 2900, 2990, 3310, 3640, 3980],
    },
    braking: [
      { s: 231, side: "left" },
      { s: 720, side: "right" },
      { s: 1960, side: "left" },
      { s: 3031, side: "left" },
      { s: 3411, side: "left" },
    ],
    boards: [150, 100, 50],
  },
  // On the banking, where there is no gravel: a lighter band under the wall.
  painted: [
    { from: 752, to: 928, side: "right", out: [4.6, 7.4] },
    { from: 3660, to: 3936, side: "left", out: [4.6, 7.4] },
  ],
  humps: [
    { from: 3046, to: 3066, side: "right" },
    { from: 3120, to: 3150, side: "left" },
  ],
  colours: {
    // Short, half dry, sand between the blades.
    grass: [0.135, 0.132, 0.05],
    gravel: [0.5, 0.425, 0.3],
    kerbs: [
      [0.56, 0.15, 0.012],
      [0.62, 0.61, 0.57],
    ],
    paint: [
      [0.02, 0.085, 0.24],
      [0.6, 0.23, 0.02],
    ],
  },
  look: {
    sand: true,
    // Brown from the peat.
    ponds: [0.4, 0.44, 0.3],
    // From the sea, as nearly always.
    wind: [5.4, 1.5],
    offshore: {
      clarity: [0.3, 0.46, 0.4],
      colour: [0.034, 0.062, 0.06],
      mills,
      ships: [
        [-5600, -3100, 0.5],
        [-7200, 700, 1.1],
        [-4700, 2300, -0.35],
        [-8400, -5600, 0.15],
      ],
    },
    hours: {
      // The sun stands over the sea.
      evening: {
        up: 11,
        from: 276,
        sun: [4.8, 3.35, 2.05],
        clouds: 0.4,
        haze: 0.00007,
        mist: { density: 0.0004, height: 0, depth: 26 },
        exposure: 1.2,
      },
      // Salt in the air: white, no far view.
      noon: {
        up: 55,
        from: 190,
        clouds: 0.34,
        haze: 0.00011,
        mist: { density: 0.0006, height: 4, depth: 60 },
      },
      mist: { mist: { density: 0.0048, height: 6, depth: 16 } },
      overcast: { from: 250, haze: 0.00017 },
      dusk: { from: 297, haze: 0.00009, mist: { density: 0.0007, height: 0, depth: 20 } },
      rain: { from: 262 },
    },
    ground: {
      turf: {
        color: [1.95, 1.1, 1.35],
        grass: { height: 0.1, color: [0.19, 0.18, 0.075], dry: 0.55 },
      },
      // Moss and thin grass in the hollows.
      meadow: {
        color: [1.3, 1, 1.05],
        grass: { height: 0.24, color: [0.15, 0.16, 0.06], flowers: [0.7, 0.55, 0.12], dry: 0.55 },
        dense: 150,
      },
      wood: { color: [1.15, 1.2, 1.2] },
      gravel: { color: [0.98, 0.84, 0.62] },
      stones: { layer: "crop", color: [0.56, 0.48, 0.33] },
      // Bare sand, marram on sand, the ground under buckthorn: `dunes` in country.py.
      wheat: { color: [0.8, 0.67, 0.46], grass: undefined, dense: 0 },
      barley: {
        color: [0.44, 0.4, 0.21],
        grass: { height: 0.7, color: [0.21, 0.22, 0.085], dry: 0.55 },
        dense: 165,
      },
      maize: {
        layer: "meadow",
        color: [0.85, 0.85, 0.95],
        grass: { height: 0.5, color: [0.1, 0.13, 0.05], dry: 0.3 },
        dense: 200,
      },
      crowns: { color: [0.032, 0.05, 0.024] },
      // Far beaches.
      rock: { color: [0.44, 0.37, 0.25] },
    },
    // Oaks bent by the wind, grey buckthorn.
    trees: { leaves: [0.72, 0.76, 0.66], bush: [1.1, 1.05, 1.1] },
    // All of them.
    crowd: [1, 0.42, 0.02, 0.98, 0.5, 0.08, 0.96, 0.36, 0.02, 0.94, 0.91, 0.86],
    roofs: 42,
    houses: {
      wall0: [0.76, 0.75, 0.71],
      wall1: [0.33, 0.165, 0.1],
      wall2: [0.4, 0.22, 0.135],
      wall3: [0.6, 0.57, 0.52],
      wall4: [0.72, 0.68, 0.58],
      roofRed: [0.27, 0.095, 0.05],
      roofGrey: [0.066, 0.068, 0.076],
      boards: [0.3, 0.31, 0.31],
    },
    venue: [
      [CLADDING, [0.68, 0.7, 0.71]],
      [sheet([0.09, 0.095, 0.105]), [0.035, 0.07, 0.14]],
      // The pits' timber, silver from the salt.
      [paint([0.23, 0.11, 0.045], 0.7), [0.3, 0.29, 0.265]],
      [cast([0.45, 0.44, 0.42]), [0.49, 0.47, 0.42]],
    ],
  },
};
