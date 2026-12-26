/**
 * Spa: a valley in cool green. Stands climb with the road out of the first valley, the old pits line the way down to it, people sit on
 * the slopes and at the wood's edge, cows graze where nobody pays. Our own arrangement.
 */
import { paint } from "../venue/kit";
import type { Venue } from "../venue/plan";
import { dice } from "../venue/plan";
import type { Circuit } from "./circuit";

type Things = Venue["things"];

/** Down the hill behind the hairpin, one bay beside the other, each a step lower. */
const oldPits: Things = Array.from({ length: 20 }, (_, i) => ({
  model: `old-pits-${i % 2}`,
  s: 560 + i * 12.05,
  side: "right",
  behind: 7,
  pad: [12, 10],
}));

/** Herds: between `from` and `to` along the road, metres behind the wall. */
const cows: Things = (
  [
    [2800, 2900, "left", 22, 90, 18],
    [4960, 5080, "left", 40, 95, 14],
    [610, 720, "left", 60, 110, 9],
  ] as const
).flatMap(([from, to, side, near, far, count], herd) => {
  const roll = dice(31 + herd);
  return Array.from({ length: count }, () => ({
    model: ["cow-spotted", "cow-brown", "cow-standing"][Math.floor(roll() * 2.6)]!,
    s: from + (to - from) * roll(),
    side,
    behind: near + (far - near) * roll(),
    turn: roll() * Math.PI * 2,
  }));
});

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
    // The hairpin, seen from outside.
    { kind: "open", s: 225, side: "left", behind: 6, bays: 5, level: 3 },
    { kind: "roofed", s: 332, side: "left", behind: 6, bays: 6 },
    // Across from the old pits.
    { kind: "open", s: 560, side: "left", behind: 6, bays: 10, level: 1 },
    { kind: "open", s: 800, side: "left", behind: 6, bays: 6, level: 2 },
    // The climb: one stand looks up it from the valley, the others go up with it.
    { kind: "open", s: 1035, side: "right", behind: 8, bays: 5 },
    { kind: "roofed", s: 1130, side: "left", behind: 7, bays: 6, level: 1 },
    { kind: "open", s: 1262, side: "left", behind: 6, bays: 8, level: 1 },
    { kind: "roofed", s: 2375, side: "left", behind: 6, bays: 7 },
    { kind: "open", s: 2590, side: "left", behind: 6, bays: 6, level: 3 },
    { kind: "roofed", s: 3010, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 3660, side: "right", behind: 8, bays: 5, level: 1 },
    { kind: "roofed", s: 3820, side: "right", behind: 7, bays: 7, level: 2 },
    { kind: "open", s: 4010, side: "right", behind: 7, bays: 7, level: 2 },
    { kind: "roofed", s: 4450, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 5195, side: "left", behind: 6, bays: 6, level: 3 },
    { kind: "roofed", s: 6640, side: "left", behind: 6, bays: 7 },
  ],
  banks: [
    { from: 640, to: 745, side: "left", near: 5, deep: 42, crowd: 0.32 },
    { from: 1330, to: 1480, side: "left", near: 5, deep: 30, crowd: 0.36 },
    { from: 1490, to: 1700, side: "left", near: 4, deep: 11, crowd: 0.3 },
    { from: 2110, to: 2290, side: "left", near: 5, deep: 16, crowd: 0.26 },
    { from: 2650, to: 2790, side: "left", near: 5, deep: 32, crowd: 0.24 },
    { from: 3195, to: 3400, side: "right", near: 5, deep: 26, crowd: 0.34 },
    { from: 3480, to: 3590, side: "right", near: 4, deep: 12, crowd: 0.26 },
    { from: 3895, to: 3945, side: "right", near: 6, deep: 30, crowd: 0.3 },
    { from: 4290, to: 4385, side: "left", near: 4, deep: 13, crowd: 0.26 },
    { from: 4800, to: 4930, side: "left", near: 5, deep: 36, crowd: 0.3 },
    { from: 5250, to: 5330, side: "left", near: 5, deep: 18, crowd: 0.26 },
    { from: 6470, to: 6575, side: "left", near: 5, deep: 24, crowd: 0.34 },
  ],
  things: [
    ...oldPits,
    ...cows,
    { model: "screen", s: 480, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 960, side: "left", behind: 14, pad: [14, 6] },
    { model: "screen", s: 1210, side: "right", behind: 8, pad: [14, 6] },
    { model: "screen", s: 2450, side: "left", behind: 16, pad: [14, 6] },
    { model: "screen", s: 3130, side: "right", behind: 8, pad: [14, 6] },
    { model: "screen", s: 3880, side: "left", behind: 9, pad: [14, 6] },
    { model: "screen", s: 4860, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 6600, side: "right", behind: 14, pad: [14, 6] },
    { model: "camera-tower", s: 268, side: "right", behind: 7 },
    { model: "camera-tower", s: 905, side: "right", behind: 6 },
    { model: "camera-tower", s: 1215, side: "left", behind: 4 },
    { model: "camera-tower", s: 1790, side: "left", behind: 6 },
    { model: "camera-tower", s: 2310, side: "left", behind: 6 },
    { model: "camera-tower", s: 2520, side: "left", behind: 6 },
    { model: "camera-tower", s: 3090, side: "left", behind: 6 },
    { model: "camera-tower", s: 3440, side: "right", behind: 6 },
    { model: "camera-tower", s: 3735, side: "right", behind: 7 },
    { model: "camera-tower", s: 4140, side: "right", behind: 7 },
    { model: "camera-tower", s: 4560, side: "left", behind: 6 },
    { model: "camera-tower", s: 4990, side: "right", behind: 6 },
    { model: "camera-tower", s: 5500, side: "left", behind: 6 },
    { model: "camera-tower", s: 6030, side: "left", behind: 6 },
    { model: "camera-tower", s: 6580, side: "right", behind: 6 },
    { model: "recovery", s: 440, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 1745, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 2560, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 4660, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 5380, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 850, side: "right", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 3300, side: "left", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 5760, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 1955, model: "bridge" },
    { s: 3555, model: "bridge" },
    { s: 5890, model: "bridge" },
  ],
  boards: [
    { from: 460, to: 540, side: "right", brand: 0 },
    { from: 880, to: 1000, side: "left", brand: 1 },
    { from: 1230, to: 1330, side: "right", brand: 2 },
    { from: 1700, to: 1840, side: "left", brand: 3 },
    { from: 2330, to: 2400, side: "left", brand: 4 },
    { from: 2470, to: 2560, side: "right", brand: 5 },
    { from: 2960, to: 3080, side: "left", brand: 6 },
    { from: 3190, to: 3290, side: "right", brand: 7 },
    { from: 3990, to: 4110, side: "right", brand: 0 },
    { from: 4430, to: 4500, side: "left", brand: 1 },
    { from: 4600, to: 4690, side: "right", brand: 2 },
    { from: 5000, to: 5130, side: "left", brand: 3 },
    { from: 5640, to: 5780, side: "left", brand: 4 },
    { from: 6060, to: 6200, side: "right", brand: 5 },
    { from: 6580, to: 6690, side: "left", brand: 6 },
  ],
  posts: [
    [120, "left"],
    [400, "left"],
    [780, "right"],
    [1000, "left"],
    [1220, "right"],
    [1840, "right"],
    [2290, "right"],
    [2500, "right"],
    [2890, "right"],
    [3150, "right"],
    [3650, "left"],
    [4180, "left"],
    [4760, "right"],
    [5160, "right"],
    [5960, "left"],
    [6560, "right"],
  ],
  fields: [
    { kind: "parking", at: [-350, -985], size: [64, 230], yaw: 0.5 },
    // On the hill over the far hairpin, in the meadow beside the stream, and where the visitors come in.
    { kind: "camping", at: [200, 940], size: [130, 80], yaw: 0.8 },
    { kind: "camping", at: [-520, 500], size: [120, 70], yaw: -0.4 },
    { kind: "parking", at: [600, 780], size: [130, 80], yaw: -0.8 },
    { kind: "parking", at: [200, -1060], size: [100, 180], yaw: -0.8 },
  ],
  helipad: { s: -205, side: "right", behind: 95 },
};

