/**
 * Mojave (Las Vegas): a race at night through a town of hotels. Two kilometres of boulevard between towers of our own, an arch of light over it, a
 * lake with fountains, a wheel; desert and brown hills around. Nothing here is a real house or its sign.
 */
import type { BarrierSide } from "../road/barriers";
import type { Dress } from "../land/ground";
import type { Hours } from "../sky";
import type { Side, Thing } from "../venue/plan";
import type { Circuit } from "./circuit";
import { cast, paint, seats, sheet } from "../venue/kit";

/** Hotels along the boulevard: their middle, side, metres from the wall to the canopy. Their places are `bare` in the json. */
const HOTELS: readonly (readonly [string, number, Side, number])[] = [
  ["orbita", 3150, "right", 44],
  ["tambour", 3335, "left", 26],
  ["agave", 3345, "right", 26],
  ["corallo", 3485, "left", 26],
  ["duett", 3510, "right", 26],
  ["swell", 3670, "left", 26],
  ["lanterne", 3680, "right", 26],
  ["rift", 3850, "right", 26],
  ["lunette", 4170, "right", 60],
  ["velour", 4330, "left", 26],
  ["tambour", 4420, "right", 30],
  ["agave", 4560, "left", 30],
  ["swell", 4610, "right", 26],
  ["lanterne", 4765, "left", 26],
  ["corallo", 4800, "right", 26],
  ["velour", 4975, "right", 26],
  ["rift", 4940, "left", 26],
];
/** The skyline that the grid looks at. */
const AHEAD: readonly (readonly [string, number, Side, number])[] = [
  ["velour", 226, "right", 150],
  ["swell", 262, "right", 190],
  ["duett", 196, "right", 215],
];
const hotels: Thing[] = [...HOTELS, ...AHEAD].flatMap(([name, s, side, behind]): Thing[] => [
  { model: `hotel-${name}`, s, side, behind, pad: name === "lunette" ? undefined : [90, 60] },
  ...(name === "orbita" ? [{ model: "orbita-ring", s, side, behind: behind + 34 }] : []),
]);
const SIGNS: readonly (readonly [string, number, Side])[] = [
  ["tambour", 3270, "left"],
  ["agave", 3262, "right"],
  ["duett", 3432, "right"],
  ["swell", 3590, "left"],
  ["rift", 3780, "right"],
  ["velour", 4270, "left"],
  ["tambour", 4360, "right"],
  ["agave", 4478, "left"],
  ["swell", 4530, "right"],
  ["rift", 4860, "left"],
  ["velour", 4900, "right"],
];
/** Between road and hotels: palms, not quite in line. */
const row = (from: number, to: number, side: Side, behind: number, every = 15): Thing[] =>
  Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i): Thing => ({
    model: "palm",
    s: from + i * every,
    side,
    behind: behind + ((i * 7) % 3) * 0.6,
    turn: i * 2.1,
  })).filter(({ s }) => SIGNS.every(([, at, beside]) => beside !== side || Math.abs(at - s) > 5));
const JETS: Thing[] = Array.from({ length: 33 }, (_, i): Thing => {
  const x = (i / 32) * 2 - 1;
  return { model: "fountain-jet", s: 4170 + x * 48, side: "right", behind: 27 - 9 * x * x };
});

const HOURS: Hours = {
  // Three quarters of an hour after sunset: violet over the last band of light behind the mountains.
  dusk: {
    up: 4,
    from: 272,
    sun: [0, 0, 0],
    sky: 1.05,
    clouds: 0,
    haze: 0.00003,
    mist: { density: 0.0001, height: 60, depth: 120 },
    exposure: 1.85,
    lamps: 1,
    night: 0.12,
  },
  evening: { up: 9, from: 262, sun: [4.6, 2.7, 1.35], clouds: 0.12, haze: 0.00005, lamps: 0.15 },
  noon: { up: 58, from: 190, sun: [4, 3.8, 3.4], clouds: 0.04, haze: 0.00005 },
  mist: { from: 100, mist: { density: 0.0016, height: 6, depth: 40 } },
  overcast: { sun: [1, 0.94, 0.84], clouds: 0.85, haze: 0.0001 },
};

const bare = { grass: undefined, dense: 0 };
/** Gravel gardens, dust and car parks; no lawn. */
const DESERT: Dress = {
  turf: { layer: "crop", color: [0.62, 0.5, 0.37], ...bare },
  meadow: { layer: "gravel", color: [0.86, 0.69, 0.52], size: 2.2, ...bare },
  grass: { layer: "gravel", color: [0.8, 0.65, 0.5], size: 2.2, ...bare },
  wood: { layer: "soil", color: [2, 2.1, 2.1], ...bare },
  mown: { layer: "asphalt", color: [1.7, 1.62, 1.5], size: 1, ...bare },
  hay: { layer: "crop", color: [0.7, 0.55, 0.4], size: 1.4, ...bare },
  gravel: { color: [0.9, 0.76, 0.6] },
  asphalt: { color: [1.5, 1.45, 1.38] },
  soil: { color: [2, 2, 2] },
  crowns: { color: [0.05, 0.052, 0.03] },
  rock: { color: [0.36, 0.24, 0.16] },
};

