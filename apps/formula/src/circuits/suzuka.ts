/**
 * Ise Bay (Suzuka): stands up the hill of the esses and wherever the land rises behind the wall, a bridge where the road crosses itself, a
 * funfair behind the main stand; around it cedar, bamboo, rice and tea in the soft light of October. Our own arrangement.
 */
import type { Side, Venue } from "../venue/plan";
import type { BarrierSide } from "../road/barriers";
import type { Circuit } from "./circuit";
import { cast, sheet } from "../venue/kit";

/** As many as the sim has bits for: `Word.flags` by post. */
const POSTS: readonly (readonly [number, Side])[] = [
  [100, "left"],
  [400, "left"],
  [690, "right"],
  [850, "left"],
  [1100, "right"],
  [1265, "right"],
  [1470, "left"],
  [1790, "left"],
  [2030, "left"],
  [2160, "right"],
  [2560, "left"],
  [2870, "left"],
  [3480, "left"],
  [3930, "left"],
  [4600, "left"],
  [5080, "left"],
];

/** The start straight is walled, and so is the bridge as far as its walls go; the rest has guard rails. */
const rest: BarrierSide["base"] = [
  { from: 365, to: 4656, kind: "rail" },
  { from: 4656, to: 4720, kind: "concrete" },
  { from: 4720, to: 5506, kind: "rail" },
];

const venue: Venue = {
  pits: {
    side: "right",
    from: -235,
    to: 146,
    lane: 17,
    doors: 27,
    back: 90,
    first: -182,
    bay: 18,
  },
  tribunes: [
    { kind: "main", s: -69, side: "left", behind: 5, bays: 22 },
    { kind: "roofed", s: 215, side: "left", behind: 5, bays: 8 },
    { kind: "open", s: 340, side: "left", behind: 6, bays: 6, level: 3 },
    { kind: "roofed", s: 490, side: "left", behind: 6, bays: 7 },
    { kind: "roofed", s: 610, side: "left", behind: 6, bays: 8 },
    { kind: "open", s: 740, side: "left", behind: 6, bays: 6, level: 3 },
    // Up the hill of the esses, one above the other.
    { kind: "open", s: 895, side: "left", behind: 6, bays: 6, level: 2 },
    { kind: "open", s: 1030, side: "left", behind: 6, bays: 7, level: 2 },
    { kind: "open", s: 1212, side: "left", behind: 6, bays: 4, level: 2 },
    { kind: "roofed", s: 1360, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 1510, side: "left", behind: 6, bays: 6, level: 2 },
    { kind: "open", s: 2085, side: "left", behind: 6, bays: 5 },
    { kind: "roofed", s: 2240, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 2610, side: "right", behind: 6, bays: 5, level: 2 },
    { kind: "roofed", s: 2700, side: "right", behind: 6, bays: 6 },
    { kind: "open", s: 2790, side: "right", behind: 6, bays: 5, level: 3 },
    { kind: "open", s: 3580, side: "right", behind: 6, bays: 6 },
    { kind: "roofed", s: 3700, side: "right", behind: 6, bays: 7 },
    { kind: "open", s: 3830, side: "right", behind: 6, bays: 6, level: 3 },
    { kind: "open", s: 4810, side: "left", behind: 6, bays: 6, level: 3 },
    { kind: "roofed", s: 5050, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 5150, side: "left", behind: 6, bays: 4 },
    { kind: "roofed", s: 5290, side: "left", behind: 6, bays: 8 },
    { kind: "open", s: 5420, side: "left", behind: 6, bays: 7, level: 2 },
  ],
  banks: [
    { from: 800, to: 850, side: "left", near: 6, deep: 40, crowd: 0.32 },
    { from: 940, to: 980, side: "left", near: 6, deep: 34, crowd: 0.34 },
    { from: 1080, to: 1130, side: "left", near: 6, deep: 42, crowd: 0.36 },
    { from: 1246, to: 1310, side: "left", near: 6, deep: 42, crowd: 0.34 },
    { from: 1410, to: 1460, side: "left", near: 6, deep: 44, crowd: 0.34 },
    { from: 1560, to: 1640, side: "left", near: 6, deep: 36, crowd: 0.28 },
    { from: 2400, to: 2560, side: "right", near: 6, deep: 44, crowd: 0.28 },
    { from: 2850, to: 3010, side: "right", near: 6, deep: 42, crowd: 0.26 },
    { from: 3420, to: 3530, side: "right", near: 6, deep: 34, crowd: 0.24 },
    { from: 3880, to: 3920, side: "right", near: 6, deep: 34, crowd: 0.26 },
    { from: 4860, to: 5000, side: "left", near: 6, deep: 40, crowd: 0.28 },
    { from: 5474, to: 5530, side: "left", near: 6, deep: 34, crowd: 0.3 },
  ],
  things: [
    // Behind the main stand, high over its roof.
    { model: "big-wheel", s: -92, side: "left", behind: 112, pad: [40, 24], turn: -0.55 },
    { model: "coaster", s: -300, side: "left", behind: 118, pad: [126, 48], turn: 0.1 },
    { model: "tents", s: 12, side: "left", behind: 104, pad: [62, 20] },
    { model: "screen", s: 95, side: "right", behind: 40, turn: 0.35 },
    { model: "screen", s: 600, side: "right", behind: 10, pad: [14, 6] },
    { model: "screen", s: 1120, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 1420, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 2730, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 3700, side: "left", behind: 16, pad: [14, 6] },
    { model: "screen", s: 5250, side: "right", behind: 12, pad: [14, 6] },
    { model: "camera-tower", s: 430, side: "left", behind: 7 },
    { model: "camera-tower", s: 965, side: "right", behind: 6 },
    { model: "camera-tower", s: 1270, side: "right", behind: 7 },
    { model: "camera-tower", s: 1660, side: "left", behind: 6 },
    { model: "camera-tower", s: 2160, side: "left", behind: 6 },
    { model: "camera-tower", s: 2665, side: "left", behind: 6 },
    { model: "camera-tower", s: 3250, side: "right", behind: 6 },
    { model: "camera-tower", s: 3950, side: "right", behind: 6 },
    { model: "camera-tower", s: 4890, side: "right", behind: 6 },
    { model: "camera-tower", s: 5225, side: "left", behind: 6 },
    { model: "recovery", s: 560, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 1700, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3300, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 5000, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 1900, side: "right", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 3080, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 1860, model: "bridge" },
    { s: 3060, model: "bridge" },
    { s: 4520, model: "bridge" },
  ],
  boards: [
    { from: 380, to: 440, side: "left", brand: 4 },
    { from: 690, to: 790, side: "right", brand: 0 },
    { from: 980, to: 1080, side: "right", brand: 6 },
    { from: 1290, to: 1400, side: "right", brand: 1 },
    { from: 1700, to: 1780, side: "left", brand: 7 },
    { from: 2150, to: 2195, side: "left", brand: 3 },
    { from: 2470, to: 2550, side: "left", brand: 5 },
    { from: 2760, to: 2850, side: "left", brand: 2 },
    { from: 3350, to: 3460, side: "left", brand: 0 },
    { from: 3760, to: 3880, side: "left", brand: 4 },
    { from: 4120, to: 4260, side: "right", brand: 6 },
    { from: 4740, to: 4850, side: "right", brand: 3 },
    { from: 5100, to: 5190, side: "right", brand: 7 },
    { from: 5330, to: 5450, side: "right", brand: 1 },
  ],
  posts: POSTS,
  fields: [
    { kind: "camping", at: [200, 400], size: [84, 84], yaw: 0.05 },
    { kind: "camping", at: [-48, -368], size: [96, 96], yaw: 0.05 },
    { kind: "parking", at: [600, 860], size: [190, 150], yaw: 0.2 },
  ],
  helipad: { s: -282, side: "right", behind: 95 },
};

