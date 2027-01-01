/**
 * The second half of every hall: rooms beside the first ones, each with one more thing that the hour does. Drawn as in `halls.ts`, with x from
 * their own left edge; `left`: they lie before the hall and not behind it. `drop`: letters of the hall that are not there any more.
 */
import type { Pool, Thing } from "./hall";
import type { PlanId } from "./halls";

export type Draw = (letter: string, x: number, y: number, w?: number, h?: number) => void;
export interface Wing {
  w: number;
  left?: boolean;
  drop: string;
  by: (r: Draw) => void;
  /** What has to be added in the hall itself, in its own metres, so that one gets across. */
  over?: (r: Draw) => void;
  legend: Readonly<Record<string, Thing>>;
  pools?: readonly Pool[];
}
const guest = (who: number): Thing => ({ kind: "guest", who });

export const WINGS: Readonly<Partial<Record<PlanId, Wing>>> = {
  /** The sledge yard. Its pond carries like a floor until minute 22; then one swims, and climbs out where the water has risen to. */
  gate: {
    w: 74,
    drop: "E",
    by(r) {
      r("#", 0, 0, 74, 9);
      r(" ", 8, 4, 18, 5);
      r("#", 8, 4, 2, 3);
      r("#", 24, 4, 2, 3);
      r("i", 8, 8, 18, 1);
      r("B", 28, 9);
      r("s", 32, 9, 3, 2);
      r("#", 37, 9, 4, 3);
      r("#", 41, 9, 6, 1);
      r("f", 47, 8, 4, 1);
      r(" ", 47, 6, 4, 3);
      r("v", 48, 13);
      r("v", 50, 13);
      r("#", 46, 14, 7, 1);
      r("Q", 60, 9);
      r("E", 70, 9, 2, 3);
    },
    legend: {
      i: { kind: "ice", to: 22, look: "bridge", slick: true },
      s: { kind: "ice", to: 36, look: "snow" },
      f: { kind: "floor", crack: 3, to: 32 },
      v: { kind: "icicle", from: 4, to: 48 },
      Q: { kind: "foe", foe: "pike" },
      E: { kind: "exit", to: "gallery", way: 1 },
    },
    pools: [{ x: 8, y: 4, w: 18, level: [[0, 6], [22, 6.3], [40, 8.3], [60, 8.6]] }], // prettier-ignore
  },
  /** The cabinet: walls of clear ice, one behind the other. Early over the top, late straight through; who stands between two of them costs ember. */
  gallery: {
    w: 72,
    drop: "EA",
    by(r) {
      r("#", 0, 0, 72, 3);
      r("#", 0, 13, 72, 4);
      r("#", 0, 6, 2, 7);
      r("B", 5, 3);
      r("#", 10, 3, 2, 2);
      r("#", 14, 6, 10, 1);
      r("a", 14, 3, 1, 3);
      r("v", 27, 12);
      r("v", 29, 12);
      r("#", 32, 3, 2, 2);
      r("f", 36, 6, 9, 1);
      r("b", 36, 3, 1, 3);
      r("A", 40, 3);
      r("c", 44, 3, 1, 3);
      r("B", 50, 3);
      r("Q", 59, 3);
      r("E", 68, 3, 2, 3);
    },
    legend: {
      a: { kind: "ice", to: 20, thin: true, look: "wall" },
      b: { kind: "ice", to: 36, thin: true, look: "wall" },
      c: { kind: "ice", to: 44, thin: true, look: "wall" },
      f: { kind: "floor", crack: 4, to: 26 },
      v: { kind: "icicle", from: 2, to: 44 },
      A: guest(0),
      Q: { kind: "foe", foe: "page" },
      E: { kind: "exit", to: "ball", way: 1 },
    },
  },
  /** The stage. A trap door that a plate holds open, an orchestra's pit that fills, and in the royal box somebody who would have liked to go home. */
  ball: {
    w: 70,
    drop: "EC",
    by(r) {
      r("%", 0, 0, 70, 3);
      r(" ", 8, 1, 13, 2);
      r("#", 8, 1, 2, 1);
      r("#", 19, 1, 2, 1);
      r("%", 25, 3, 45, 2);
      r("B", 5, 3);
      r("p", 30, 5);
      r("#", 40, 8, 2, 12);
      r("G", 40, 5, 1, 3);
      r("B", 44, 5);
      r("K", 35, 15);
      r("#", 48, 9, 8, 1);
      r("A", 50, 10);
      r("#", 56, 5, 2, 2);
      r("E", 66, 5, 2, 3);
    },
    legend: {
      p: { kind: "plate", opens: "G" },
      G: { kind: "gate", hold: 7 },
      K: { kind: "skate", long: 9.2, beat: 3.4, swing: 0.5, to: 46 },
      A: guest(2),
      E: { kind: "exit", to: "kitchen", way: 1 },
    },
    pools: [{ x: 8, y: 1, w: 13, level: [[0, 1], [15, 1.1], [35, 2.4], [60, 2.8]] }], // prettier-ignore
  },
  /** The ice cellar. Blocks for a whole summer, stacked like stairs; as they shrink the water takes their place. */
  kitchen: {
    w: 72,
    drop: "E",
    by(r) {
      r("#", 0, 0, 72, 7);
      r("#", 0, 15, 72, 4);
      r("#", 0, 10, 2, 5);
      r("B", 4, 7);
      r(" ", 9, 1, 44, 6);
      r("#", 9, 1, 3, 4);
      r("#", 12, 1, 3, 2);
      r("a", 19, 1, 4, 2);
      r("b", 23, 1, 4, 4);
      // What broke off drifts on the water, higher by and by: nobody can swim from one end to the other without getting out.
      r("c", 27, 2, 2, 1);
      r("d", 41, 2, 3, 1);
      r("e", 29, 4, 3, 1);
      r("g", 44, 4, 3, 1);
      r("#", 32, 6, 9, 1);
      r("k", 33, 1, 1, 5);
      r("l", 38, 1, 1, 5);
      r("#", 47, 1, 3, 2);
      r("#", 50, 1, 3, 4);
      r("P", 61, 7);
      r("E", 68, 7, 2, 3);
    },
    legend: {
      a: { kind: "ice", to: 44, look: "block" },
      b: { kind: "ice", to: 30, look: "block" },
      c: { kind: "ice", from: 32, to: 42, look: "wreck" },
      d: { kind: "ice", from: 32, to: 42, look: "wreck" },
      e: { kind: "ice", from: 42, look: "wreck" },
      g: { kind: "ice", from: 42, look: "wreck" },
      k: { kind: "piston", beat: 3, down: 1, to: 34 },
      l: { kind: "piston", beat: 3, down: 1, at: 0.5, to: 34 },
      P: { kind: "foe", foe: "porter" },
      E: { kind: "exit", to: "organ", way: 1 },
    },
    pools: [{ x: 9, y: 1, w: 44, level: [[0, 1], [26, 1.2], [44, 4.6], [60, 5.4]] }], // prettier-ignore
  },
  /** The map room. Shelves that frost holds to the wall come down at minute 22 and are a stair from then on, between the two ways out. */
  library: {
    w: 66,
    drop: "EFA",
    by(r) {
      r("#", 0, 0, 66, 3);
      r("#", 0, 11, 14, 1);
      r("#", 18, 11, 10, 1);
      r("g", 28, 11, 8, 1);
      r("#", 36, 11, 30, 1);
      r("s", 11, 3, 4, 2);
      r("t", 11, 3, 4, 3);
      r("u", 15, 3, 3, 6);
      r("#", 18, 3, 3, 3);
      r("w", 25, 3, 2, 2);
      r("#", 32, 4, 9, 3);
      r("#", 43, 3, 2, 2);
      r("A", 34, 7);
      r("B", 48, 3);
      r("Q", 55, 3);
      r("B", 42, 12);
      r("v", 52, 16);
      r("v", 54, 16);
      r("#", 50, 17, 7, 3);
      r("E", 62, 3, 2, 3);
      r("F", 62, 12, 2, 3);
    },
    legend: {
      s: { kind: "ice", to: 99, look: "wreck" },
      t: { kind: "ice", from: 22, look: "wreck" },
      u: { kind: "ice", from: 22, look: "wreck" },
      w: { kind: "ice", to: 26, look: "snow" },
      g: { kind: "floor", crack: 5, to: 38 },
      v: { kind: "icicle", from: 3, to: 45 },
      A: guest(5),
      Q: { kind: "foe", foe: "pike" },
      E: { kind: "exit", to: "bears", way: 1 },
      F: { kind: "exit", to: "aqueduct", way: 1 },
    },
  },
  /** The cages. A waterfall stands still and is a ladder until minute 36; what it tears down with it is the step from then on. */
  bears: {
    w: 66,
    drop: "E",
    by(r) {
      r("#", 0, 0, 66, 9);
      r("B", 4, 9);
      r(" ", 9, 3, 35, 6);
      r("#", 9, 3, 3, 3);
      r("#", 18, 3, 2, 3);
      r("i", 25, 3, 4, 3);
      r("#", 33, 3, 2, 3);
      r("K", 22, 15);
      r("K", 38, 15);
      r("#", 20, 16, 21, 2);
      r("c", 43, 3, 1, 6);
      r("u", 36, 3, 3, 2);
      r("x", 39, 3, 4, 4);
      r("B", 47, 9);
      r("s", 51, 9, 3, 2);
      r("E", 62, 9, 2, 3);
    },
    legend: {
      i: { kind: "ice", to: 33, look: "block" },
      K: { kind: "skate", long: 9, beat: 3.6, swing: 0.4, to: 50 },
      c: { kind: "cascade", to: 36 },
      u: { kind: "ice", from: 36, look: "wreck" },
      x: { kind: "ice", from: 36, look: "wreck" },
      s: { kind: "ice", to: 40, look: "snow" },
      E: { kind: "exit", to: "garden", way: 1 },
    },
  },
  /** The mill. While its race is frozen one walks over it; then an arch has come down, and one goes through what is left of it. */
  aqueduct: {
    w: 70,
    drop: "EA",
    by(r) {
      r("%", 0, 7, 14, 1);
      r("i", 14, 7, 7, 1);
      r("u", 16, 5, 3, 1);
      r("%", 21, 7, 9, 1);
      r("A", 34, 5);
      r("#", 30, 4, 8, 1);
      r("y", 32, 7, 6, 1);
      r("%", 38, 7, 16, 1);
      r("B", 24, 8);
      r("#", 41, 13, 10, 1);
      r("k", 43, 8, 1, 5);
      r("l", 47, 8, 1, 5);
      r("f", 54, 7, 4, 1);
      r("%", 58, 7, 12, 1);
      for (const x of [4, 25, 44, 63]) r("#", x, 0, 3, 7);
      r("E", 66, 8, 2, 3);
    },
    legend: {
      i: { kind: "ice", to: 28, look: "bridge", slick: true },
      u: { kind: "ice", from: 28, look: "wreck" },
      k: { kind: "piston", beat: 3, down: 0.9 },
      l: { kind: "piston", beat: 3, down: 0.9, at: 0.4 },
      f: { kind: "floor", crack: 3, to: 44 },
      y: { kind: "ice", to: 34, look: "bridge" },
      A: guest(7),
      E: { kind: "exit", to: "garden", way: 1 },
    },
  },
  /** The rink, and who practises on it. Over the trees a way of boughs that gets thinner by the minute. */
  garden: {
    w: 74,
    drop: "EF",
    by(r) {
      r("#", 0, 0, 74, 3);
      r("B", 4, 3);
      r("#", 10, 3, 3, 1);
      r("%", 16, 2, 34, 1);
      r("Z", 36, 3);
      r("#", 53, 3, 3, 1);
      r("B", 59, 3);
      r("w", 64, 3, 1, 3);
      r("#", 64, 6, 1, 5);
      r("#", 0, 11, 9, 1);
      r("i", 9, 11, 6, 1);
      r("j", 11, 9, 2, 1);
      r("#", 15, 11, 8, 1);
      r("g", 26, 11, 6, 1);
      r("#", 32, 11, 6, 1);
      r("#", 41, 12, 5, 1);
      r("#", 49, 11, 25, 1);
      r("B", 52, 12);
      r("E", 70, 3, 2, 3);
      r("F", 70, 12, 2, 3);
    },
    legend: {
      Z: { kind: "foe", foe: "skater" },
      w: { kind: "ice", to: 32, thin: true, look: "wall" },
      i: { kind: "ice", to: 36, look: "bridge" },
      j: { kind: "ice", from: 36, look: "wreck" },
      g: { kind: "floor", crack: 4, to: 99 },
      E: { kind: "exit", to: "clock", way: 1 },
      F: { kind: "exit", to: "roofs", way: 1 },
    },
  },
  /** The belfry: bells instead of blades, and the wind between them. Below hangs somebody's balcony. */
  roofs: {
    w: 70,
    drop: "EA",
    by(r) {
      r("#", 0, 0, 12, 13);
      r("B", 6, 13);
      r("#", 16, 0, 7, 12);
      r("#", 26, 0, 14, 13);
      r("K", 29, 20);
      r("L", 36, 20);
      r("h", 31, 13, 4, 5);
      r("#", 41, 9, 7, 1);
      r("A", 43, 10);
      r("#", 41, 0, 5, 1);
      r("f", 43, 12, 4, 1);
      r("i", 40, 12, 3, 1);
      r("#", 48, 0, 22, 13);
      r("B", 52, 13);
      r("s", 57, 13, 3, 2);
      r("E", 66, 13, 2, 3);
    },
    legend: {
      K: { kind: "skate", long: 7.2, beat: 3.2, swing: 0.5, to: 54, bell: true },
      L: { kind: "skate", long: 7.2, beat: 3.2, at: 0.5, swing: 0.5, to: 54, bell: true },
      h: { kind: "breath", beat: 4.4, on: 1.4, push: 1.4 },
      f: { kind: "floor", crack: 0, to: 40 },
      i: { kind: "ice", to: 46, look: "bridge" },
      s: { kind: "ice", to: 52, look: "snow" },
      A: guest(10),
      E: { kind: "exit", to: "heart", way: 1 },
    },
  },
  /** The bellows' loft, high up at the end of the organ: one goes down by its folds, which breathe. */
  organ: {
    w: 44,
    left: true,
    drop: "E",
    over(r) {
      r("#", 0, 18, 12, 1);
    },
    by(r) {
      r("#", 0, 0, 44, 3);
      r("#", 41, 3, 3, 15);
      r("#", 30, 17, 14, 1);
      r("B", 38, 18);
      r("h", 31, 18, 4, 4);
      r("f", 24, 15, 6, 1);
      r("#", 16, 15, 8, 1);
      r("g", 25, 14, 4, 1);
      r("k", 20, 16, 1, 5);
      r("#", 19, 21, 3, 9);
      r("#", 8, 12, 6, 1);
      r("i", 15, 9, 6, 1);
      r("u", 14, 7, 7, 1);
      r("#", 22, 7, 8, 1);
      r("B", 26, 8);
      r("#", 31, 4, 6, 1);
      r("P", 18, 3);
      r("E", 2, 3, 2, 3);
    },
    legend: {
      h: { kind: "breath", beat: 4, on: 1.4, push: -1.6 },
      f: { kind: "floor", crack: 3, to: 36 },
      g: { kind: "ice", from: 36, look: "wreck" },
      k: { kind: "piston", beat: 3, down: 1, to: 50 },
      i: { kind: "ice", to: 33, look: "bridge" },
      u: { kind: "ice", from: 33, look: "wreck" },
      P: { kind: "foe", foe: "porter" },
      E: { kind: "exit", to: "library", way: -1 },
    },
  },
  /** The shaft of the weights: down beside what has kept the clock going, and at its foot water that rises to meet one. */
  clock: {
    w: 44,
    left: true,
    drop: "E",
    over(r) {
      r("#", 0, 20, 16, 1);
    },
    by(r) {
      r("#", 0, 0, 44, 3);
      r("#", 41, 3, 3, 17);
      r("#", 41, 20, 3, 1);
      r("#", 34, 18, 10, 1);
      r("B", 38, 19);
      r("#", 24, 16, 7, 1);
      r("k", 27, 17, 1, 5);
      r("#", 26, 22, 3, 6);
      r("#", 12, 14, 9, 1);
      r("f", 21, 14, 3, 1);
      r("Q", 15, 15);
      r("#", 4, 11, 6, 1);
      r("i", 11, 8, 8, 1);
      r("u", 10, 7, 8, 1);
      r("#", 20, 6, 8, 1);
      r("B", 24, 7);
      r("#", 29, 3, 5, 1);
      r("#", 8, 3, 3, 2);
      r("E", 2, 3, 2, 3);
    },
    legend: {
      k: { kind: "piston", beat: 3.2, down: 1, to: 52 },
      f: { kind: "floor", crack: 0, to: 34 },
      Q: { kind: "foe", foe: "page" },
      i: { kind: "ice", to: 42, look: "bridge" },
      u: { kind: "ice", from: 42, look: "wreck" },
      E: { kind: "exit", to: "heart", way: -1 },
    },
  },
  /** What the Host kept from other winters. It is the last room that is dry, for a while. */
  heart: {
    w: 56,
    left: true,
    drop: "S",
    by(r) {
      r("S", 3, 3);
      r("B", 6, 3);
      r("#", 0, 0, 56, 3);
      r(" ", 12, 1, 12, 2);
      r("i", 12, 2, 12, 1);
      r("#", 12, 1, 2, 1);
      r("#", 22, 1, 2, 1);
      r("#", 27, 3, 3, 2);
      r("#", 30, 3, 7, 5);
      r("w", 33, 8, 1, 3);
      r("#", 33, 11, 1, 11);
      r("f", 37, 7, 4, 1);
      r("#", 37, 3, 4, 2);
      r("#", 41, 3, 3, 5);
      r("B", 49, 3);
    },
    legend: {
      i: { kind: "ice", to: 32, look: "bridge", slick: true },
      w: { kind: "ice", to: 44, thin: true, look: "wall" },
      f: { kind: "floor", crack: 0, to: 46 },
    },
    pools: [{ x: 12, y: 1, w: 12, level: [[0, 1.6], [32, 1.8], [60, 2.7]] }], // prettier-ignore
  },
};
