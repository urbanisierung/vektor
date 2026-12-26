import type { BarrierPlaces, BarrierSide } from "./places";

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

export const SPIELBERG: BarrierPlaces = {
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
};
