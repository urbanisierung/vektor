/**
 * Austin: the start runs at a wall of a hill with people on all of it. From its top the road falls through fast bends over open ranch land;
 * dry grass, low dark oaks in clumps, the city small and blue on the horizon. Wide asphalt beside the bends with arrows in red, white and
 * blue; a lookout of crossed timbers and an open-air stage within the long bend. Our own arrangement.
 */
import { CAST, paint, seats } from "../venue/kit";
import { TIMBER } from "../venue/models/pits-parts";
import type { Side, Venue } from "../venue/plan";
import { dice } from "../venue/plan";
import type { Circuit } from "./circuit";

type Things = Venue["things"];

const NAVY: [number, number, number] = [0.014, 0.034, 0.12];
const BRICK: [number, number, number] = [0.22, 0.03, 0.022];
const STONE: [number, number, number] = [0.3, 0.27, 0.21];

/** Pastures: a fence along the road at `out` metres behind the wall, so many cattle up to `deep` metres beyond it. */
const PASTURES = [
  [2560, 2920, "right", 34, 26, 55],
  [1600, 1760, "left", 40, 12, 45],
  [2090, 2200, "left", 30, 12, 22],
] as const satisfies readonly (readonly [number, number, Side, number, number, number])[];
const fences: Things = PASTURES.flatMap(([from, to, side, out]) =>
  Array.from({ length: Math.floor((to - from) / 12) }, (_, i) => ({
    model: "cattle-fence",
    s: from + i * 12,
    side,
    behind: out,
  })),
);
const cattle: Things = PASTURES.flatMap(([from, to, side, out, count, deep], herd) => {
  const roll = dice(67 + herd);
  return Array.from({ length: count }, () => ({
    model: ["cow-brown", "cow-brown", "cow-standing"][Math.floor(roll() * 2.4)]!,
    s: from + (to - from) * roll(),
    side,
    behind: out + 6 + deep * roll(),
    turn: roll() * Math.PI * 2,
  }));
});

/** Where cars run wide: metres of asphalt beyond the edge are 16. */
const WIDE = [
  [405, 540, "right"],
  [645, 800, "left"],
  [925, 1015, "right"],
  [1012, 1108, "left"],
  [1110, 1215, "right"],
  [1258, 1440, "left"],
  [1500, 1640, "right"],
  [1636, 1758, "left"],
  [1738, 1830, "right"],
  [1930, 2022, "right"],
  [2310, 2430, "right"],
  [3502, 3606, "right"],
  [3716, 3900, "left"],
  [3966, 4102, "right"],
  [4198, 4484, "left"],
  [4742, 4855, "right"],
  [5034, 5134, "right"],
] as const satisfies readonly (readonly [number, number, Side])[];

