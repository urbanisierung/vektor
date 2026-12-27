/**
 * Riviera (Monaco): narrow streets between steel rails, up to a square with a palace and gardens, down through hairpins to the sea, through a gallery
 * under a terrace and along the harbour full of yachts. Our own arrangement: no name, no building of the real town.
 */
import type { BarrierSide } from "../road/barriers";
import type { Side, Thing, Venue } from "../venue/plan";
import { cast, sheet } from "../venue/kit";
import type { Circuit } from "./circuit";

const POSTS: readonly (readonly [number, Side])[] = [
  [60, "left"],
  [340, "right"],
  [480, "right"],
  [622, "right"],
  [806, "right"],
  [1054, "left"],
  [1189, "right"],
  [1357, "right"],
  [1452, "right"],
  [1976, "right"],
  [2098, "right"],
  [2296, "right"],
  [2448, "right"],
  [2612, "right"],
  [2816, "right"],
  [3020, "left"],
];

const row = (model: string, side: Side, behind: number, places: readonly number[]): Thing[] =>
  places.map((s) => ({ model, s, side, behind }));
const every = (from: number, to: number, step: number): number[] =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

const venue: Venue = {
  pits: { side: "right", from: -151, to: 4, lane: 17, doors: 27, back: 44, first: -140, bay: 15 },
  tribunes: [
    { kind: "main", s: -70, side: "left", behind: 5, bays: 9 },
    { kind: "roofed", s: 146, side: "left", behind: 4.5, bays: 6 },
    // Before the gardens.
    { kind: "open", s: 892, side: "left", behind: 5, bays: 5, level: 1 },
    // Scaffolds around the basin.
    { kind: "open", s: 2563, side: "right", behind: 5, bays: 4 },
    { kind: "roofed", s: 2618, side: "right", behind: 3.4, bays: 5 },
    { kind: "roofed", s: 2764, side: "right", behind: 4, bays: 4 },
    { kind: "roofed", s: 2770, side: "left", behind: 3.6, bays: 6 },
    { kind: "open", s: 2944, side: "left", behind: 4, bays: 5, level: 1 },
  ],
  banks: [],
  things: [
    { model: "riviera-palace", s: 930, side: "right", behind: 15, pad: [66, 16] },
    { model: "riviera-fountain", s: 958, side: "left", behind: 16, pad: [16, 16] },
    ...row("riviera-lamp", "left", 2.4, [...every(20, 180, 32), ...every(832, 1040, 26)]),
    ...row("riviera-lamp", "right", 2.4, [...every(850, 1030, 26), ...every(1972, 2420, 32)]),
    // The promenade over the harbour.
    ...row("palm", "right", 5.5, every(326, 566, 16)),
    ...row("riviera-lamp", "right", 2.4, every(334, 574, 32)),
    ...row("riviera-kiosk", "right", 6, [446]),
    ...row("riviera-kiosk", "left", 3, [1012, 236]),
    ...row("riviera-scooters", "left", 2.6, [262, 1030]),
    ...row("riviera-scooters", "right", 2.6, [1118]),
    { model: "screen", s: 214, side: "left", behind: 12, pad: [14, 6] },
    { model: "screen", s: 2690, side: "right", behind: 8, pad: [14, 6] },
    { model: "screen", s: 2860, side: "right", behind: 8, pad: [14, 6] },
    { model: "camera-tower", s: 200, side: "left", behind: 4 },
    { model: "camera-tower", s: 1010, side: "right", behind: 4 },
    { model: "camera-tower", s: 1240, side: "right", behind: 3 },
    { model: "camera-tower", s: 2526, side: "left", behind: 3 },
    { model: "camera-tower", s: 2690, side: "left", behind: 3 },
    { model: "camera-tower", s: 2890, side: "right", behind: 4 },
    { model: "recovery", s: 2524, side: "right", behind: 4, pad: [12, 8] },
    { model: "ambulance", s: 2840, side: "right", behind: 4, pad: [10, 8] },
  ],
  bridges: [],
  boards: [
    { from: 36, to: 84, side: "left", brand: 2 },
    { from: 2090, to: 2140, side: "left", brand: 5 },
    { from: 2596, to: 2640, side: "left", brand: 1 },
  ],
  posts: POSTS,
  fields: [],
  helipad: { s: 60, side: "left", behind: 95 },
};

const span = (kind: "fenced" | "rail" | "concrete" | "none", from: number, to: number) =>
  ({ from, to, kind }) as const;
