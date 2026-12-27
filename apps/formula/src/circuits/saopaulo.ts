/**
 * Paulista (São Paulo): a bowl in the middle of a city. The road falls from the start to a lake, turns back on itself in the infield and climbs
 * again along concrete steps full of people. Red earth, palms, towers all around. Our own arrangement.
 */
import { cast, paint, seats, sheet } from "../venue/kit";
import type { Venue } from "../venue/plan";
import type { Circuit } from "./circuit";

const venue: Venue = {
  pits: {
    side: "left",
    from: -116,
    to: 110,
    lane: 17,
    doors: 27,
    back: 56,
    first: -105,
    bay: 18,
  },
  tribunes: [
    // One long flight of steps from the last bend to the end of the start straight.
    { kind: "open", s: 3622, side: "right", behind: 6, bays: 6, level: 3 },
    { kind: "open", s: 3722, side: "right", behind: 6, bays: 8, level: 4 },
    { kind: "open", s: 3828, side: "right", behind: 6, bays: 8, level: 4 },
    { kind: "open", s: 3934, side: "right", behind: 6, bays: 7, level: 4 },
    { kind: "open", s: 4042, side: "right", behind: 6, bays: 7, level: 4 },
    { kind: "open", s: 4128, side: "right", behind: 5, bays: 5, level: 3 },
    { kind: "main", s: 4256, side: "right", behind: 5, bays: 14 },
    { kind: "open", s: 150, side: "right", behind: 5, bays: 11, level: 4 },
    // The S at the top, seen from the slope outside.
    { kind: "roofed", s: 318, side: "right", behind: 6, bays: 5 },
    { kind: "open", s: 560, side: "right", behind: 6, bays: 6, level: 3 },
    { kind: "open", s: 668, side: "right", behind: 6, bays: 6, level: 3 },
    { kind: "roofed", s: 1420, side: "right", behind: 6, bays: 6 },
    // The infield.
    { kind: "roofed", s: 2030, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 3000, side: "right", behind: 6, bays: 6, level: 3 },
    { kind: "open", s: 3300, side: "right", behind: 6, bays: 5, level: 3 },
  ],
  banks: [
    { from: 725, to: 860, side: "right", near: 5, deep: 40, crowd: 0.34 },
    { from: 1060, to: 1190, side: "right", near: 5, deep: 40, crowd: 0.26 },
    { from: 1560, to: 1640, side: "right", near: 5, deep: 34, crowd: 0.28 },
    { from: 1730, to: 1900, side: "left", near: 5, deep: 38, crowd: 0.3 },
    { from: 2076, to: 2120, side: "left", near: 5, deep: 34, crowd: 0.36 },
    { from: 2470, to: 2570, side: "left", near: 5, deep: 32, crowd: 0.34 },
    { from: 3050, to: 3200, side: "left", near: 5, deep: 44, crowd: 0.32 },
  ],
  things: [
    { model: "tents", s: 1240, side: "left", behind: 30, pad: [62, 20] },
    { model: "tents", s: 3390, side: "left", behind: 40, pad: [62, 20] },
    { model: "screen", s: 232, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 610, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 1430, side: "left", behind: 14, pad: [14, 6] },
    { model: "screen", s: 2010, side: "right", behind: 12, pad: [14, 6] },
    { model: "screen", s: 3060, side: "right", behind: 30, pad: [14, 6] },
    { model: "screen", s: 3560, side: "left", behind: 10, pad: [14, 6] },
    { model: "screen", s: 3860, side: "left", behind: 8, pad: [14, 6] },
    { model: "camera-tower", s: 262, side: "left", behind: 7 },
    { model: "camera-tower", s: 505, side: "right", behind: 6 },
    { model: "camera-tower", s: 960, side: "right", behind: 6 },
    { model: "camera-tower", s: 1330, side: "left", behind: 6 },
    { model: "camera-tower", s: 1690, side: "left", behind: 6 },
    { model: "camera-tower", s: 1950, side: "right", behind: 6 },
    { model: "camera-tower", s: 2400, side: "right", behind: 6 },
    { model: "camera-tower", s: 2860, side: "left", behind: 6 },
    { model: "camera-tower", s: 3230, side: "left", behind: 6 },
    { model: "camera-tower", s: 3500, side: "right", behind: 6 },
    { model: "camera-tower", s: 3990, side: "left", behind: 5 },
    { model: "recovery", s: 450, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 1500, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 2220, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3440, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 1000, side: "left", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 2930, side: "left", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 1010, model: "bridge" },
    { s: 1850, model: "bridge" },
  ],
  boards: [
    { from: 395, to: 440, side: "right", brand: 4 },
    { from: 600, to: 700, side: "left", brand: 1 },
    { from: 880, to: 990, side: "left", brand: 6 },
    { from: 1200, to: 1310, side: "left", brand: 0 },
    { from: 1450, to: 1560, side: "left", brand: 3 },
    { from: 1660, to: 1720, side: "right", brand: 5 },
    { from: 1920, to: 2000, side: "right", brand: 7 },
    { from: 2130, to: 2200, side: "left", brand: 2 },
    { from: 2400, to: 2470, side: "right", brand: 4 },
    { from: 2600, to: 2640, side: "left", brand: 1 },
    { from: 2870, to: 2960, side: "right", brand: 0 },
    { from: 3210, to: 3290, side: "left", brand: 6 },
    { from: 3440, to: 3540, side: "left", brand: 3 },
    { from: 3600, to: 3840, side: "left", brand: 5 },
  ],
  posts: [
    [60, "right"],
    [242, "right"],
    [382, "right"],
    [850, "right"],
    [1090, "right"],
    [1326, "right"],
    [1482, "right"],
    [1943, "left"],
    [2239, "left"],
    [2359, "left"],
    [2567, "left"],
    [2823, "right"],
    [3163, "right"],
    [3307, "right"],
    [3543, "right"],
    [3880, "right"],
  ],
  fields: [{ kind: "parking", at: [130, 480], size: [90, 60], yaw: 0.6 }],
  helipad: { s: 60, side: "left", behind: 95 },
};

