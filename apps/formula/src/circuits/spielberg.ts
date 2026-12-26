/**
 * Spielberg: pits and paddock on the flat ground inside the start straight, the main stand across from them, stands on the outside of
 * the bends, and hills full of people wherever the land rises behind the wall. Our own arrangement.
 */
import type { BarrierSide } from "../road/barriers";
import type { Side, Venue } from "../venue/plan";
import type { Circuit } from "./circuit";

/** As many as the sim has bits for: `Word.flags` by post. */
const POSTS: readonly (readonly [number, Side])[] = [
  [40, "left"],
  [330, "left"],
  [520, "right"],
  [800, "right"],
  [1090, "left"],
  [1330, "right"],
  [1520, "right"],
  [1830, "right"],
  [2140, "right"],
  [2330, "right"],
  [2620, "left"],
  [2850, "left"],
  [3110, "left"],
  [3420, "right"],
  [3790, "right"],
  [4040, "right"],
];

/** The start straight is walled, the rest has guard rails. */
const base: BarrierSide["base"] = [
  { from: 4060, to: 330, kind: "concrete" },
  { from: 330, to: 4060, kind: "rail" },
];

/** The pit building's doors are the wall, right of the start straight. */
const pits: BarrierSide["base"] = [
  { from: 4060, to: 4156, kind: "concrete" },
  { from: 4156, to: 40, kind: "none" },
  { from: 40, to: 330, kind: "concrete" },
  { from: 330, to: 4060, kind: "rail" },
];

const venue: Venue = {
  pits: {
    side: "right",
    from: -235,
    to: 175,
    lane: 17,
    doors: 27,
    back: 118,
    first: -153,
    bay: 18,
  },
  tribunes: [
    { kind: "main", s: -40, side: "left", behind: 5, bays: 22 },
    { kind: "roofed", s: 215, side: "left", behind: 5, bays: 8 },
    { kind: "roofed", s: 452, side: "left", behind: 6, bays: 6 },
    { kind: "open", s: 585, side: "left", behind: 7, bays: 6, level: 3 },
    { kind: "open", s: 1300, side: "right", behind: 5, bays: 6, level: 2 },
    { kind: "roofed", s: 1395, side: "left", behind: 6, bays: 7 },
    { kind: "open", s: 1520, side: "left", behind: 6, bays: 6, level: 3 },
    { kind: "open", s: 2080, side: "left", behind: 6, bays: 6, level: 2 },
    { kind: "roofed", s: 2215, side: "left", behind: 5, bays: 6 },
    { kind: "open", s: 2700, side: "right", behind: 5, bays: 6 },
    { kind: "open", s: 3180, side: "left", behind: 5, bays: 6, level: 3 },
    { kind: "roofed", s: 3825, side: "left", behind: 6, bays: 6 },
    { kind: "roofed", s: 4030, side: "left", behind: 6, bays: 7 },
  ],
  banks: [
    { from: 640, to: 1010, side: "left", near: 5, deep: 48, crowd: 0.3 },
    { from: 1200, to: 1262, side: "right", near: 5, deep: 45, crowd: 0.3 },
    { from: 1590, to: 1780, side: "left", near: 6, deep: 45, crowd: 0.28 },
    { from: 1860, to: 2035, side: "left", near: 5, deep: 48, crowd: 0.32 },
    { from: 2420, to: 2630, side: "right", near: 5, deep: 45, crowd: 0.28 },
    { from: 2960, to: 3135, side: "left", near: 6, deep: 40, crowd: 0.26 },
    { from: 3225, to: 3290, side: "left", near: 5, deep: 45, crowd: 0.26 },
    { from: 3480, to: 3740, side: "left", near: 5, deep: 50, crowd: 0.34 },
    { from: 3870, to: 3985, side: "left", near: 6, deep: 36, crowd: 0.26 },
  ],
  things: [
    { model: "screen", s: 95, side: "right", behind: 40, turn: 0.35 },
    { model: "screen", s: 700, side: "right", behind: 14 },
    { model: "screen", s: 1430, side: "right", behind: 16, pad: [14, 6] },
    { model: "screen", s: 1960, side: "right", behind: 14, pad: [14, 6] },
    { model: "screen", s: 2560, side: "left", behind: 14 },
    { model: "screen", s: 3560, side: "right", behind: 14 },
    { model: "screen", s: 3920, side: "right", behind: 14 },
    { model: "camera-tower", s: 385, side: "left", behind: 7 },
    { model: "camera-tower", s: 1165, side: "left", behind: 6 },
    { model: "camera-tower", s: 1475, side: "right", behind: 6 },
    { model: "camera-tower", s: 2280, side: "left", behind: 6 },
    { model: "camera-tower", s: 2790, side: "right", behind: 6 },
    { model: "camera-tower", s: 3330, side: "right", behind: 6 },
    { model: "camera-tower", s: 3770, side: "left", behind: 7 },
    { model: "camera-tower", s: 4090, side: "left", behind: 7 },
    { model: "recovery", s: 560, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 1490, side: "right", behind: 30, pad: [12, 8] },
    { model: "recovery", s: 2350, side: "right", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3060, side: "left", behind: 9, pad: [12, 8] },
    { model: "recovery", s: 3850, side: "right", behind: 9, pad: [12, 8] },
    { model: "ambulance", s: 1060, side: "right", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 2130, side: "right", behind: 9, pad: [10, 8] },
    { model: "ambulance", s: 3400, side: "right", behind: 9, pad: [10, 8] },
  ],
  bridges: [
    { s: 640, model: "bridge" },
    { s: 1850, model: "bridge" },
    { s: 3350, model: "bridge" },
  ],
  boards: [
    { from: 420, to: 560, side: "left", brand: 0 },
    { from: 1060, to: 1190, side: "right", brand: 1 },
    { from: 1370, to: 1480, side: "left", brand: 2 },
    { from: 1700, to: 1840, side: "right", brand: 3 },
    { from: 2180, to: 2330, side: "left", brand: 4 },
    { from: 2640, to: 2830, side: "right", brand: 5 },
    { from: 2990, to: 3170, side: "right", brand: 6 },
    { from: 3380, to: 3480, side: "right", brand: 7 },
    { from: 3760, to: 3880, side: "left", brand: 1 },
    { from: 3990, to: 4110, side: "left", brand: 0 },
  ],
  posts: POSTS,
  fields: [
    { kind: "camping", at: [60, 780], size: [230, 110], yaw: 0.26 },
    { kind: "camping", at: [-560, 60], size: [120, 150], yaw: 0.6 },
    { kind: "parking", at: [330, 700], size: [200, 110], yaw: 0.26 },
  ],
  helipad: { s: -260, side: "right", behind: 95 },
};