const walls: BarrierSide["base"] = [{ from: 160, to: 6018, kind: "concrete" }];

export const LASVEGAS: Circuit = {
  folder: "lasvegas",
  name: "Mojave",
  laps: 5,
  medals: { gold: 93, silver: 98, bronze: 105 },
  venue: {
    pits: {
      side: "right",
      from: -54,
      to: 110,
      lane: 17,
      doors: 27,
      back: 118,
      first: -45,
      bay: 15,
      roof: "club",
    },
    tribunes: [
      { kind: "main", s: -30, side: "left", behind: 5, bays: 12 },
      { kind: "roofed", s: 132, side: "right", behind: 6, bays: 6 },
      { kind: "roofed", s: 372, side: "left", behind: 6, bays: 6 },
      { kind: "roofed", s: 1432, side: "left", behind: 6, bays: 6 },
      { kind: "roofed", s: 1688, side: "right", behind: 6, bays: 6 },
      { kind: "roofed", s: 1936, side: "right", behind: 6, bays: 6 },
      { kind: "roofed", s: 2172, side: "right", behind: 6, bays: 6 },
      { kind: "open", s: 2690, side: "left", behind: 6, bays: 6 },
      { kind: "roofed", s: 5110, side: "right", behind: 6, bays: 5 },
      { kind: "open", s: 5990, side: "right", behind: 6, bays: 6 },
    ],
    banks: [],
    things: [
      ...hotels,
      ...SIGNS.map(([name, s, side]): Thing => ({ model: `marquee-${name}`, s, side, behind: 3 })),
      { model: "great-wheel", s: 3850, side: "left", behind: 52, pad: [60, 34] },
      { model: "great-wheel-rim", s: 3850, side: "left", behind: 52 },
      { model: "fountain-lake", s: 4170, side: "right", behind: 9, pad: [128, 50] },
      ...JETS,
      ...row(3200, 4000, "left", 8),
      ...row(4030, 5050, "left", 8),
      ...row(3240, 4070, "right", 8),
      ...row(4270, 5050, "right", 8),
      ...row(700, 1380, "left", 7, 24),
      ...row(740, 1400, "right", 7, 24),
      ...row(2230, 2540, "left", 7, 20),
      ...row(5300, 5900, "left", 7, 20),
      ...row(5330, 5900, "right", 7, 20),
      // Down to the runway in the south, across the end of the boulevard.
      { model: "airliner", s: 5160, side: "right", behind: 1500, turn: 1.45 },
      // After the flag, over the pits and the first bend.
      { model: "firework-gold", s: 40, side: "right", behind: 190 },
      { model: "firework-rose", s: 150, side: "left", behind: 170 },
      { model: "firework-blue", s: 260, side: "right", behind: 210 },
      { model: "firework-gold", s: 330, side: "left", behind: 190 },
      { model: "screen", s: 128, side: "left", behind: 10, pad: [14, 6] },
      { model: "screen", s: 400, side: "right", behind: 10, pad: [14, 6] },
      { model: "screen", s: 1450, side: "right", behind: 10, pad: [14, 6] },
      { model: "screen", s: 1950, side: "left", behind: 10, pad: [14, 6] },
      { model: "screen", s: 2650, side: "right", behind: 10, pad: [14, 6] },
      { model: "screen", s: 6030, side: "left", behind: 10, pad: [14, 6] },
      { model: "camera-tower", s: 455, side: "left", behind: 5 },
      { model: "camera-tower", s: 1100, side: "right", behind: 5 },
      { model: "camera-tower", s: 1590, side: "right", behind: 5 },
      { model: "camera-tower", s: 2300, side: "left", behind: 5 },
      { model: "camera-tower", s: 2900, side: "left", behind: 5 },
      { model: "camera-tower", s: 5270, side: "left", behind: 5 },
      { model: "recovery", s: 960, side: "left", behind: 9, pad: [12, 8] },
      { model: "recovery", s: 2420, side: "right", behind: 9, pad: [12, 8] },
      { model: "recovery", s: 5400, side: "left", behind: 9, pad: [12, 8] },
      { model: "ambulance", s: 1380, side: "right", behind: 9, pad: [10, 8] },
      { model: "ambulance", s: 5650, side: "right", behind: 9, pad: [10, 8] },
    ],
    bridges: [
      { s: 1000, model: "bridge" },
      { s: 3575, model: "light-arch" },
      { s: 4700, model: "light-arch" },
      { s: 5600, model: "bridge" },
    ],
    boards: [
      { from: 470, to: 560, side: "left", brand: 4 },
      { from: 800, to: 890, side: "right", brand: 0 },
      { from: 1180, to: 1270, side: "left", brand: 6 },
      { from: 1560, to: 1650, side: "right", brand: 1 },
      { from: 2100, to: 2160, side: "right", brand: 7 },
      { from: 2330, to: 2400, side: "left", brand: 3 },
      { from: 2800, to: 2880, side: "right", brand: 5 },
      { from: 5200, to: 5250, side: "right", brand: 2 },
      { from: 5450, to: 5540, side: "left", brand: 0 },
      { from: 5800, to: 5890, side: "right", brand: 4 },
    ],
    posts: [
      [60, "right"],
      [382, "right"],
      [910, "left"],
      [1442, "left"],
      [1698, "right"],
      [1906, "right"],
      [2102, "right"],
      [2562, "left"],
      [2854, "right"],
      [3090, "right"],
      [3580, "right"],
      [4070, "right"],
      [4560, "right"],
      [5046, "right"],
      [5510, "right"],
      [5966, "right"],
    ],
    masts: { every: 44, behind: 2.5, roofs: 5 },
    fields: [],
    helipad: { s: -205, side: "right", behind: 95 },
  },
  barriers: {
    left: {
      base: [{ from: 6018, to: 160, kind: "concrete" }, ...walls],
      tyres: [
        { from: 500, to: 600, rows: 3 },
        { from: 1490, to: 1570, rows: 3 },
        { from: 2010, to: 2080, rows: 2 },
        { from: 2650, to: 2740, rows: 2 },
        { from: 5140, to: 5190, rows: 2 },
      ],
      openings: [
        700, 1050, 1420, 1880, 2300, 2560, 2950, 3240, 3560, 3930, 4240, 4640, 5020, 5400, 5700,
      ],
    },
    right: {
      base: [
        { from: 6018, to: 6162, kind: "concrete" },
        { from: 6162, to: 125, kind: "none" },
        { from: 125, to: 160, kind: "concrete" },
        ...walls,
      ],
      tyres: [
        { from: 250, to: 370, rows: 3 },
        { from: 1740, to: 1800, rows: 3 },
        { from: 1945, to: 2000, rows: 2 },
        { from: 2145, to: 2220, rows: 3 },
        { from: 3130, to: 3200, rows: 3 },
        { from: 5080, to: 5140, rows: 3 },
      ],
      openings: [
        660, 1000, 1400, 1680, 2060, 2500, 2950, 3230, 3580, 3930, 4300, 4660, 5030, 5380, 5760,
      ],
    },
    braking: [
      { s: 1467, side: "left" },
      { s: 5071, side: "right" },
    ],
    boards: [150, 100, 50],
  },
  painted: [
    { from: 236, to: 440, side: "right", out: [2.2, 8] },
    { from: 480, to: 690, side: "left", out: [2.2, 8] },
    { from: 1484, to: 1596, side: "left", out: [2.2, 8] },
    { from: 1736, to: 1836, side: "right", out: [2.2, 8] },
    { from: 2144, to: 2260, side: "right", out: [2.2, 8] },
    { from: 2628, to: 2788, side: "left", out: [2.2, 8] },
    { from: 3128, to: 3228, side: "right", out: [2.2, 8] },
    { from: 5080, to: 5180, side: "right", out: [2.2, 8] },
    { from: 6008, to: 6116, side: "right", out: [2.2, 8] },
  ],
  humps: [],
  colours: {
    gravel: [0.42, 0.34, 0.25],
    grass: [0.42, 0.34, 0.25],
    kerbs: [
      [0.3, 0.02, 0.26],
      [0.68, 0.68, 0.65],
    ],
    paint: [
      [0.09, 0.03, 0.26],
      [0.5, 0.36, 0.06],
    ],
  },
  look: {
    verge: "gravel",
    ground: DESERT,
    sand: true,
    trees: { leaves: [0.8, 0.8, 0.7], bush: [0.9, 0.85, 0.75] },
    // Dressed for the evening, with little lights.
    crowd: [0.1, 0.09, 0.13, 0.75, 0.6, 0.35, 0.14, 0.12, 0.16, 0.5, 0.3, 0.7],
    venue: [
      [paint([0.23, 0.11, 0.045], 0.7), [0.2, 0.2, 0.22]],
      [paint([0.38, 0.22, 0.15], 0.6), [0.2, 0.2, 0.22]],
      [sheet([0.62, 0.64, 0.66]), [0.4, 0.4, 0.44]],
      [seats([0.8, 0.2, 0.015]), [0.2, 0.06, 0.32]],
      [seats([0.24, 0.245, 0.26]), [0.07, 0.07, 0.1]],
      [paint([0.8, 0.2, 0.015], 0.7), [0.2, 0.06, 0.32]],
      [cast([0.45, 0.44, 0.42]), [0.45, 0.42, 0.38]],
    ],
    first: "dusk",
    hours: HOURS,
    city: true,
    towers: {
      streets: [10, 6.4, 3],
      windows: [2.6, 1.9, 1.1],
      glass: [
        [0.75, 0.9, 1.05],
        [1.3, 0.85, 0.42],
        [0.6, 0.62, 0.68],
      ],
      edges: [
        [7, 1, 5],
        [1.2, 3.4, 8],
        [8, 4.6, 1.4],
        [1.2, 6.5, 3.4],
      ],
    },
    far: "hay",
  },
};