const venue: Venue = {
  pits: {
    side: "left",
    from: -140,
    to: 110,
    lane: 17,
    doors: 27,
    back: 118,
    first: -105,
    bay: 18,
    roof: "wing",
  },
  tribunes: [
    { kind: "main", s: 8, side: "right", behind: 5, bays: 22 },
    { kind: "open", s: -212, side: "right", behind: 5, bays: 12 },
    // On the top of the hill, looking down at the grid.
    { kind: "roofed", s: 432, side: "right", behind: 10, bays: 8, turn: 0.4 },
    { kind: "open", s: 612, side: "right", behind: 6, bays: 7, level: 1 },
    { kind: "open", s: 958, side: "right", behind: 6, bays: 6 },
    { kind: "open", s: 1325, side: "left", behind: 6, bays: 8 },
    { kind: "open", s: 1420, side: "right", behind: 6, bays: 7 },
    { kind: "roofed", s: 1545, side: "right", behind: 6, bays: 6 },
    { kind: "roofed", s: 1815, side: "right", behind: 6, bays: 6 },
    // The hairpin far out: one on the hill above it, one behind it.
    { kind: "open", s: 2215, side: "right", behind: 6, bays: 8 },
    { kind: "roofed", s: 2345, side: "right", behind: 7, bays: 6 },
    { kind: "open", s: 2470, side: "left", behind: 6, bays: 6 },
    // The end of the long straight.
    { kind: "roofed", s: 3385, side: "right", behind: 6, bays: 12 },
    { kind: "roofed", s: 3524, side: "right", behind: 6, bays: 5 },
    // The stadium around the slow part.
    { kind: "open", s: 3640, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 3780, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 4022, side: "right", behind: 6, bays: 7 },
    { kind: "roofed", s: 4132, side: "right", behind: 6, bays: 8 },
    { kind: "open", s: 4655, side: "right", behind: 6, bays: 8, level: 2 },
    { kind: "roofed", s: 4790, side: "right", behind: 6, bays: 6 },
    { kind: "roofed", s: 5054, side: "right", behind: 6, bays: 6 },
  ],
  banks: [
    // The hill: both sides of the climb, and its brow left and right of the stand.
    { from: 168, to: 378, side: "right", near: 5, deep: 46, crowd: 0.42 },
    { from: 215, to: 330, side: "left", near: 5, deep: 34, crowd: 0.4 },
    { from: 492, to: 562, side: "right", near: 5, deep: 30, crowd: 0.36, high: 3 },
    { from: 662, to: 850, side: "right", near: 5, deep: 44, crowd: 0.34 },
    { from: 1015, to: 1096, side: "right", near: 5, deep: 30, crowd: 0.3 },
    { from: 1112, to: 1255, side: "right", near: 5, deep: 34, crowd: 0.28 },
    { from: 1270, to: 1362, side: "right", near: 5, deep: 34, crowd: 0.26 },
    { from: 1620, to: 1665, side: "right", near: 5, deep: 26, crowd: 0.28 },
    { from: 1865, to: 1960, side: "right", near: 5, deep: 36, crowd: 0.3 },
    { from: 2272, to: 2305, side: "right", near: 5, deep: 42, crowd: 0.36 },
    { from: 2690, to: 2880, side: "left", near: 6, deep: 36, crowd: 0.2 },
    { from: 3100, to: 3180, side: "left", near: 6, deep: 28, crowd: 0.2 },
    { from: 4350, to: 4430, side: "right", near: 5, deep: 18, crowd: 0.3 },
    { from: 4490, to: 4600, side: "right", near: 5, deep: 30, crowd: 0.26, high: 3 },
    { from: 5122, to: 5215, side: "right", near: 5, deep: 32, crowd: 0.32 },
  ],
  things: [
    ...fences,
    ...cattle,
    { model: "lookout", s: 4372, side: "right", behind: 34, pad: [20, 22] },
    { model: "stage", s: 4478, side: "right", behind: 62, pad: [46, 50] },
    { model: "water-tower", s: 1500, side: "right", behind: 232, pad: [16, 18] },
    { model: "windpump", s: 2760, side: "right", behind: 62 },
    { model: "windpump", s: 1690, side: "left", behind: 74 },
    { model: "windpump", s: 2050, side: "right", behind: 96 },
    // Eighteen kilometres to the north-west, seen from every crest.
    { model: "skyline", s: 896, side: "left", behind: 17850 },
    { model: "screen", s: 205, side: "left", behind: 14, turn: -0.5, pad: [14, 6] },
    { model: "screen", s: 455, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 740, side: "left", behind: 14, pad: [14, 6] },
    { model: "screen", s: 1130, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 1490, side: "left", behind: 14, pad: [14, 6] },
    { model: "screen", s: 1800, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 2370, side: "left", behind: 9, pad: [14, 6] },
    { model: "screen", s: 3400, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 4160, side: "left", behind: 9, pad: [14, 6] },
    { model: "screen", s: 4690, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 5040, side: "left", behind: 12, pad: [14, 6] },
    { model: "camera-tower", s: 350, side: "left", behind: 6 },
    { model: "camera-tower", s: 590, side: "left", behind: 6 },
    { model: "camera-tower", s: 862, side: "left", behind: 6 },
    { model: "camera-tower", s: 1262, side: "right", behind: 6 },
    { model: "camera-tower", s: 1590, side: "left", behind: 6 },
    { model: "camera-tower", s: 1905, side: "left", behind: 6 },
    { model: "camera-tower", s: 2270, side: "left", behind: 6 },
    { model: "camera-tower", s: 2620, side: "left", behind: 6 },
    { model: "camera-tower", s: 3240, side: "left", behind: 6 },
    { model: "camera-tower", s: 3480, side: "left", behind: 6 },
    { model: "camera-tower", s: 3690, side: "right", behind: 6 },
    { model: "camera-tower", s: 3925, side: "left", behind: 6 },
    { model: "camera-tower", s: 4290, side: "right", behind: 6 },
    { model: "camera-tower", s: 4720, side: "right", behind: 6 },
    { model: "camera-tower", s: 5000, side: "left", behind: 6 },
    { model: "recovery", s: 560, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 1235, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 2060, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3300, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 4880, side: "left", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 820, side: "left", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 2560, side: "left", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 4060, side: "left", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 868, model: "bridge" },
    { s: 1985, model: "bridge" },
    { s: 3010, model: "bridge" },
  ],
  boards: [
    { from: 385, to: 480, side: "right", brand: 0 },
    { from: 690, to: 790, side: "left", brand: 1 },
    { from: 1020, to: 1105, side: "right", brand: 2 },
    { from: 1280, to: 1370, side: "left", brand: 3 },
    { from: 1500, to: 1590, side: "right", brand: 4 },
    { from: 1770, to: 1850, side: "right", brand: 5 },
    { from: 2310, to: 2385, side: "right", brand: 6 },
    { from: 2420, to: 2520, side: "left", brand: 7 },
    { from: 2930, to: 3080, side: "left", brand: 1 },
    { from: 3495, to: 3580, side: "right", brand: 0 },
    { from: 3740, to: 3830, side: "left", brand: 2 },
    { from: 3980, to: 4070, side: "right", brand: 3 },
    { from: 4420, to: 4560, side: "left", brand: 5 },
    { from: 4750, to: 4840, side: "right", brand: 6 },
    { from: 5020, to: 5110, side: "right", brand: 4 },
  ],
  posts: [
    [60, "right"],
    [342, "right"],
    [574, "left"],
    [872, "right"],
    [1062, "left"],
    [1372, "right"],
    [1694, "left"],
    [1886, "right"],
    [2264, "right"],
    [3454, "left"],
    [3700, "left"],
    [3842, "left"],
    [4090, "left"],
    [4340, "left"],
    [4722, "left"],
    [5000, "right"],
  ],
  fields: [
    // On the grass beyond the long straight, by the gates in the south, and tents on the meadow behind the hill.
    { kind: "parking", at: [60, -640], size: [270, 150], yaw: 0.72 },
    { kind: "parking", at: [262, 292], size: [230, 170], yaw: -0.47 },
    { kind: "parking", at: [-800, 440], size: [170, 90], yaw: -0.64 },
    { kind: "camping", at: [140, 640], size: [240, 130], yaw: -0.47 },
  ],
  helipad: { s: -205, side: "left", behind: 95 },
};