export const SPIELBERG: Circuit = {
  folder: "spielberg",
  name: "Styria",
  laps: 5,
  medals: { gold: 68, silver: 72, bronze: 78 },
  venue,
  barriers: {
    left: {
      base,
      tyres: [
        { from: 440, to: 600, rows: 3 },
        { from: 1360, to: 1520, rows: 3 },
        { from: 2190, to: 2330, rows: 3 },
        { from: 3790, to: 3920, rows: 2 },
        { from: 4000, to: 4080, rows: 2 },
      ],
      openings: [760, 1060, 1760, 2050, 2500, 2850, 3150, 3450, 3700],
    },
    right: {
      base: pits,
      tyres: [
        { from: 2680, to: 2900, rows: 3 },
        { from: 2980, to: 3200, rows: 3 },
      ],
      openings: [610, 910, 1210, 1590, 1890, 2150, 2430, 3300, 3600, 3900],
    },
    braking: [
      { s: 340, side: "left" },
      { s: 1250, side: "left" },
      { s: 2045, side: "left" },
      { s: 2585, side: "right" },
      { s: 3665, side: "left" },
      { s: 3880, side: "left" },
    ],
    boards: [150, 100, 50],
  },
  // Where cars run wide.
  painted: [
    { from: 455, to: 575, side: "left", out: [2.4, 9.5] },
    { from: 1385, to: 1475, side: "left", out: [2.4, 12] },
  ],
  humps: [
    { from: 1378, to: 1412, side: "right" },
    { from: 2198, to: 2232, side: "right" },
    { from: 3822, to: 3846, side: "right" },
  ],
};
