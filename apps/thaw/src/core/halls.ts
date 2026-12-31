/** The twelve halls. Drawn with rectangles: letter, left, bottom, width, height in metres; what is drawn later covers what was there. */
import { build, type Hall, type HallId, type HallPlan, type Pool, type Thing } from "./hall";
import { type Draw, type Wing, WINGS } from "./wings";

export type { Draw };
export function draw(
  id: HallId,
  name: string,
  w: number,
  h: number,
  by: (r: Draw) => void,
  legend: Record<string, Thing>,
  pools: readonly Pool[] = [],
): HallPlan {
  const rows = Array.from({ length: h }, () => Array.from({ length: w }, () => " "));
  by((letter, x, y, wide = 1, high = 1) => {
    for (let j = y; j < y + high; j++)
      for (let i = x; i < x + wide; i++) if (rows[h - 1 - j]?.[i] !== undefined) rows[h - 1 - j]![i] = letter; // prettier-ignore
  });
  return { id, name, map: rows.map((r) => r.join("")).join("\n"), legend: { ...EVERY, ...legend }, pools }; // prettier-ignore
}
const moved = (pools: readonly Pool[] | undefined, dx: number): Pool[] => (pools ?? []).map((p) => ({ ...p, x: p.x + dx })); // prettier-ignore
/** A hall and its second half, side by side. Letters of the second get signs of their own, so that both may use the same. */
function beside(plan: HallPlan, wing: Wing): HallPlan {
  const cells = plan.map.split("\n").map((r) => [...r]);
  wing.over?.((letter, x, y, w = 1, h = 1) => {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) cells[cells.length - 1 - j]![i] = letter;
  });
  const rows = cells.map((r) => r.join(""));
  const more = draw(plan.id, plan.name, wing.w, rows.length, wing.by, wing.legend, wing.pools);
  const own = new Map(Object.keys(more.legend).map((letter, i) => [letter, letter === "S" ? "S" : String.fromCharCode(0x3b1 + i)])); // prettier-ignore
  const legend: Record<string, Thing> = { ...plan.legend };
  for (const [letter, thing] of Object.entries(more.legend)) legend[own.get(letter)!] = thing.kind === "plate" ? { ...thing, opens: own.get(thing.opens)! } : thing; // prettier-ignore
  const first = rows.map((r) => r.replace(new RegExp(`[${wing.drop}]`, "g"), " "));
  const second = more.map.split("\n").map((r) => [...r].map((c) => own.get(c) ?? c).join(""));
  const wide = rows[0]!.length;
  return {
    ...plan,
    legend,
    map: first.map((r, i) => (wing.left ? second[i]! + r : r + second[i]!)).join("\n"),
    pools: [
      ...moved(plan.pools, wing.left ? wing.w : 0),
      ...moved(more.pools, wing.left ? 0 : wide),
    ],
    shift: wing.left ? wing.w : 0,
    seam: wing.left ? wing.w : wide,
  };
}
/** Letters that mean the same everywhere. */
const EVERY: Record<string, Thing> = { S: { kind: "start" }, B: { kind: "brazier" } };
const bird = (id: number): Thing => ({ kind: "bird", id });
const guest = (who: number): Thing => ({ kind: "guest", who });

/** Who stands frozen in the palace. The bear is one of them. */
export const GUESTS = 12;
export const BEAR = 11;
export const BIRDS = 12;