const left: BarrierSide = {
  base: [
    span("concrete", 3057, 110),
    span("fenced", 110, 1282),
    // Back to back with the road above: one fence is enough.
    span("rail", 1282, 1316),
    span("fenced", 1316, 1470),
    // In the gallery nothing can fly over it.
    span("rail", 1470, 1786),
    span("rail", 1786, 1970),
    span("fenced", 1970, 3057),
  ],
  tyres: [
    { from: 186, to: 238, rows: 2 },
    { from: 828, to: 872, rows: 2 },
    { from: 1096, to: 1140, rows: 1 },
    { from: 1222, to: 1290, rows: 1 },
    { from: 2050, to: 2078, rows: 2 },
    { from: 2484, to: 2514, rows: 1 },
    { from: 2652, to: 2676, rows: 1 },
  ],
  openings: [],
};
const right: BarrierSide = {
  base: [
    span("concrete", 3057, 3153),
    span("none", 3153, 45),
    span("concrete", 45, 110),
    span("fenced", 110, 1470),
    span("rail", 1470, 1970),
    span("fenced", 1970, 3057),
  ],
  tyres: [
    { from: 716, to: 760, rows: 1 },
    { from: 2090, to: 2112, rows: 1 },
    { from: 2530, to: 2560, rows: 1 },
    { from: 2690, to: 2722, rows: 1 },
  ],
  openings: [],
};

export const MONACO: Circuit = {
  folder: "monaco",
  name: "Riviera",
  laps: 7,
  medals: { gold: 70.5, silver: 74, bronze: 79.5 },
  venue,
  barriers: { left, right, braking: [], boards: [150, 100, 50] },
  painted: [
    { from: 188, to: 236, side: "left", out: [1.2, 2.8] },
    { from: 2060, to: 2090, side: "left", out: [1.2, 3] },
  ],
  humps: [
    { from: 2052, to: 2076, side: "left" },
    { from: 2092, to: 2112, side: "right" },
    { from: 2490, to: 2512, side: "left" },
    { from: 2536, to: 2556, side: "right" },
  ],
  tunnel: { from: 1478, to: 1962, open: 1790, sea: "left" },
  terraces: [
    { from: 1966, to: 2424, side: "right", behind: 4, shops: true },
    { from: 2436, to: 2506, side: "right", behind: 5, shops: true },
  ],
  colours: {
    grass: [0.3, 0.27, 0.22],
    kerbs: [
      [0.5, 0.028, 0.02],
      [0.66, 0.65, 0.62],
    ],
    paint: [
      [0.02, 0.09, 0.26],
      [0.62, 0.61, 0.58],
    ],
  },
  look: {
    hours: {
      // Half past six in May: the sun over the rock, gold on the fronts across the harbour.
      evening: {
        up: 17,
        from: 262,
        sun: [5.6, 3.7, 2.1],
        sky: 3.8,
        clouds: 0.22,
        haze: 0.00004,
        mist: { density: 0.0002, height: 0, depth: 60 },
      },
      noon: { up: 58, from: 200, clouds: 0.12, haze: 0.000022 },
      mist: { mist: { density: 0.0022, height: 20, depth: 40 } },
      overcast: { haze: 0.00007 },
      dusk: { up: 2, from: 292, sun: [2.9, 1.05, 0.5], clouds: 0.3, haze: 0.00005 },
    },
    ground: {
      turf: { layer: "concrete", color: [0.44, 0.4, 0.35], size: 1, grass: undefined, dense: 0 },
      // Garrigue: dry grass, thyme and stones.
      meadow: {
        color: [1.35, 1.12, 0.85],
        grass: { height: 0.3, color: [0.17, 0.17, 0.075], flowers: [0.5, 0.42, 0.62], dry: 0.65 },
        dense: 120,
      },
      wood: {
        color: [1.2, 1.05, 0.85],
        grass: { height: 0.2, color: [0.11, 0.12, 0.04], dry: 0.6 },
      },
      // Paving between the houses, lawns in the gardens, the narrow beach.
      mown: { layer: "concrete", color: [0.44, 0.4, 0.35], size: 1, grass: undefined, dense: 0 },
      hay: {
        layer: "turf",
        color: [1.05, 1.05, 0.8],
        grass: { height: 0.09, color: [0.1, 0.155, 0.035], dry: 0.2 },
        dense: 150,
      },
      wheat: { layer: "gravel", color: [0.8, 0.72, 0.58], size: 1, grass: undefined, dense: 0 },
      soil: { color: [1.5, 1.2, 0.9] },
      // Limestone that breaks out of the slopes.
      stones: { layer: "concrete", color: [0.95, 0.86, 0.73], size: 2.4 },
      crowns: { color: [0.05, 0.062, 0.03] },
      rock: { color: [0.44, 0.41, 0.36] },
    },
    trees: { leaves: [0.86, 0.9, 0.72], needles: [0.9, 1, 0.8], bush: [0.95, 0.95, 0.8] },
    // White with red, white with blue.
    crowd: [0.93, 0.92, 0.88, 0.8, 0.1, 0.1, 0.9, 0.9, 0.86, 0.12, 0.3, 0.62],
    crowns: 1.25,
    city: "riviera",
    far: "meadow",
    water: true,
    boats: [[40, 240, 760, 0.86]],
    venue: [
      [sheet([0.09, 0.095, 0.105]), [0.72, 0.69, 0.62]],
      [cast([0.45, 0.44, 0.42]), [0.62, 0.57, 0.49]],
    ],
  },
};