export const SAOPAULO: Circuit = {
  folder: "saopaulo",
  name: "Paulista",
  laps: 6,
  medals: { gold: 71, silver: 74.5, bronze: 80 },
  venue,
  barriers: {
    left: {
      base: [
        { from: 4091, to: 4187, kind: "concrete" },
        { from: 4187, to: 88, kind: "none" },
        { from: 88, to: 210, kind: "concrete" },
        { from: 210, to: 4091, kind: "rail" },
      ],
      tyres: [
        { from: 470, to: 550, rows: 3 },
        { from: 2050, to: 2200, rows: 3 },
        { from: 2310, to: 2390, rows: 3 },
        { from: 2700, to: 2800, rows: 3 },
      ],
      openings: [430, 720, 1080, 1400, 1800, 2260, 2640, 3000, 3300, 3560, 3900],
    },
    right: {
      base: [
        { from: 4091, to: 210, kind: "concrete" },
        { from: 210, to: 4091, kind: "rail" },
      ],
      tyres: [
        { from: 330, to: 410, rows: 3 },
        { from: 600, to: 760, rows: 3 },
        { from: 1400, to: 1490, rows: 3 },
        { from: 2450, to: 2550, rows: 3 },
        { from: 2930, to: 3060, rows: 3 },
        { from: 3230, to: 3320, rows: 3 },
        { from: 3640, to: 3760, rows: 2 },
      ],
      openings: [240, 520, 900, 1250, 1540, 1800, 2100, 2340, 2660, 2860, 3140, 3380, 3580, 3960],
    },
    braking: [
      { s: 267, side: "right" },
      { s: 1351, side: "right" },
      { s: 1968, side: "left" },
      { s: 2380, side: "right" },
      { s: 3190, side: "right" },
    ],
    boards: [150, 100, 50],
  },
  // Beside every bend the ground is asphalt for eight metres.
  painted: [
    { from: 300, to: 440, side: "right", out: [2.4, 7.5] },
    { from: 425, to: 530, side: "left", out: [2.4, 7.5] },
    { from: 580, to: 800, side: "right", out: [2.4, 7.5] },
    { from: 1385, to: 1510, side: "right", out: [2.4, 7.5] },
    { from: 2050, to: 2262, side: "left", out: [2.4, 7.5] },
    { from: 2435, to: 2590, side: "right", out: [2.4, 7.5] },
    { from: 2912, to: 3098, side: "right", out: [2.4, 7.5] },
    { from: 3215, to: 3336, side: "right", out: [2.4, 7.5] },
    { from: 3612, to: 3760, side: "right", out: [2.4, 7.5] },
  ],
  humps: [
    { from: 356, to: 380, side: "left" },
    { from: 440, to: 462, side: "right" },
    { from: 2440, to: 2476, side: "left" },
    { from: 2738, to: 2764, side: "right" },
  ],
  colours: {
    grass: [0.072, 0.1, 0.024],
    gravel: [0.36, 0.2, 0.12],
    kerbs: [
      [0.02, 0.16, 0.06],
      [0.72, 0.5, 0.03],
    ],
    paint: [
      [0.015, 0.1, 0.045],
      [0.66, 0.48, 0.04],
    ],
  },
  look: {
    hours: {
      // Half past four in November, the sun over the reservoir in the west; clouds tower up for the evening's storm.
      evening: {
        up: 25,
        from: 259,
        sun: [4.5, 3.6, 2.5],
        sky: 3.7,
        clouds: 0.48,
        haze: 0.00009,
        mist: { density: 0.00012, height: 0, depth: 120 },
        exposure: 1.1,
      },
      // South of the equator it stands in the north.
      noon: { up: 74, from: 12, clouds: 0.5, haze: 0.00006 },
      mist: { up: 12, from: 104, mist: { density: 0.0026, height: -14, depth: 26 } },
      overcast: { from: 330, haze: 0.00014 },
      dusk: { from: 250, haze: 0.00012, mist: { density: 0.0006, height: -20, depth: 40 } },
      rain: { from: 320, haze: 0.00034 },
    },
    ground: {
      turf: {
        color: [0.92, 0.9, 0.62],
        grass: { height: 0.09, color: [0.11, 0.165, 0.035], dry: 0.2 },
      },
      meadow: {
        color: [0.9, 0.93, 0.62],
        grass: { height: 0.62, color: [0.1, 0.18, 0.03], dry: 0.25 },
      },
      wood: { color: [1.1, 0.8, 0.6] },
      gravel: { color: [0.62, 0.42, 0.3] },
      asphalt: { color: [1.7, 1.62, 1.5] },
      // Yards and pavements between the houses, and the bare earth of the plateau.
      mown: { layer: "concrete", color: [0.4, 0.35, 0.29], size: 1, grass: undefined, dense: 0 },
      hay: { layer: "soil", color: [1.75, 0.86, 0.52], size: 1, grass: undefined, dense: 0 },
      soil: { color: [1.75, 0.86, 0.52] },
      crowns: { color: [0.026, 0.05, 0.014] },
      // Out of far.bin: the two reservoirs.
      rock: { color: [0.075, 0.1, 0.115], roughness: 0.22 },
    },
    trees: { leaves: [0.85, 1.02, 0.6], bush: [0.9, 1, 0.6] },
    crowns: 1.3,
    venue: [
      // Bare steps of concrete under all those people, and pits in white instead of timber.
      [seats([0.8, 0.2, 0.015]), [0.27, 0.262, 0.245]],
      [seats([0.24, 0.245, 0.26]), [0.27, 0.262, 0.245]],
      [paint([0.8, 0.2, 0.015], 0.7), [0.27, 0.262, 0.245]],
      [paint([0.24, 0.245, 0.26], 0.7), [0.27, 0.262, 0.245]],
      [paint([0.38, 0.22, 0.15], 0.6), [0.27, 0.26, 0.24]],
      [paint([0.23, 0.11, 0.045], 0.7), [0.62, 0.62, 0.6]],
      [sheet([0.62, 0.64, 0.66]), [0.7, 0.69, 0.64]],
      [cast([0.45, 0.44, 0.42]), [0.5, 0.46, 0.41]],
    ],
    city: true,
    far: "mown",
    // Yellow with green, blue with white.
    crowd: [0.95, 0.8, 0.1, 0.06, 0.45, 0.2, 0.08, 0.2, 0.55, 0.88, 0.88, 0.86],
  },
};