export const PLANS: Readonly<Record<Exclude<HallId, "tower">, HallPlan>> = {
  /** Snow, a moat, a door that is frozen shut. What one needs to know is met here once. */
  gate: draw(
    "gate",
    "The Gate House",
    112,
    16,
    (r) => {
      r("#", 0, 0, 112, 3);
      r("S", 3, 3);
      r("#", 9, 3, 2, 1);
      r("s", 11, 3, 3, 2);
      r(" ", 18, 0, 4, 3);
      r("f", 18, 2, 4, 1);
      r("#", 23, 6, 3, 1);
      r("t", 22, 3, 1, 1);
      r("0", 24, 7);
      r("#", 26, 6, 2, 10);
      r("d", 26, 3, 1, 3);
      r("B", 30, 3);
      r("#", 33, 3, 2, 1);
      r("#", 35, 6, 9, 1);
      r("p", 38, 7);
      r("w", 40, 7, 1, 3);
      r("#", 40, 10, 6, 6);
      r("1", 42, 7);
      r("#", 44, 6, 2, 5);
      r("G", 45, 3, 1, 3);
      r("B", 48, 3);
      r("#", 52, 3, 14, 1);
      r("#", 55, 4, 11, 1);
      r("#", 58, 5, 8, 2);
      r("#", 70, 12, 14, 2);
      r("v", 73, 11);
      r("v", 77, 11);
      r("v", 81, 11);
      r("#", 84, 3, 2, 2);
      r("#", 86, 3, 4, 5);
      r("#", 92, 3, 2, 3);
      r("#", 94, 3, 18, 5);
      r("B", 97, 8);
      r("E", 109, 8, 2, 3);
    },
    {
      s: { kind: "ice", to: 40, look: "snow" },
      t: { kind: "ice", to: 22, look: "snow" },
      f: { kind: "floor", crack: 8, to: 30 },
      d: { kind: "door", to: 26 },
      p: { kind: "plate", opens: "G" },
      G: { kind: "gate", hold: 15 },
      w: { kind: "ice", to: 34, look: "wall" },
      v: { kind: "icicle", from: 1, to: 48 },
      E: { kind: "exit", to: "gallery", way: 1 },
      0: bird(0),
      1: bird(1),
    },
    [
      {
        x: 18,
        y: 0,
        w: 4,
        level: [
          [0, -3],
          [39.5, -3],
          [40, 2],
          [60, 2.6],
        ],
      },
    ],
  ),
  /** Portraits in ice; a floor above that breaks, a passage below with a guard. */
  gallery: draw(
    "gallery",
    "The Long Gallery",
    110,
    17,
    (r) => {
      r("#", 0, 0, 110, 3);
      r("#", 0, 13, 110, 4);
      r("S", 2, 3);
      r("B", 4, 3);
      r("#", 7, 3, 2, 2);
      r("#", 9, 7, 8, 1);
      r("f", 17, 7, 8, 1);
      r("#", 25, 7, 8, 1);
      r("B", 27, 8);
      r("#", 37, 7, 15, 1);
      r("v", 41, 12);
      r("v", 44, 12);
      r("v", 47, 12);
      r("v", 50, 12);
      r("A", 22, 3);
      r("P", 41, 3);
      r("d", 51, 3, 1, 3);
      r("#", 51, 6, 1, 1);
      r("#", 54, 3, 3, 3);
      r("2", 49, 3);
      r("w", 47, 3, 1, 4);
      r("B", 59, 3);
      r("#", 62, 5, 3, 1);
      r("#", 67, 7, 3, 1);
      r("i", 72, 9, 3, 1);
      r("u", 72, 7, 3, 1);
      r("#", 77, 9, 5, 1);
      r("#", 80, 3, 1, 6);
      r("g", 82, 9, 5, 1);
      r("#", 87, 9, 4, 1);
      r("v", 85, 12);
      r("v", 89, 12);
      r("#", 92, 3, 1, 2);
      r("#", 93, 3, 3, 4);
      r("B", 98, 3);
      r("Q", 102, 3);
      r("E", 107, 3, 2, 3);
    },
    {
      i: { kind: "ice", to: 35, look: "frame" },
      u: { kind: "ice", from: 35, look: "wreck" },
      g: { kind: "floor", crack: 6, to: 99 },
      Q: { kind: "foe", foe: "page" },
      f: { kind: "floor", crack: 0, to: 28 },
      v: { kind: "icicle", from: 3, to: 46 },
      A: guest(0),
      P: { kind: "foe", foe: "pike" },
      d: { kind: "door", to: 30 },
      w: { kind: "ice", to: 24, thin: true, look: "wall" },
      2: bird(2),
      E: { kind: "exit", to: "ball", way: 1 },
    },
  ),
  /** A floor like a mirror, dancers in the ice, and he who teaches them. High above, a way past him while the chandeliers hang. */
  ball: draw(
    "ball",
    "The Ballroom",
    62,
    20,
    (r) => {
      r("%", 0, 0, 62, 3);
      r("S", 2, 3);
      r("B", 5, 3);
      r("c", 9, 3, 1, 8);
      r("#", 10, 10, 9, 1);
      r("#", 19, 6, 2, 1);
      r("i", 22, 10, 3, 1);
      r("j", 29, 10, 3, 1);
      r("#", 36, 10, 14, 1);
      r("3", 38, 11);
      r("A", 18, 3);
      r("C", 42, 3);
      r("M", 32, 3);
      r("u", 22, 3, 3, 1);
      r("#", 50, 3, 4, 3);
      r("E", 59, 3, 2, 3);
    },
    {
      c: { kind: "cascade", to: 30 },
      i: { kind: "ice", to: 26, look: "frame" },
      j: { kind: "ice", to: 28, look: "frame" },
      u: { kind: "ice", from: 26, look: "wreck" },
      A: guest(1),
      C: guest(2),
      M: { kind: "foe", foe: "master" },
      3: bird(3),
      E: { kind: "exit", to: "kitchen", way: 1 },
    },
  ),
  /** The only warm rooms: ovens, wet floors, a cellar that fills. */
  kitchen: draw(
    "kitchen",
    "The Kitchens",
    110,
    19,
    (r) => {
      r("#", 0, 0, 110, 7);
      r("#", 0, 15, 110, 4);
      r("S", 2, 7);
      r("i", 6, 7, 2, 3);
      r("#", 10, 8, 5, 3);
      r("4", 12, 11);
      r("B", 17, 7);
      r(" ", 20, 2, 14, 4);
      r(" ", 20, 6, 2, 1);
      r(" ", 32, 6, 2, 1);
      r("#", 27, 7, 1, 8);
      r("A", 24, 7);
      r("h", 25, 2, 2, 3);
      r("#", 32, 2, 2, 2);
      r("B", 37, 7);
      r("P", 45, 7);
      r("k", 51, 7, 1, 4);
      r("l", 55, 7, 1, 4);
      r("#", 49, 11, 9, 4);
      r("B", 60, 7);
      r("K", 65, 14);
      r("L", 71, 14);
      r("#", 76, 7, 2, 2);
      r("#", 78, 7, 2, 5);
      r("#", 80, 11, 14, 1);
      r("n", 84, 12, 1, 3);
      r("o", 89, 12, 1, 3);
      r("#", 91, 7, 1, 4);
      r("#", 95, 7, 2, 3);
      r("E", 107, 7, 2, 3);
    },
    {
      K: { kind: "skate", long: 6.8, beat: 2.8, swing: 0.62 },
      L: { kind: "skate", long: 6.8, beat: 2.8, at: 0.4, swing: 0.62 },
      n: { kind: "piston", beat: 2.6, down: 0.9 },
      o: { kind: "piston", beat: 2.6, down: 0.9, at: 0.4 },
      i: { kind: "ice", to: 22, look: "block" },
      4: bird(4),
      A: guest(3),
      h: { kind: "breath", beat: 3.4, on: 1.3, to: 32 },
      P: { kind: "foe", foe: "porter" },
      k: { kind: "piston", beat: 3, down: 1 },
      l: { kind: "piston", beat: 3, down: 1, at: 0.5 },
      E: { kind: "exit", to: "organ", way: 1 },
    },
    [
      {
        x: 20,
        y: 2,
        w: 14,
        level: [
          [0, 0],
          [12, 2.1],
          [42, 5.2],
          [60, 5.2],
        ],
      },
    ],
  ),
  /** Pipes that come down in time, wind that blows from them. Three floors, and a frozen fall that saves one. */
  organ: draw(
    "organ",
    "The Organ of Ice",
    64,
    30,
    (r) => {
      r("#", 0, 0, 64, 3);
      r("S", 2, 3);
      r("B", 4, 3);
      r("#", 6, 8, 39, 1);
      r("k", 13, 3, 1, 5);
      r("l", 18, 3, 1, 5);
      r("m", 23, 3, 1, 5);
      r("#", 45, 3, 3, 3);
      r("f", 28, 8, 6, 1);
      r("u", 30, 7, 2, 1);
      r("A", 39, 9);
      r(" ", 20, 8, 4, 1);
      r("#", 6, 9, 3, 3);
      r("#", 9, 14, 45, 1);
      r("n", 13, 9, 1, 5);
      r("B", 11, 15);
      r("h", 18, 15, 5, 3);
      r(" ", 27, 14, 4, 1);
      r("#", 48, 15, 3, 3);
      r("#", 12, 20, 36, 1);
      r("K", 37, 19);
      r("o", 41, 21, 1, 5);
      r("q", 36, 21, 1, 5);
      r("#", 36, 26, 6, 4);
      r(" ", 22, 20, 4, 1);
      r("j", 27, 21, 5, 3);
      r("P", 16, 21);
      r("B", 44, 21);
      r("i", 33, 11, 3, 1);
      r("5", 34, 12);
      r("c", 54, 3, 1, 12);
      r("w", 57, 3, 1, 4);
      r("#", 57, 7, 1, 23);
      r("6", 60, 3);
      r("E", 12, 21, 1, 3);
    },
    {
      i: { kind: "ice", to: 30, look: "column" },
      k: { kind: "piston", beat: 3.2, down: 1.1 },
      l: { kind: "piston", beat: 3.2, down: 1.1, at: 0.33 },
      m: { kind: "piston", beat: 3.2, down: 1.1, at: 0.66 },
      n: { kind: "piston", beat: 3.2, down: 1.1, at: 0.5, to: 45 },
      f: { kind: "floor", crack: 4, to: 34 },
      u: { kind: "ice", from: 34, look: "wreck" },
      h: { kind: "breath", beat: 4, on: 1.6, push: -2.2 },
      K: { kind: "skate", long: 4.4, beat: 2.6, swing: 0.8, from: 6 },
      j: { kind: "breath", beat: 4, on: 1.5, at: 0.5, push: 2.2 },
      o: { kind: "piston", beat: 3.2, down: 1.1, at: 0.2 },
      q: { kind: "piston", beat: 3.2, down: 1.1, at: 0.7 },
      P: { kind: "foe", foe: "pike" },
      c: { kind: "cascade", to: 24 },
      w: { kind: "ice", to: 38, look: "wall" },
      A: guest(4),
      5: bird(5),
      6: bird(6),
      E: { kind: "exit", to: "library", way: -1 },
    },
  ),
  /** Books of snow. Drifts carry whoever is early; whoever is late crawls below. Two doors: down to the bears, up to the water. */
  library: draw(
    "library",
    "The Library of Snow",
    94,
    20,
    (r) => {
      r("#", 0, 0, 94, 3);
      r("S", 2, 3);
      r("B", 5, 3);
      r("s", 9, 3, 5, 2);
      r("#", 14, 3, 2, 2);
      r("#", 16, 4, 3, 4);
      r("v", 16, 3, 3, 1);
      r("#", 22, 9, 6, 1);
      r("#", 24, 4, 3, 5);
      r("v", 24, 3, 3, 1);
      r("t", 19, 3, 5, 2);
      r("#", 32, 9, 6, 1);
      r("f", 38, 9, 6, 1);
      r("u", 40, 9, 2, 1);
      r("#", 44, 9, 10, 1);
      r("B", 46, 10);
      r("#", 53, 10, 10, 2);
      r("o", 63, 3, 5, 2);
      r("#", 67, 11, 6, 1);
      r("#", 76, 13, 5, 1);
      r("#", 84, 11, 10, 1);
      r("B", 86, 12);
      r("F", 91, 12, 2, 3);
      r("A", 29, 3);
      r("Q", 40, 3);
      r("#", 48, 3, 1, 6);
      r("z", 48, 3, 1, 3);
      r("7", 45, 3);
      r("y", 44, 3, 1, 2);
      r("#", 44, 5, 4, 1);
      r(" ", 44, 3, 5, 6);
      r("#", 47, 3, 4, 1);
      r("#", 48, 4, 3, 1);
      r("7", 57, 3);
      r("B", 45, 3);
      r("D", 60, 3, 1, 3);
      r("#", 60, 6, 1, 4);
      r("P", 74, 3);
      r("#", 80, 4, 3, 4);
      r("v", 80, 3, 3, 1);
      r("E", 91, 3, 2, 3);
    },
    {
      o: { kind: "ice", to: 50, look: "snow" },
      P: { kind: "foe", foe: "porter" },
      s: { kind: "ice", to: 20, look: "snow" },
      t: { kind: "ice", to: 16, look: "snow" },
      v: { kind: "ice", to: 18, thin: true, look: "snow" },
      f: { kind: "floor", crack: 0, to: 33 },
      u: { kind: "ice", from: 33, look: "wreck" },
      y: { kind: "ice", to: 40 },
      z: { kind: "door", to: 30 },
      A: guest(5),
      Q: { kind: "foe", foe: "page" },
      7: bird(7),
      D: { kind: "door", to: 25 },
      E: { kind: "exit", to: "bears", way: 1 },
      F: { kind: "exit", to: "aqueduct", way: 1 },
    },
  ),
  /** Pillars over a pit. In the pit a bear, first as ice, then not. */
  bears: draw(
    "bears",
    "The Bear Pit",
    98,
    18,
    (r) => {
      r("#", 0, 0, 98, 2);
      r("#", 0, 0, 10, 9);
      r("S", 2, 9);
      r("B", 5, 9);
      r("#", 12, 0, 2, 4);
      r("#", 14, 0, 2, 6);
      r("#", 18, 0, 2, 4);
      r("#", 20, 0, 2, 7);
      r("#", 22, 0, 1, 4);
      r("i", 26, 2, 2, 5);
      r("X", 25, 2);
      r("#", 30, 0, 2, 4);
      r("#", 32, 0, 2, 6);
      r("#", 36, 0, 2, 4);
      r("#", 38, 0, 2, 7);
      r("#", 41, 0, 2, 5);
      r("#", 43, 0, 2, 8);
      r("#", 46, 0, 1, 4);
      r("#", 47, 0, 2, 6);
      r("#", 49, 0, 49, 9);
      r(" ", 64, 6, 5, 3);
      r("p", 66, 6);
      r("#", 62, 14, 10, 4);
      r("v", 65, 13);
      r("v", 68, 13);
      r("#", 77, 12, 2, 6);
      r("G", 77, 9, 1, 3);
      r("L", 84, 16);
      r("M", 91, 16);
      r("B", 80, 9);
      r("A", 10, 2);
      r("8", 34, 2);
      r("K", 35, 15);
      r("B", 52, 9);
      r("E", 95, 9, 2, 3);
    },
    {
      i: { kind: "ice", to: 20, look: "block" },
      X: { kind: "foe", foe: "bear", from: 20 },
      A: guest(6),
      8: bird(8),
      p: { kind: "plate", opens: "G" },
      G: { kind: "gate", hold: 7 },
      v: { kind: "icicle", from: 2, to: 46 },
      L: { kind: "skate", long: 7.4, beat: 3, swing: 0.45 },
      M: { kind: "skate", long: 7.4, beat: 3, at: 0.5, swing: 0.45 },
      K: { kind: "skate", long: 7.9, beat: 3.6, swing: 0.5, from: 8, to: 52 },
      E: { kind: "exit", to: "garden", way: 1 },
    },
  ),
  /** High over the valley, wind and smooth ice, then running water. */
  aqueduct: draw(
    "aqueduct",
    "The Aqueduct",
    106,
    20,
    (r) => {
      r("%", 0, 7, 12, 1);
      r("%", 16, 7, 10, 1);
      r("i", 26, 7, 8, 1);
      r("%", 34, 7, 11, 1);
      r("%", 49, 7, 21, 1);
      r("%", 74, 7, 6, 1);
      r("f", 80, 7, 8, 1);
      r("u", 82, 6, 2, 1);
      r("%", 88, 7, 18, 1);
      r("#", 76, 0, 3, 7);
      r("#", 92, 0, 3, 7);
      r("B", 76, 8);
      r("Q", 96, 8);
      r("#", 5, 0, 3, 7);
      r("#", 19, 0, 3, 7);
      r("#", 38, 0, 3, 7);
      r("#", 54, 0, 3, 7);
      r("#", 27, 4, 2, 1);
      r("#", 31, 5, 2, 1);
      r("S", 2, 8);
      r("B", 5, 8);
      r("h", 17, 8, 5, 3);
      r("B", 24, 8);
      r("#", 35, 13, 9, 1);
      r("v", 37, 12);
      r("v", 40, 12);
      r("P", 41, 8);
      r("c", 52, 8, 1, 5);
      r("#", 53, 12, 9, 1);
      r("9", 60, 13);
      r("A", 58, 8);
      r("E", 103, 8, 2, 3);
    },
    {
      f: { kind: "floor", crack: 2, to: 40 },
      u: { kind: "ice", from: 40, look: "wreck" },
      Q: { kind: "foe", foe: "page" },
      i: { kind: "ice", to: 30, look: "bridge", slick: true },
      h: { kind: "breath", beat: 4.4, on: 1.8, push: -2.4 },
      v: { kind: "icicle", from: 4, to: 50 },
      P: { kind: "foe", foe: "pike" },
      c: { kind: "cascade", to: 32 },
      9: bird(9),
      A: guest(7),
      E: { kind: "exit", to: "garden", way: 1 },
    },
  ),
  /** Trees of glass around a pond. Below to the clock, above over the roof once its panes are gone. */
  garden: draw(
    "garden",
    "The Winter Garden",
    102,
    19,
    (r) => {
      r("#", 0, 0, 102, 3);
      r("S", 2, 3);
      r("B", 6, 3);
      r(" ", 14, 1, 14, 2);
      r("f", 14, 2, 14, 1);
      r("#", 20, 1, 2, 2);
      r("#", 18, 5, 3, 1);
      r("#", 23, 7, 4, 1);
      r("#", 17, 9, 4, 1);
      r("#", 24, 11, 6, 1);
      r("#", 31, 11, 71, 1);
      r(" ", 56, 11, 4, 1);
      r("i", 66, 11, 6, 1);
      r("u", 68, 11, 2, 1);
      r("w", 46, 12, 1, 7);
      r("B", 34, 12);
      r("A", 32, 3);
      r("Q", 38, 3);
      r("p", 42, 3);
      r("#", 48, 6, 1, 5);
      r("G", 48, 3, 1, 3);
      r("B", 52, 3);
      r("v", 45, 10);
      r("v", 40, 10);
      r("T", 17, 10);
      r("#", 58, 3, 2, 2);
      r(" ", 64, 1, 8, 2);
      r("g", 64, 2, 8, 1);
      r("#", 77, 3, 3, 3);
      r("v", 84, 10);
      r("v", 88, 10);
      r("P", 84, 12);
      r("B", 76, 12);
      r("E", 99, 3, 2, 3);
      r("F", 99, 12, 2, 3);
    },
    {
      i: { kind: "ice", to: 42, look: "bridge" },
      u: { kind: "ice", from: 42, look: "wreck" },
      g: { kind: "floor", crack: 8, to: 22 },
      P: { kind: "foe", foe: "pike" },
      f: { kind: "floor", crack: 14, to: 24 },
      w: { kind: "ice", to: 34, look: "wall" },
      Q: { kind: "foe", foe: "page" },
      p: { kind: "plate", opens: "G", frozen: 28 },
      G: { kind: "gate", hold: 9 },
      v: { kind: "icicle", from: 2, to: 40 },
      A: guest(8),
      T: bird(10),
      E: { kind: "exit", to: "clock", way: 1 },
      F: { kind: "exit", to: "roofs", way: 1 },
    },
    [
      {
        x: 14,
        y: 1,
        w: 14,
        level: [
          [0, 0],
          [16, 1],
          [24, 2.2],
          [40, 2.7],
          [60, 2.8],
        ],
      },
      {
        x: 64,
        y: 1,
        w: 8,
        level: [
          [0, 0],
          [16, 1],
          [24, 2.2],
          [40, 2.7],
          [60, 2.8],
        ],
      },
    ],
  ),
  /** Wheels, pendulums, the back of the dial. Four floors up. */
  clock: draw(
    "clock",
    "The Clock",
    58,
    28,
    (r) => {
      r("#", 0, 0, 58, 3);
      r("S", 2, 3);
      r("B", 5, 3);
      r("K", 16, 8);
      r("L", 26, 8);
      r("K", 36, 8);
      r("#", 48, 3, 3, 2);
      r("#", 51, 3, 7, 4);
      r("B", 55, 7);
      r("#", 12, 10, 39, 1);
      r(" ", 12, 10, 39, 1);
      r("#", 12, 9, 39, 1);
      r(" ", 35, 9, 4, 1);
      r(" ", 23, 9, 3, 1);
      r("k", 44, 10, 1, 4);
      r("l", 30, 10, 1, 4);
      r("#", 12, 10, 3, 2);
      r("#", 15, 14, 35, 1);
      r("B", 17, 15);
      r("f", 22, 14, 3, 1);
      r("M", 27, 19);
      r("N", 39, 19);
      r(" ", 32, 14, 3, 1);
      r("A", 44, 15);
      r("#", 47, 15, 3, 3);
      r("#", 20, 20, 27, 1);
      r("i", 9, 14, 3, 1);
      r("U", 9, 15);
      r("B", 40, 21);
      r("Q", 32, 21);
      r("E", 21, 21, 2, 3);
    },
    {
      K: { kind: "skate", long: 5.2, beat: 3, swing: 0.7, from: 10, to: 52 },
      L: { kind: "skate", long: 5.2, beat: 3, at: 0.5, swing: 0.7, from: 10, to: 52 },
      M: { kind: "skate", long: 4.3, beat: 2.6, swing: 0.8, to: 52 },
      N: { kind: "skate", long: 4.3, beat: 2.6, at: 0.25, swing: 0.8, to: 52 },
      k: { kind: "piston", beat: 2.8, down: 0.9 },
      l: { kind: "piston", beat: 2.8, down: 0.9, at: 0.5 },
      f: { kind: "floor", crack: 0, to: 40 },
      A: guest(9),
      i: { kind: "ice", to: 36, look: "column" },
      U: bird(11),
      Q: { kind: "foe", foe: "page" },
      E: { kind: "exit", to: "heart", way: -1 },
    },
  ),
  /** Outside, over the ridges, with the sun beside one. */
  roofs: draw(
    "roofs",
    "The Roofs",
    110,
    21,
    (r) => {
      r("#", 0, 0, 8, 6);
      r("S", 2, 6);
      r("B", 4, 6);
      r("#", 11, 0, 6, 8);
      r("A", 14, 8);
      r("#", 21, 0, 5, 9);
      r("f", 26, 8, 6, 1);
      r("u", 28, 6, 2, 1);
      r("#", 32, 0, 5, 9);
      r("B", 34, 9);
      r("#", 37, 0, 4, 12);
      r("h", 41, 10, 4, 5);
      r("#", 45, 0, 5, 11);
      r("#", 50, 8, 2, 1);
      r("#", 54, 0, 14, 10);
      r("Q", 60, 10);
      r("B", 65, 10);
      r("#", 72, 0, 4, 11);
      r("j", 76, 10, 4, 5);
      r("#", 80, 0, 4, 10);
      r("g", 84, 9, 7, 1);
      r("x", 86, 8, 2, 1);
      r("#", 91, 0, 4, 10);
      r("#", 95, 0, 15, 13);
      r("E", 106, 13, 2, 3);
    },
    {
      g: { kind: "floor", crack: 4, to: 50 },
      x: { kind: "ice", from: 50, look: "wreck" },
      j: { kind: "breath", beat: 4.2, on: 1.5, at: 0.4, push: 1.4 },
      f: { kind: "floor", crack: 0, to: 44 },
      u: { kind: "ice", from: 44, look: "wreck" },
      A: guest(10),
      h: { kind: "breath", beat: 4.6, on: 1.6, push: -1.6 },
      Q: { kind: "foe", foe: "pike" },
      E: { kind: "exit", to: "heart", way: 1 },
    },
  ),
  /** The hollow middle. He sits in front of what he will not give back. */
  heart: draw(
    "heart",
    "The Heart",
    64,
    22,
    (r) => {
      r("#", 0, 0, 64, 3);
      r("S", 2, 3);
      r("B", 5, 3);
      r(" ", 10, 0, 16, 3);
      r("#", 13, 0, 2, 3);
      r("f", 15, 2, 4, 1);
      r("#", 19, 0, 2, 3);
      r("i", 21, 2, 5, 1);
      r("u", 23, 1, 1, 1);
      r("k", 20, 3, 1, 5);
      r("#", 19, 8, 3, 14);
      r("B", 28, 3);
      r("#", 31, 3, 33, 1);
      r("#", 33, 4, 31, 1);
      r("#", 35, 5, 29, 1);
      r("H", 44, 6);
      r("Z", 56, 6, 2, 4);
    },
    {
      f: { kind: "floor", crack: 0, to: 45 },
      i: { kind: "ice", to: 48, look: "bridge" },
      u: { kind: "ice", from: 48, look: "wreck" },
      k: { kind: "piston", beat: 3, down: 1, to: 50 },
      H: { kind: "foe", foe: "host" },
      Z: { kind: "eskil" },
    },
  ),
  /** One thing after the other, for the lesson. */
  lesson: draw(
    "lesson",
    "The Yard",
    74,
    14,
    (r) => {
      r("#", 0, 0, 74, 3);
      r("S", 3, 3);
      r(" ", 14, 0, 3, 3);
      r("#", 14, 0, 3, 1);
      r("#", 24, 3, 6, 3);
      r("f", 36, 2, 4, 1);
      r(" ", 36, 0, 4, 2);
      r("#", 36, 0, 4, 1);
      r("w", 47, 3, 1, 4);
      r("#", 47, 7, 1, 7);
      r("B", 52, 3);
      r("P", 62, 3);
      r("E", 71, 3, 2, 3);
    },
    {
      f: { kind: "floor", crack: 0, to: 99 },
      w: { kind: "ice", thin: true, look: "wall" },
      P: { kind: "foe", foe: "pike" },
      E: { kind: "exit", to: "gate", way: 1 },
    },
  ),
};
export type PlanId = keyof typeof PLANS;
export const ORDER: readonly PlanId[] = ["gate", "gallery", "ball", "kitchen", "organ", "library", "bears", "aqueduct", "garden", "clock", "roofs", "heart"]; // prettier-ignore
const built = new Map<PlanId, Hall>();
export function hallOf(id: PlanId): Hall {
  let hall = built.get(id);
  if (!hall) built.set(id, (hall = build(WINGS[id] ? beside(PLANS[id], WINGS[id]) : PLANS[id])));
  return hall;
}