export const SPA: Circuit = {
  folder: "spa",
  name: "Ardennes",
  laps: 5,
  medals: { gold: 105.5, silver: 111, bronze: 119 },
  venue,
  barriers: {
    left: {
      base: [
        { from: 6770, to: 210, kind: "concrete" },
        { from: 210, to: 6770, kind: "rail" },
      ],
      tyres: [
        { from: 288, to: 372, rows: 3 },
        { from: 1070, to: 1200, rows: 4 },
        { from: 2310, to: 2410, rows: 3 },
        { from: 2560, to: 2670, rows: 3 },
        { from: 2930, to: 3110, rows: 3 },
        { from: 4370, to: 4490, rows: 3 },
        { from: 4840, to: 4930, rows: 3 },
        { from: 5020, to: 5180, rows: 3 },
        { from: 6620, to: 6680, rows: 3 },
      ],
      openings: [
        440, 740, 1010, 1420, 1760, 2090, 2470, 2800, 3300, 3700, 4240, 4720, 5400, 5840, 6250,
      ],
    },
    right: {
      base: [
        { from: 6770, to: 6866, kind: "concrete" },
        { from: 6866, to: 88, kind: "none" },
        { from: 88, to: 210, kind: "concrete" },
        { from: 210, to: 6770, kind: "rail" },
      ],
      tyres: [
        { from: 1215, to: 1330, rows: 4 },
        { from: 2425, to: 2500, rows: 3 },
        { from: 3190, to: 3310, rows: 3 },
        { from: 3740, to: 3860, rows: 3 },
        { from: 3960, to: 4090, rows: 3 },
        { from: 4540, to: 4660, rows: 3 },
        { from: 6060, to: 6210, rows: 4 },
      ],
      openings: [
        420, 860, 1450, 1880, 2200, 2700, 3000, 3420, 3620, 4290, 4720, 5060, 5350, 5650, 6320,
        6520,
      ],
    },
    braking: [
      { s: 215, side: "left" },
      { s: 2220, side: "left" },
      { s: 2820, side: "left" },
      { s: 3110, side: "right" },
      { s: 3620, side: "right" },
      { s: 4280, side: "left" },
      { s: 4740, side: "left" },
      { s: 6520, side: "left" },
    ],
    boards: [150, 100, 50],
  },
  // Where the ground beside the bends is asphalt.
  painted: [
    { from: 292, to: 400, side: "left", out: [2.4, 14] },
    { from: 1042, to: 1182, side: "left", out: [2.4, 9.5] },
    { from: 1202, to: 1332, side: "right", out: [2.4, 14] },
    { from: 2308, to: 2404, side: "left", out: [2.4, 14] },
    { from: 2402, to: 2494, side: "right", out: [2.4, 9.5] },
    { from: 2536, to: 2664, side: "left", out: [2.4, 7.5] },
    { from: 3690, to: 4095, side: "right", out: [2.4, 10] },
    { from: 4998, to: 5190, side: "left", out: [2.4, 7.5] },
    { from: 6030, to: 6220, side: "right", out: [2.4, 10] },
    { from: 6606, to: 6674, side: "left", out: [2.4, 12] },
  ],
  humps: [
    { from: 312, to: 350, side: "right" },
    { from: 6612, to: 6636, side: "right" },
    { from: 6722, to: 6746, side: "left" },
  ],
  colours: {
    grass: [0.052, 0.105, 0.028],
    // Broken grey stone of the hills.
    gravel: [0.25, 0.25, 0.245],
    kerbs: [
      [0.4, 0.02, 0.02],
      [0.66, 0.5, 0.06],
    ],
    paint: [
      [0.015, 0.09, 0.06],
      [0.5, 0.5, 0.44],
    ],
  },
  look: {
    hours: {
      // After a shower: the sun is out, the valleys steam.
      evening: {
        up: 21,
        from: 268,
        sun: [3.9, 3.35, 2.65],
        sky: 3.5,
        clouds: 0.55,
        haze: 0.00011,
        mist: { density: 0.0011, height: 22, depth: 26 },
        exposure: 1.2,
      },
      noon: {
        up: 52,
        sun: [3.1, 3.05, 2.95],
        clouds: 0.58,
        haze: 0.00007,
        mist: { density: 0.0003, height: 20, depth: 40 },
      },
      // The start lies 50 m over the lowest bend, the highest 50 m over the start.
      mist: {
        up: 14,
        from: 96,
        sun: [2.6, 2.2, 1.75],
        sky: 2.5,
        clouds: 0.35,
        haze: 0.00022,
        mist: { density: 0.0052, height: 32, depth: 24 },
      },
      overcast: { haze: 0.00018, mist: { density: 0.0009, height: 40, depth: 60 } },
      dusk: { haze: 0.00014, mist: { density: 0.0024, height: 24, depth: 24 } },
      rain: { haze: 0.0004, mist: { density: 0.0021, height: 60, depth: 80 } },
    },
    ground: {
      meadow: {
        color: [0.78, 0.98, 0.85],
        grass: { height: 0.42, color: [0.085, 0.165, 0.035], flowers: [0.8, 0.8, 0.76], dry: 0.12 },
      },
      wood: {
        color: [0.7, 0.72, 0.62],
        grass: { height: 0.34, color: [0.04, 0.1, 0.022], dry: 0.05 },
        dense: 90,
      },
      turf: {
        color: [0.76, 0.86, 0.78],
        grass: { height: 0.07, color: [0.078, 0.138, 0.036], dry: 0.07 },
      },
      mown: { color: [0.98, 1.1, 0.88] },
      // Cut for the cows, not dried: it rains too often.
      hay: {
        color: [1.35, 1.5, 1.1],
        grass: { height: 0.06, color: [0.17, 0.24, 0.07], dry: 0.35 },
      },
      grass: {
        color: [0.8, 0.98, 0.85],
        grass: { height: 0.5, color: [0.095, 0.18, 0.04], flowers: [0.7, 0.7, 0.66], dry: 0.15 },
      },
      crowns: { color: [0.018, 0.038, 0.018] },
    },
    trees: {
      needles: [0.72, 0.84, 0.92],
      leaves: [0.82, 0.92, 0.85],
      bush: [0.8, 0.95, 0.9],
    },
    // The pits' timber as slate.
    venue: [[paint([0.23, 0.11, 0.045], 0.7), [0.05, 0.055, 0.065]]],
    // Grey stone and whitewash under slate.
    houses: {
      wall0: [0.6, 0.6, 0.57],
      wall1: [0.33, 0.32, 0.29],
      wall2: [0.27, 0.26, 0.245],
      wall3: [0.38, 0.35, 0.3],
      wall4: [0.5, 0.5, 0.48],
      roofRed: [0.05, 0.054, 0.066],
      roofGrey: [0.068, 0.07, 0.08],
      base: [0.36, 0.35, 0.33],
      boards: [0.09, 0.075, 0.06],
    },
  },
};