export const AUSTIN: Circuit = {
  folder: "austin",
  name: "Hill Country",
  laps: 5,
  medals: { gold: 97.5, silver: 102.5, bronze: 110 },
  venue,
  barriers: {
    left: {
      base: [
        { from: 5214, to: 5310, kind: "concrete" },
        { from: 5310, to: 88, kind: "none" },
        { from: 88, to: 310, kind: "concrete" },
        { from: 310, to: 5214, kind: "rail" },
      ],
      tyres: [
        { from: 670, to: 790, rows: 3 },
        { from: 1030, to: 1100, rows: 2 },
        { from: 1290, to: 1420, rows: 3 },
        { from: 1660, to: 1750, rows: 3 },
        { from: 3745, to: 3835, rows: 3 },
        { from: 4260, to: 4560, rows: 2 },
      ],
      openings: [600, 850, 1200, 1560, 1960, 2110, 2540, 2900, 3270, 3600, 4110, 4880],
    },
    right: {
      base: [
        { from: 5214, to: 310, kind: "concrete" },
        { from: 310, to: 5214, kind: "rail" },
      ],
      tyres: [
        { from: 420, to: 520, rows: 4 },
        { from: 940, to: 1005, rows: 2 },
        { from: 1130, to: 1205, rows: 2 },
        { from: 1515, to: 1620, rows: 3 },
        { from: 1755, to: 1825, rows: 3 },
        { from: 1945, to: 2010, rows: 2 },
        { from: 2325, to: 2410, rows: 4 },
        { from: 3510, to: 3590, rows: 4 },
        { from: 3990, to: 4080, rows: 3 },
        { from: 4760, to: 4840, rows: 3 },
        { from: 5045, to: 5120, rows: 3 },
      ],
      openings: [570, 855, 1260, 1700, 2090, 2560, 2950, 3200, 3680, 4320, 4600, 4890],
    },
    braking: [
      { s: 367, side: "right" },
      { s: 2279, side: "right" },
      { s: 3479, side: "right" },
      { s: 4720, side: "right" },
      { s: 5011, side: "right" },
    ],
    boards: [150, 100, 50],
  },
  // A narrow band of bars beside the kerb, and large arrows beyond it.
  painted: WIDE.map(([from, to, side]) => ({ from, to, side, out: [2.3, 4.6] as const })),
  marks: WIDE.map(([from, to, side]) => ({
    from: from + 10,
    to: to - 6,
    side,
    out: [6.2, 14.6] as const,
  })),
  humps: [
    { from: 424, to: 456, side: "left" },
    { from: 2326, to: 2358, side: "left" },
    { from: 3506, to: 3540, side: "left" },
    { from: 3984, to: 4014, side: "left" },
    { from: 5040, to: 5066, side: "left" },
  ],
  colours: {
    // The end of a dry summer: straw with a little green, pale broken limestone.
    grass: [0.168, 0.158, 0.07],
    gravel: [0.52, 0.46, 0.36],
    kerbs: [
      [0.46, 0.02, 0.022],
      [0.68, 0.68, 0.65],
    ],
    paint: [
      [0.012, 0.04, 0.2],
      [0.56, 0.56, 0.54],
    ],
  },
  look: {
    hours: {
      // The sun low behind the grid, past the end of the stand's roof, on the face of the hill; white clouds, dry air.
      evening: {
        up: 22,
        from: 297,
        sun: [4.7, 3.7, 2.55],
        sky: 3.8,
        clouds: 0.3,
        haze: 0.00005,
        mist: { density: 0.0001, height: -10, depth: 50 },
        exposure: 1.12,
      },
      noon: { up: 60, sun: [3.9, 3.7, 3.3], clouds: 0.4, haze: 0.00004, exposure: 0.95 },
      mist: { from: 96, mist: { density: 0.0028, height: 0, depth: 14 } },
      dusk: { haze: 0.00007 },
    },
    ground: {
      turf: {
        color: [2.5, 1.37, 2.9],
        grass: { height: 0.07, color: [0.235, 0.215, 0.085], dry: 0.6 },
      },
      mown: {
        color: [2.4, 1.4, 2.8],
        grass: { height: 0.09, color: [0.25, 0.235, 0.09], dry: 0.6 },
      },
      meadow: {
        color: [2.1, 1.12, 2.5],
        grass: { height: 0.4, color: [0.26, 0.225, 0.09], dry: 0.75 },
      },
      grass: {
        color: [2.32, 1.22, 2.7],
        grass: { height: 0.46, color: [0.29, 0.245, 0.1], dry: 0.8 },
      },
      hay: { color: [2.8, 1.75, 3.3] },
      wood: {
        color: [1.35, 1.12, 0.86],
        grass: { height: 0.26, color: [0.16, 0.145, 0.055], dry: 0.6 },
      },
      gravel: { color: [0.86, 0.77, 0.62] },
      stones: { color: [0.95, 0.88, 0.74] },
      soil: { color: [1.25, 1.02, 0.8] },
      crowns: { color: [0.04, 0.048, 0.022] },
      asphalt: { color: [1.9, 1.8, 1.62] },
    },
    // Live oaks, dark and dull; every second one a juniper, greyer.
    leaves: [
      [0.52, 0.55, 0.4],
      [0.42, 0.52, 0.46],
    ],
    trees: { leaves: [0.78, 0.74, 0.55], bush: [0.62, 0.6, 0.5] },
    roofs: 24,
    // Limestone, boards painted white, tan brick, under shingles and sheet metal.
    houses: {
      wall0: [0.6, 0.53, 0.4],
      wall1: [0.7, 0.68, 0.62],
      wall2: [0.46, 0.33, 0.22],
      wall3: [0.38, 0.2, 0.13],
      wall4: [0.55, 0.5, 0.42],
      roofRed: [0.2, 0.16, 0.13],
      roofGrey: [0.34, 0.35, 0.35],
    },
    venue: [
      [TIMBER, [0.5, 0.43, 0.32]],
      [CAST, [0.52, 0.485, 0.42]],
      [seats([0.24, 0.012, 0.016]), NAVY],
      [paint([0.24, 0.012, 0.016], 0.7), NAVY],
      [paint([0.24, 0.06, 0.06], 0.6), [0.07, 0.085, 0.14]],
      [seats([0.012, 0.035, 0.16]), BRICK],
      [paint([0.012, 0.035, 0.16], 0.7), BRICK],
      [paint([0.025, 0.065, 0.2], 0.6), [0.19, 0.05, 0.04]],
      [seats([0.8, 0.2, 0.015]), STONE],
      [paint([0.8, 0.2, 0.015], 0.7), STONE],
      [paint([0.38, 0.22, 0.15], 0.6), [0.27, 0.25, 0.21]],
    ],
    crowd: [0.93, 0.92, 0.88, 0.75, 0.36, 0.12, 0.13, 0.27, 0.58, 0.8, 0.11, 0.13],
  },
};
