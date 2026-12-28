/**
 * Anahuac (Mexico City): a flat sports park in the middle of an endless city on the bed of a dry lake, 2,230 m up. A long straight, esses between
 * dry lawns, and then the road dives into a stadium and leaves it through a painted gate. Volcanoes stand over the haze in the south-east.
 * Our own arrangement.
 */
import { paint, seats, sheet } from "../venue/kit";
import type { Bank, Boards, Thing, Tribune, Venue } from "../venue/plan";
import type { Circuit } from "./circuit";

const stand = (
  kind: Tribune["kind"],
  s: number,
  side: Tribune["side"],
  bays: number,
  behind = 6,
): Tribune => ({ kind, s, side, bays, behind });
const bank = (from: number, to: number, side: Bank["side"], high = 3): Bank => ({
  from,
  to,
  side,
  near: 5,
  deep: 32,
  crowd: 0.32,
  high,
});
const thing = (
  model: string,
  s: number,
  side: Thing["side"],
  behind: number,
  pad?: Thing["pad"],
): Thing => ({ model, s, side, behind, ...(pad && { pad }) });
const boards = (from: number, to: number, side: Boards["side"], brand: number): Boards => ({
  from,
  to,
  side,
  brand,
});
const SCREEN = [14, 6] as const;
const TRUCK = [12, 8] as const;
/** The road's own bearing along the start straight, for what stands square to it. */
const ALONG = -0.135;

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
    // A wall of people on both sides of the long straight.
    stand("main", 8, "left", 22, 5),
    stand("roofed", 276, "left", 18),
    stand("open", 480, "left", 13),
    stand("roofed", 236, "right", 14),
    stand("open", 416, "right", 12),
    stand("roofed", 760, "left", 7),
    // The bends at its end.
    stand("main", 886, "left", 9),
    stand("roofed", 1150, "left", 6),
    stand("open", 1290, "left", 9),
    stand("roofed", 1716, "left", 8),
    stand("roofed", 1900, "left", 6),
    stand("open", 2036, "left", 7),
    stand("open", 2180, "left", 8),
    stand("roofed", 2320, "left", 5),
    stand("open", 2490, "left", 6),
    stand("open", 2620, "right", 5),
    stand("roofed", 2760, "left", 5),
    stand("open", 3090, "left", 8),
    stand("open", 3230, "left", 9),
    stand("roofed", 3372, "left", 5),
    // Around the stadium's outside.
    stand("roofed", 3836, "left", 6),
    stand("open", 3950, "left", 7),
  ],
  // The old ball park: a horseshoe around the hairpin, and a second stand across the road from it.
  bowls: [
    {
      front: [
        [-531, -134],
        [-531, -322, 24],
        [-676, -322, 14],
        [-676, -300],
      ],
      shells: true,
    },
    {
      front: [
        [-750, -262],
        [-724, -243, 24],
        [-594, -230],
      ],
    },
  ],
  banks: [
    bank(560, 740, "left"),
    // None on the right of the straight: over the low city there one sees the volcanoes.
    bank(1450, 1640, "left"),
    bank(1240, 1500, "right"),
    bank(2420, 2550, "right"),
    bank(2850, 3010, "left"),
    bank(2920, 3120, "right"),
  ],
  things: [
    thing("screen", 160, "left", 9, SCREEN),
    thing("screen", 560, "right", 40, SCREEN),
    thing("screen", 1090, "right", 14, SCREEN),
    thing("screen", 1160, "right", 40, SCREEN),
    thing("screen", 1830, "right", 9, SCREEN),
    thing("screen", 2000, "right", 9, SCREEN),
    thing("screen", 2690, "left", 12, SCREEN),
    thing("screen", 3150, "right", 40, SCREEN),
    thing("screen", 3508, "left", 4, SCREEN),
    thing("camera-tower", 540, "left", 7),
    thing("camera-tower", 936, "left", 7),
    thing("camera-tower", 1140, "right", 7),
    thing("camera-tower", 1420, "left", 7),
    thing("camera-tower", 1790, "right", 6),
    thing("camera-tower", 1970, "left", 7),
    thing("camera-tower", 2360, "right", 6),
    thing("camera-tower", 2570, "left", 7),
    thing("camera-tower", 2830, "left", 7),
    thing("camera-tower", 3330, "right", 6),
    thing("camera-tower", 3590, "right", 4),
    thing("camera-tower", 3780, "right", 5),
    thing("camera-tower", 4040, "left", 6),
    thing("recovery", 900, "right", 9, TRUCK),
    thing("recovery", 1690, "right", 9, TRUCK),
    thing("recovery", 2400, "left", 9, TRUCK),
    thing("recovery", 3290, "right", 9, TRUCK),
    thing("ambulance", 1530, "right", 9, [10, 8]),
    thing("ambulance", 2590, "left", 9, [10, 8]),
    thing("tents", 640, "right", 90, [62, 20]),
    thing("tents", 1330, "right", 60, [62, 20]),
    thing("tents", 2990, "right", 70, [62, 20]),
    thing("market", 800, "right", 46, [62, 16]),
    thing("market", 1560, "right", 50, [62, 16]),
    thing("market", 3170, "right", 60, [62, 16]),
    // Flowers where the winners pass.
    ...[150, 162, 174, 186, 198, 210].map((s) => thing("marigolds", s, "left", 2.6)),
    ...[3664, 3677, 3690].map((s) => thing("marigolds", s, "left", 3.2)),
    ...[3440, 3452, 3464, 3476, 3488].map((s) => thing("marigolds", s, "left", 3)),
    ...[1008, 1020, 1082].map((s) => thing("marigolds", s, "right", 4)),
  ],
  placed: [
    ["sun-stage", -643, -302, Math.PI, [36, 18]],
    ["copper-hall", -1040, -280, 0, [150, 150]],
    ["football-pitch", -35, -541, Math.PI / 2 + ALONG],
    ["football-pitch", 70, -528, Math.PI / 2 + ALONG],
    ["football-pitch", 175, -514, Math.PI / 2 + ALONG],
    ["football-pitch", 284, -498, Math.PI / 2 + ALONG],
    ["football-pitch", 250, -30, 0.1],
    ["football-pitch", 250, 60, 0.1],
    ...[-360, -334, -308, -282, -256].map(
      (x) => ["paper-garland", x, -238 + (x + 360) * 0.13, ALONG] as const,
    ),
  ],
  bridges: [
    { s: 3712, model: "stadium-gate" },
    { s: 356, model: "paper-street" },
    { s: 610, model: "paper-street" },
    { s: 3448, model: "paper-street" },
    { s: 3524, model: "paper-street" },
    { s: 1640, model: "bridge" },
    { s: 3060, model: "bridge" },
  ],
  boards: [
    boards(620, 700, "left", 4),
    boards(960, 1020, "left", 0),
    boards(1100, 1150, "right", 3),
    boards(1500, 1600, "left", 1),
    boards(1800, 1870, "right", 2),
    boards(1880, 1950, "left", 4),
    boards(2110, 2200, "right", 6),
    boards(2345, 2430, "right", 5),
    boards(2440, 2530, "left", 0),
    boards(2720, 2810, "left", 7),
    boards(2860, 2960, "left", 2),
    boards(3130, 3240, "right", 1),
    boards(3400, 3520, "right", 4),
    boards(3560, 3630, "right", 0),
    boards(3640, 3700, "left", 3),
    boards(3820, 3930, "right", 5),
    boards(4000, 4070, "left", 6),
  ],
  posts: [
    [60, "left"],
    [490, "left"],
    [710, "left"],
    [922, "left"],
    [1066, "right"],
    [1410, "right"],
    [1753, "right"],
    [1953, "left"],
    [2305, "right"],
    [2477, "left"],
    [2669, "left"],
    [3000, "right"],
    [3341, "left"],
    [3525, "right"],
    [3692, "right"],
    [3950, "left"],
  ],
  fields: [
    { kind: "parking", at: [560, 380], size: [70, 110], yaw: -0.6 },
    { kind: "parking", at: [-140, -470], size: [80, 60], yaw: ALONG },
  ],
  helipad: { s: -205, side: "right", behind: 95 },
};

