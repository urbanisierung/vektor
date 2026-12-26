/**
 * Silverstone: an old airfield, flat and wide. The land gives nobody a view, so people sit on earth walls and long low stands; big roofed
 * ones at the slow bends. Asphalt beside every bend, striped where cars run wide. Our own arrangement.
 */
import { CLADDING, paint, seats } from "../venue/kit";
import { TIMBER } from "../venue/models/pits-parts";
import type { Circuit } from "./circuit";

/** Seats: racing green and cream in the main stand, plum and cream in the open ones. */
const GREEN: [number, number, number] = [0.008, 0.075, 0.032];
const PLUM: [number, number, number] = [0.13, 0.014, 0.045];

export const SILVERSTONE: Circuit = {
  folder: "silverstone",
  name: "Midlands",
  laps: 5,
  medals: { gold: 89.5, silver: 94, bronze: 101 },
  venue: {
    pits: {
      side: "right",
      from: -140,
      to: 241,
      lane: 17,
      doors: 27,
      back: 118,
      first: -87,
      bay: 18,
      roof: "wing",
    },
    tribunes: [
      { kind: "main", s: 26, side: "left", behind: 5, bays: 22 },
      { kind: "open", s: 222, side: "left", behind: 5, bays: 5 },
      { kind: "open", s: 400, side: "left", behind: 6, bays: 9, level: 3 },
      { kind: "roofed", s: 735, side: "left", behind: 6, bays: 8 },
      { kind: "roofed", s: 960, side: "right", behind: 7, bays: 6 },
      { kind: "open", s: 1330, side: "left", behind: 6, bays: 9 },
      { kind: "open", s: 1640, side: "left", behind: 6, bays: 9 },
      { kind: "open", s: 1850, side: "right", behind: 6, bays: 8 },
      { kind: "roofed", s: 2110, side: "left", behind: 6, bays: 7 },
      { kind: "open", s: 2240, side: "left", behind: 6, bays: 6 },
      { kind: "open", s: 2480, side: "left", behind: 6, bays: 8, level: 4 },
      { kind: "roofed", s: 2790, side: "left", behind: 6, bays: 10 },
      { kind: "open", s: 3060, side: "left", behind: 6, bays: 9, level: 3 },
      { kind: "open", s: 3650, side: "left", behind: 6, bays: 7 },
      { kind: "roofed", s: 3965, side: "left", behind: 6, bays: 8 },
      { kind: "open", s: 4330, side: "left", behind: 6, bays: 9 },
      { kind: "open", s: 4850, side: "left", behind: 6, bays: 7 },
      { kind: "roofed", s: 4990, side: "left", behind: 6, bays: 7 },
      { kind: "open", s: 5340, side: "right", behind: 6, bays: 6 },
      { kind: "roofed", s: 5475, side: "left", behind: 6, bays: 6 },
      { kind: "roofed", s: 5590, side: "left", behind: 6, bays: 6 },
    ],
    banks: [
      { from: 475, to: 655, side: "left", near: 6, deep: 34, crowd: 0.34, high: 5 },
      { from: 1405, to: 1565, side: "left", near: 6, deep: 34, crowd: 0.3, high: 4.5 },
      { from: 1390, to: 1690, side: "right", near: 6, deep: 32, crowd: 0.2, high: 4 },
      { from: 2305, to: 2410, side: "left", near: 6, deep: 34, crowd: 0.32, high: 5 },
      { from: 2555, to: 2705, side: "left", near: 6, deep: 34, crowd: 0.3, high: 5 },
      { from: 3140, to: 3400, side: "left", near: 6, deep: 36, crowd: 0.34, high: 5.5 },
      { from: 3750, to: 3880, side: "right", near: 6, deep: 32, crowd: 0.26, high: 4.5 },
      { from: 4060, to: 4250, side: "left", near: 6, deep: 34, crowd: 0.32, high: 5 },
      { from: 4410, to: 4740, side: "left", near: 6, deep: 36, crowd: 0.3, high: 5 },
      { from: 5070, to: 5330, side: "left", near: 6, deep: 36, crowd: 0.34, high: 5.5 },
    ],
    things: [
      { model: "screen", s: 105, side: "right", behind: 45, turn: 0.35 },
      { model: "screen", s: 420, side: "right", behind: 14, pad: [14, 6] },
      { model: "screen", s: 720, side: "right", behind: 14, pad: [14, 6] },
      { model: "screen", s: 1330, side: "right", behind: 14, pad: [14, 6] },
      { model: "screen", s: 2125, side: "right", behind: 10, pad: [14, 6] },
      { model: "screen", s: 2790, side: "right", behind: 12, pad: [14, 6] },
      { model: "screen", s: 3330, side: "right", behind: 14, pad: [14, 6] },
      { model: "screen", s: 3985, side: "right", behind: 14, pad: [14, 6] },
      { model: "screen", s: 4950, side: "right", behind: 14, pad: [14, 6] },
      { model: "screen", s: 5530, side: "right", behind: 14, pad: [14, 6] },
      { model: "camera-tower", s: 300, side: "left", behind: 7 },
      { model: "camera-tower", s: 665, side: "right", behind: 7 },
      { model: "camera-tower", s: 1235, side: "left", behind: 7 },
      { model: "camera-tower", s: 1760, side: "left", behind: 7 },
      { model: "camera-tower", s: 2020, side: "left", behind: 7 },
      { model: "camera-tower", s: 2880, side: "left", behind: 7 },
      { model: "camera-tower", s: 3560, side: "left", behind: 7 },
      { model: "camera-tower", s: 4270, side: "right", behind: 7 },
      { model: "camera-tower", s: 4780, side: "left", behind: 7 },
      { model: "camera-tower", s: 5420, side: "right", behind: 7 },
      { model: "recovery", s: 340, side: "right", behind: 9, pad: [12, 8] },
      { model: "recovery", s: 1240, side: "right", behind: 9, pad: [12, 8] },
      { model: "recovery", s: 1960, side: "right", behind: 12, pad: [12, 8] },
      { model: "recovery", s: 3010, side: "right", behind: 9, pad: [12, 8] },
      { model: "recovery", s: 3700, side: "right", behind: 9, pad: [12, 8] },
      { model: "recovery", s: 5060, side: "right", behind: 9, pad: [12, 8] },
      { model: "ambulance", s: 600, side: "right", behind: 9, pad: [10, 8] },
      { model: "ambulance", s: 2620, side: "right", behind: 9, pad: [10, 8] },
      { model: "ambulance", s: 4500, side: "right", behind: 9, pad: [10, 8] },
    ],
    bridges: [
      { s: 1255, model: "bridge" },
      { s: 2690, model: "bridge" },
      { s: 4400, model: "bridge" },
    ],
    boards: [
      { from: 330, to: 460, side: "left", brand: 0 },
      { from: 680, to: 790, side: "left", brand: 1 },
      { from: 930, to: 1030, side: "right", brand: 2 },
      { from: 1450, to: 1560, side: "right", brand: 3 },
      { from: 1800, to: 1900, side: "right", brand: 4 },
      { from: 2060, to: 2190, side: "left", brand: 5 },
      { from: 2440, to: 2550, side: "left", brand: 6 },
      { from: 2720, to: 2860, side: "right", brand: 7 },
      { from: 3000, to: 3130, side: "left", brand: 2 },
      { from: 3600, to: 3710, side: "left", brand: 1 },
      { from: 3900, to: 4030, side: "left", brand: 0 },
      { from: 4560, to: 4700, side: "right", brand: 3 },
      { from: 4880, to: 5050, side: "left", brand: 5 },
      { from: 5480, to: 5620, side: "left", brand: 6 },
    ],
    posts: [
      [60, "left"],
      [290, "left"],
      [500, "right"],
      [790, "left"],
      [1035, "right"],
      [1245, "left"],
      [1775, "right"],
      [2050, "left"],
      [2425, "left"],
      [2900, "left"],
      [3135, "left"],
      [3595, "left"],
      [3880, "left"],
      [4285, "left"],
      [4800, "left"],
      [5385, "right"],
    ],
    fields: [
      // On the meadows beyond the southern bends, and on the car park behind the main stand.
      { kind: "camping", at: [90, 1115], size: [300, 120], yaw: 0.27 },
      { kind: "parking", at: [150, 1290], size: [290, 130], yaw: 0.27 },
      { kind: "parking", at: [-525, -20], size: [190, 90], yaw: 0 },
    ],
    helipad: { s: -187, side: "right", behind: 95 },
  },
  barriers: {
    left: {
      base: [
        { from: 5670, to: 275, kind: "concrete" },
        { from: 275, to: 5670, kind: "rail" },
      ],
      tyres: [
        { from: 340, to: 480, rows: 2 },
        { from: 800, to: 890, rows: 3 },
        { from: 2050, to: 2200, rows: 3 },
        { from: 2960, to: 3150, rows: 3 },
        { from: 3610, to: 3710, rows: 2 },
        { from: 3890, to: 4030, rows: 2 },
        { from: 4870, to: 5080, rows: 3 },
        { from: 5470, to: 5610, rows: 3 },
      ],
      openings: [660, 1240, 1570, 2290, 2420, 2710, 3410, 3740, 4260, 4750, 5340],
    },
    right: {
      base: [
        { from: 5670, to: 5766, kind: "concrete" },
        { from: 5766, to: 106, kind: "none" },
        { from: 106, to: 275, kind: "concrete" },
        { from: 275, to: 5670, kind: "rail" },
      ],
      tyres: [
        { from: 935, to: 1030, rows: 3 },
        { from: 1820, to: 1960, rows: 3 },
        { from: 3750, to: 3850, rows: 2 },
        { from: 5375, to: 5440, rows: 2 },
      ],
      openings: [560, 1180, 1370, 1720, 2300, 2580, 2900, 3250, 3480, 4100, 4460, 4800, 5250],
    },
    braking: [
      { s: 690, side: "left" },
      { s: 1730, side: "right" },
      { s: 4770, side: "left" },
      { s: 5290, side: "right" },
    ],
    boards: [150, 100, 50],
  },
  // Two bands beside each other: a wide one along the kerb and a narrow one where the asphalt ends.
  painted: (
    [
      [330, 480, "left", 20],
      [805, 895, "left", 16],
      [935, 1040, "right", 11],
      [1825, 1975, "right", 18],
      [2060, 2255, "left", 15],
      [2960, 3170, "left", 18],
      [3610, 3725, "left", 9],
      [3890, 4040, "left", 15],
      [4880, 5100, "left", 24],
      [5470, 5620, "left", 18],
    ] as const
  ).flatMap(([from, to, side, wide]) => [
    { from, to, side, out: [2.2, Math.min(8, wide * 0.55)] as const },
    { from: from + 12, to: to - 8, side, out: [wide - 1.6, wide] as const },
  ]),
  humps: [
    { from: 806, to: 836, side: "right" },
    { from: 920, to: 944, side: "left" },
    { from: 1806, to: 1834, side: "left" },
    { from: 5370, to: 5388, side: "left" },
    { from: 5446, to: 5474, side: "right" },
  ],
  colours: {
    // Cool green after a wet spring, pale flint.
    grass: [0.07, 0.115, 0.032],
    gravel: [0.42, 0.37, 0.28],
    paint: [
      [0.012, 0.04, 0.17],
      [0.5, 0.52, 0.52],
    ],
  },
  look: {
    hours: {
      // Clear and pale: the wind has blown the haze away.
      evening: {
        up: 17,
        sun: [4.1, 3.25, 2.35],
        clouds: 0.46,
        haze: 0.00005,
        mist: { density: 0.0001, height: -10, depth: 60 },
        exposure: 1.2,
      },
      noon: { up: 54, sun: [3.3, 3.2, 3.05], clouds: 0.56, haze: 0.000035 },
      overcast: { sun: [0.7, 0.72, 0.76], sky: 2.7, clouds: 0.92, haze: 0.00008 },
    },
    ground: {
      // Runways and yards of the airfield: concrete, seventy years old.
      asphalt: { layer: "concrete", color: [0.72, 0.71, 0.66] },
      // Stubble.
      hay: {
        layer: "crop",
        color: [0.36, 0.3, 0.16],
        size: 1,
        grass: { height: 0.14, color: [0.36, 0.3, 0.14], dry: 1 },
        dense: 190,
      },
    },
    houses: {
      // Brick, some of it whitewashed, under brown tiles and slate.
      wall0: [0.62, 0.58, 0.5],
      wall1: [0.42, 0.2, 0.12],
      wall2: [0.36, 0.15, 0.09],
      wall3: [0.46, 0.25, 0.15],
      wall4: [0.5, 0.36, 0.22],
      roofRed: [0.17, 0.075, 0.05],
    },
    venue: [
      [TIMBER, [0.3, 0.32, 0.34]],
      [CLADDING, [0.7, 0.72, 0.73]],
      [seats([0.24, 0.012, 0.016]), GREEN],
      [paint([0.24, 0.012, 0.016], 0.7), GREEN],
      [paint([0.24, 0.06, 0.06], 0.6), [0.06, 0.11, 0.075]],
      [seats([0.8, 0.2, 0.015]), PLUM],
      [paint([0.8, 0.2, 0.015], 0.7), PLUM],
      [paint([0.38, 0.22, 0.15], 0.6), [0.19, 0.12, 0.14]],
    ],
  },
};