export const SUZUKA: Circuit = {
  folder: "suzuka",
  name: "Ise Bay",
  laps: 5,
  medals: { gold: 89.5, silver: 94, bronze: 101 },
  venue,
  barriers: {
    left: {
      base: [{ from: 5506, to: 365, kind: "concrete" }, ...rest],
      tyres: [
        { from: 480, to: 650, rows: 3 },
        { from: 990, to: 1080, rows: 2 },
        { from: 1290, to: 1420, rows: 2 },
        { from: 2050, to: 2130, rows: 3 },
        { from: 2205, to: 2285, rows: 3 },
        { from: 5130, to: 5185, rows: 3 },
        { from: 5280, to: 5400, rows: 2 },
      ],
      openings: [820, 1140, 1570, 1950, 2500, 2880, 3300, 3700, 4100, 4400, 4900, 5080],
    },
    right: {
      base: [
        { from: 5506, to: 5602, kind: "concrete" },
        { from: 5602, to: 11, kind: "none" },
        { from: 11, to: 365, kind: "concrete" },
        ...rest,
      ],
      tyres: [
        { from: 870, to: 950, rows: 2 },
        { from: 1130, to: 1230, rows: 2 },
        { from: 1500, to: 1620, rows: 2 },
        { from: 2665, to: 2775, rows: 3 },
        { from: 3570, to: 3690, rows: 3 },
        { from: 3780, to: 3890, rows: 2 },
        { from: 4730, to: 4860, rows: 3 },
        { from: 5192, to: 5240, rows: 2 },
      ],
      openings: [580, 1000, 1300, 1740, 1960, 2450, 2950, 3200, 4000, 4300, 4950, 5300],
    },
    braking: [
      { s: 360, side: "left" },
      { s: 2140, side: "left" },
      { s: 2570, side: "right" },
      { s: 3470, side: "right" },
      { s: 5040, side: "left" },
    ],
    boards: [150, 100, 50],
  },
  crossing: { over: 4688, under: 2324 },
  // Where cars run wide: at the first bends, after the bridge, at the chicane.
  painted: [
    { from: 470, to: 640, side: "left", out: [1.8, 3.8] },
    { from: 4740, to: 4855, side: "right", out: [2.4, 9.6] },
    { from: 5126, to: 5186, side: "left", out: [2.4, 9.6] },
  ],
  humps: [
    { from: 2682, to: 2722, side: "left" },
    { from: 5118, to: 5138, side: "right" },
    { from: 5176, to: 5194, side: "left" },
  ],
  colours: {
    grass: [0.088, 0.112, 0.03],
    // Grey and coarse, out of the rivers of the Suzuka mountains.
    gravel: [0.36, 0.335, 0.285],
    kerbs: [
      [0.42, 0.024, 0.02],
      [0.62, 0.61, 0.56],
    ],
    paint: [
      [0.02, 0.13, 0.075],
      [0.6, 0.58, 0.52],
    ],
  },
  look: {
    hours: {
      // Half past four in October; the bay in the east lies in white haze.
      evening: {
        up: 15,
        from: 246,
        sun: [4.5, 3.25, 2.15],
        clouds: 0.3,
        haze: 0.0001,
        mist: { density: 0.00045, height: 6, depth: 70 },
      },
      noon: {
        up: 47,
        from: 190,
        haze: 0.00007,
        mist: { density: 0.0002, height: 6, depth: 70 },
      },
      mist: { from: 96 },
      overcast: { haze: 0.00016 },
      dusk: { from: 262, haze: 0.00012 },
    },
    ground: {
      // Late October: the mown grass is turning.
      turf: {
        color: [1.06, 0.93, 0.8],
        grass: { height: 0.07, color: [0.125, 0.155, 0.04], dry: 0.3 },
      },
      meadow: {
        color: [0.86, 1, 0.8],
        grass: { height: 0.55, color: [0.1, 0.16, 0.035], flowers: [0.6, 0.5, 0.2], dry: 0.35 },
      },
      // Ripe rice, then rice that still has two weeks to go.
      wheat: {
        color: [0.44, 0.39, 0.1],
        grass: { height: 0.68, color: [0.3, 0.27, 0.06], dry: 0.6 },
      },
      barley: {
        color: [0.27, 0.36, 0.075],
        grass: { height: 0.62, color: [0.19, 0.25, 0.045], dry: 0.2 },
      },
      // Tea: round hedges in rows.
      maize: {
        color: [0.062, 0.135, 0.028],
        grass: { height: 0.42, color: [0.055, 0.125, 0.02] },
        dense: 235,
      },
      crowns: { color: [0.026, 0.052, 0.019] },
      rock: { color: [0.13, 0.15, 0.12] },
    },
    rows: { maize: { work: "furrows", apart: 1.8, strength: 1 } },
    // White with red, and dark blue with sky blue.
    crowd: [0.93, 0.91, 0.88, 0.76, 0.08, 0.1, 0.1, 0.17, 0.38, 0.42, 0.68, 0.86],
    // Cedar is darker and browner than spruce, bamboo and oak keep their leaves.
    leaves: { needles: [1.05, 1.3, 0.95], larch: [0.95, 1.28, 0.8], leaves: [0.5, 0.64, 0.42] },
    houses: {
      wall0: [0.74, 0.71, 0.64],
      wall1: [0.6, 0.55, 0.45],
      wall2: [0.4, 0.33, 0.25],
      wall3: [0.27, 0.19, 0.13],
      wall4: [0.62, 0.64, 0.64],
      // Glazed tiles, nearly black, some of them brown.
      roofRed: [0.05, 0.053, 0.06],
      roofGrey: [0.075, 0.056, 0.045],
      boards: [0.1, 0.06, 0.038],
    },
    roofs: 24,
    venue: [
      [sheet([0.62, 0.64, 0.66]), [0.7, 0.69, 0.65]],
      [sheet([0.09, 0.095, 0.105]), [0.04, 0.1, 0.075]],
      [cast([0.45, 0.44, 0.42]), [0.47, 0.455, 0.42]],
    ],
  },
};
