/** What a level is made of. x to the right, y up, in cells; y is the lowest free cell over the ground. */
import type { Dream } from "./tuning";

export type Way = 1 | -1;
export interface Door {
  x: number;
  y: number;
  dir: Way;
  count: number;
  /** Steps between two sleepers. */
  every: number;
  /** Step at which the first comes. */
  from: number;
}
export interface Place {
  x: number;
  y: number;
}
export interface Bed extends Place {
  /** How many it has room for; missing: for all. */
  room?: number;
}
export interface Bell extends Place {
  r: number;
}
/** Crows every so many steps, first at `at`. */
export interface Cock extends Place {
  r: number;
  every: number;
  at: number;
}
/** Warm air over a chimney: lifts feathers from y0 to y1. */
export interface Draught {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** A clothes line; one slides to its lower end. */
export interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
/** A platform of `w` cells whose left end goes from one place to the other and back. */
export interface Lift {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  w: number;
  /** Steps a cell, and steps of rest at each end. */
  pace: number;
  rest: number;
}
/** The hand of a clock, a quarter turn at a time: up, right, down, left. A bridge while it lies level. */
export interface Hand extends Place {
  len: number;
  every: number;
  /** Quarter at which it begins. */
  at: number;
  /** Two hands, opposite each other. */
  both?: boolean;
}
/** A plank on a pivot. `tilt` 1: its right end is down. */
export interface Saw extends Place {
  len: number;
  tilt: Way;
}
/** A stork carries whoever steps into its nest over to another roof, one at a time. */
export interface Stork extends Place {
  tx: number;
  ty: number;
  dir: Way;
}
export type P = readonly [number, number];
export type HouseStyle = "plaster" | "timber" | "brick" | "stone" | "wood";
export type Decor =
  | {
      kind: "body";
      style: HouseStyle;
      /** Counter-clockwise outline in cells. */
      points: P[];
      hue: number;
      windows: boolean;
      seed: number;
      /** Drawn further back, not solid. */
      back?: boolean;
    }
  | { kind: "chimney"; x: number; y: number; smoke: boolean }
  | { kind: "lamp" | "tree" | "bush" | "barrel" | "sledge" | "snowman" | "sign" | "well"; x: number; y: number }; // prettier-ignore

export type Stock = Partial<Record<Dream, number>>;
export interface Level {
  id: string;
  name: string;
  /** 0 to 4: the part of the town. */
  part: number;
  w: number;
  h: number;
  /** One byte a cell, rows from the bottom up. */
  cells: Uint8Array;
  doors: Door[];
  beds: Bed[];
  cats: Place[];
  bells: Bell[];
  cocks: Cock[];
  draughts: Draught[];
  lines: Line[];
  lifts: Lift[];
  hands: Hand[];
  saws: Saw[];
  storks: Stork[];
  decor: Decor[];
  stock: Stock;
  /** How many have to come home, and how few dreams it takes. */
  need: number;
  par: number;
  /** One way through it, `plan.ts`. */
  plan: string[];
  /** One line to start with. */
  says: string;
}
export const crowd = (level: Pick<Level, "doors">): number =>
  level.doors.reduce((n, d) => n + d.count, 0);