/** Outside of the bends: bars on the asphalt, and arrows where there is room. */
const WIDE = [
  [956, 1056, "left"],
  [1046, 1096, "right"],
  [1098, 1190, "left"],
  [1784, 1850, "right"],
  [1860, 1966, "left"],
  [1992, 2116, "left"],
  [2336, 2436, "right"],
  [2436, 2520, "left"],
  [2530, 2640, "right"],
  [2710, 2806, "left"],
  [2816, 2930, "right"],
  [3374, 3480, "left"],
  [3560, 3630, "right"],
  [3634, 3712, "left"],
  [3784, 3996, "left"],
] as const;

export const MEXICO: Circuit = {
  folder: "mexico",
  name: "Anahuac",
  laps: 6,
  medals: { gold: 79.5, silver: 83.5, bronze: 90 },
  venue,
  barriers: {
    left: {
      base: [
        { from: 4072, to: 285, kind: "concrete" },
        { from: 285, to: 3360, kind: "rail" },
        { from: 3360, to: 3760, kind: "concrete" },
        { from: 3760, to: 4072, kind: "rail" },
      ],
      tyres: [
        { from: 970, to: 1050, rows: 4 },
        { from: 1120, to: 1190, rows: 3 },
        { from: 1870, to: 1950, rows: 3 },
        { from: 2010, to: 2100, rows: 3 },
        { from: 2450, to: 2530, rows: 3 },
        { from: 2720, to: 2810, rows: 3 },
        { from: 3390, to: 3470, rows: 4 },
        { from: 3640, to: 3700, rows: 3 },
        { from: 3800, to: 3900, rows: 2 },
      ],
      openings: [400, 620, 1080, 1400, 1600, 1980, 2280, 2600, 3000, 3300, 4000],
    },
    right: {
      base: [
        { from: 4072, to: 4168, kind: "concrete" },
        { from: 4168, to: 88, kind: "none" },
        { from: 88, to: 285, kind: "concrete" },
        { from: 285, to: 3390, kind: "rail" },
        { from: 3390, to: 3770, kind: "concrete" },
        { from: 3770, to: 4072, kind: "rail" },
      ],
      tyres: [
        { from: 1056, to: 1092, rows: 3 },
        { from: 1796, to: 1846, rows: 4 },
        { from: 2350, to: 2430, rows: 3 },
        { from: 2540, to: 2630, rows: 3 },
        { from: 2830, to: 2920, rows: 3 },
        { from: 3566, to: 3620, rows: 4 },
      ],
      openings: [340, 700, 940, 1200, 1500, 1700, 2100, 2300, 2700, 3000, 3300, 4000],
    },
    braking: [
      { s: 947, side: "left" },
      { s: 1778, side: "right" },
    ],
    boards: [150, 100, 50],
  },
  painted: WIDE.map(([from, to, side]) => ({ from, to, side, out: [2.4, 6] as const })),
  marks: WIDE.filter(([from, to]) => to - from > 95).map(([from, to, side]) => ({
    from: from + 12,
    to: to - 12,
    side,
    out: [6.4, 11] as const,
  })),
  humps: [
    { from: 1060, to: 1080, side: "left" },
    { from: 1110, to: 1132, side: "right" },
    { from: 1806, to: 1826, side: "left" },
    { from: 3642, to: 3658, side: "right" },
  ],
  colours: {
    grass: [0.115, 0.118, 0.042],
    gravel: [0.33, 0.26, 0.19],
    kerbs: [
      [0.62, 0.03, 0.2],
      [0.72, 0.7, 0.66],
    ],
    paint: [
      [0.02, 0.25, 0.1],
      [0.72, 0.2, 0.02],
    ],
  },
  look: {
    hours: {
      // Five in the afternoon late in October. Smog lies on the lake bed; over it the air is thin and clear.
      evening: {
        up: 22,
        from: 251,
        sun: [4.7, 3.5, 2.3],
        sky: 3.7,
        clouds: 0.17,
        haze: 0.000014,
        mist: { density: 0.0004, height: 20, depth: 90 },
        exposure: 1.1,
      },
      // The storm of the day builds up over the rim of the valley.
      noon: {
        up: 58,
        from: 184,
        clouds: 0.55,
        haze: 0.000012,
        mist: { density: 0.0003, height: 20, depth: 110 },
      },
      mist: { up: 12, from: 106, haze: 0.00002, mist: { density: 0.0012, height: 6, depth: 40 } },
      overcast: { haze: 0.00003, mist: { density: 0.0004, height: 30, depth: 140 } },
      dusk: { from: 257, haze: 0.000016, mist: { density: 0.0006, height: 14, depth: 70 } },
      rain: { haze: 0.0004 },
    },
    snow: 3650,
    arrows: [
      [1, 0.07, 0.34],
      [1.5, 1.45, 1.35],
      [0.04, 0.42, 0.17],
    ],
    ground: {
      turf: {
        color: [2.1, 1.2, 2.7],
        grass: { height: 0.06, color: [0.17, 0.165, 0.06], dry: 0.5 },
      },
      meadow: {
        color: [2.2, 1.2, 2.8],
        grass: { height: 0.3, color: [0.2, 0.175, 0.07], dry: 0.7 },
      },
      wood: { color: [1.1, 0.95, 0.8] },
      gravel: { color: [0.6, 0.5, 0.4] },
      // Yards and pavements between the houses, and the dust of the lake.
      mown: { layer: "concrete", color: [0.44, 0.41, 0.37], size: 1, grass: undefined, dense: 0 },
      hay: { layer: "soil", color: [1.35, 1.4, 1.5], size: 1, grass: undefined, dense: 0 },
      soil: { color: [1.35, 1.4, 1.5] },
      crowns: { color: [0.03, 0.045, 0.02] },
      rock: { color: [0.2, 0.17, 0.15] },
    },
    trees: { leaves: [0.9, 0.82, 0.7], bush: [1, 0.85, 0.75], needles: [0.9, 0.85, 0.8] },
    // Ash trees, and here and there a jacaranda.
    leaves: [
      [0.62, 0.62, 0.5],
      [1.55, 0.72, 6.6],
    ],
    crowns: 1.15,
    city: true,
    far: "mown",
    town: {
      flat: true,
      white: [0.74, 0.7, 0.63],
      cream: [0.74, 0.52, 0.27],
      ochre: [0.7, 0.33, 0.09],
      rose: [0.68, 0.25, 0.24],
      sky: [0.16, 0.47, 0.48],
      green: [0.36, 0.5, 0.26],
      mortar: [0.4, 0.37, 0.33],
      tank: [0.05, 0.045, 0.04],
    },
    towers: {
      windows: [1.5, 1.05, 0.5],
      glass: [
        [0.5, 0.56, 0.6],
        [0.6, 0.5, 0.38],
      ],
      streets: [9, 5.4, 2.2],
    },
    venue: [
      // Pink and leaf green instead of orange, white pits, seats in the city's colours.
      [seats([0.8, 0.2, 0.015]), [0.6, 0.04, 0.2]],
      [paint([0.8, 0.2, 0.015], 0.7), [0.6, 0.04, 0.2]],
      [paint([0.38, 0.22, 0.15], 0.6), [0.34, 0.14, 0.17]],
      [seats([0.24, 0.012, 0.016]), [0.03, 0.2, 0.1]],
      [paint([0.24, 0.06, 0.06], 0.6), [0.07, 0.2, 0.12]],
      [seats([0.012, 0.035, 0.16]), [0.55, 0.13, 0.02]],
      [seats([0.04, 0.14, 0.4]), [0.6, 0.34, 0.03]],
      [paint([0.025, 0.065, 0.2], 0.6), [0.5, 0.18, 0.03]],
      [paint([0.23, 0.11, 0.045], 0.7), [0.62, 0.05, 0.22]],
      [sheet([0.62, 0.64, 0.66]), [0.7, 0.66, 0.6]],
    ],
    // Pink with marigold, green with white.
    crowd: [0.9, 0.14, 0.42, 1, 0.72, 0.1, 0.04, 0.5, 0.32, 0.92, 0.91, 0.87],
  },
};
