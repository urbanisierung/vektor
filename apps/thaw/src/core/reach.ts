/**
 * Which places of a hall lead to which others at one minute, by moves that `reach.test.ts` proves in the rules. For the proof that no hour
 * leaves a room that cannot be left, and as the solver's sense of direction.
 */
import { type Hall, levelOf } from "./hall";
import { type Carried, setOut, World } from "./world";

/** What a leap from a run gets over: metres of air, and how much higher (landing or catching) it may end at most. */
export const GAPS: Readonly<Record<number, number>> = { 1: 2, 2: 2, 3: 2, 4: 1, 5: 0 };
/** And how far down one may land without harm. */
const DEEP = 3;

export interface Way {
  to: number;
  ticks: number;
}
export interface Net {
  hall: Hall;
  /** A place is a cell that one can stand in: y * w + x. Swimming is a place, too. */
  ways: Map<number, Way[]>;
  /** Places before which something has to be melted first. */
  start: number;
}
/** `shut`: gates stay closed. */
export function net(hall: Hall, minute: number, run: Partial<Carried> = {}, shut = false): Net {
  const world = new World(hall, setOut({ ...run, time: minute * 60 }));
  const { w, h } = hall;
  // What can be opened from here is no obstacle to the plan: doors, thin ice, gates with a plate.
  const cell = (x: number, y: number): boolean => {
    if (x < 0 || x >= w) return true;
    if (y < 0 || y >= h) return false;
    const i = hall.owner[y * w + x]!;
    if (i >= 0) {
      const { spec } = hall.things[i]!;
      if (spec.kind === "door" || (spec.kind === "gate" && !shut) || spec.kind === "piston")
        return false;
      if (spec.kind === "ice" && spec.thin) return false;
    }
    return world.live[y * w + x] !== 0;
  };
  /** Thin ice carries, too, until somebody melts it. */
  const floor = (x: number, y: number): boolean =>
    cell(x, y) || (x >= 0 && x < w && y >= 0 && y < h && world.live[y * w + x] !== 0 && !cell(x, y) && hall.things[hall.owner[y * w + x]!]!.kind === "ice"); // prettier-ignore
  const deep = (x: number, y: number): number => {
    let best = -99;
    for (const p of hall.pools) if (x + 0.5 > p.x && x + 0.5 < p.x + p.w && y >= p.y - 1) best = Math.max(best, levelOf(p, minute)); // prettier-ignore
    return best;
  };
  const stands = (x: number, y: number): boolean => x >= 0 && x < w && y > 0 && y < h && !cell(x, y) && floor(x, y - 1) && deep(x, y) - y < 1.26; // prettier-ignore
  const tall = (x: number, y: number): boolean => !cell(x, y) && !cell(x, y + 1);
  /** Afloat with the feet in this cell. */
  const swims = (x: number, y: number): boolean => {
    const s = deep(x, y);
    return s > -50 && !cell(x, y) && Math.floor(s - 1.26) === y;
  };
  const ways = new Map<number, Way[]>();
  const id = (x: number, y: number): number => y * w + x;
  const add = (a: number, b: number, ticks: number): void => {
    let list = ways.get(a);
    if (!list) ways.set(a, (list = []));
    list.push({ to: b, ticks });
  };
  /** Where one comes down in a column, from a height, or -1. */
  const land = (x: number, y: number, most: number): number => {
    for (let d = 0; d <= 40; d++) {
      if (y - d < 0 || cell(x, y - d)) return -1;
      if (swims(x, y - d)) return id(x, y - d);
      if (stands(x, y - d)) {
        const own = hall.owner[id(x, y - d - 1)] ?? -1;
        const spec = own >= 0 ? hall.things[own]!.spec : null;
        const soft = spec?.kind === "ice" && spec.look === "snow";
        const wet = Math.max(0, deep(x, y - d) - (y - d));
        return d - (wet > 0.5 ? wet * 3 : 0) <= most || soft ? id(x, y - d) : -1;
      }
    }
    return -1;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const here = id(x, y);
      if (swims(x, y)) {
        for (const d of [-1, 1]) {
          if (tall(x + d, y) && swims(x + d, y)) add(here, id(x + d, y), 40);
          if (tall(x + d, y) && stands(x + d, y)) add(here, id(x + d, y), 50);
          for (let up = 0; y + up <= deep(x, y) + 1.1; up++) if (stands(x + d, y + up) && tall(x + d, y + up) && tall(x, y + up)) add(here, id(x + d, y + up), 80); // prettier-ignore
        }
      }
      for (const t of hall.things) {
        if (t.spec.kind !== "cascade" || minute >= t.spec.to) continue;
        if (x < t.x || x >= t.x + t.w || y < t.y || y >= t.y + t.h) continue;
        // Each of its cells is a place; over its edge one gets on to the floor it hangs from.
        if (cell(x, y)) continue;
        if (y + 1 < t.y + t.h) add(here, id(x, y + 1), 42);
        if (y > t.y) add(here, id(x, y - 1), 42);
        for (const d of [-1, 1])
          for (const e of [y + 1, y + 2])
            if (floor(x + d, e - 1) && tall(x + d, e) && tall(x, e)) {
              add(here, id(x + d, e), 90);
              add(id(x + d, e), here, 70);
            }
      }
      if (!stands(x, y)) continue;
      const up = tall(x, y);
      for (const d of [-1, 1]) {
        const n = x + d;
        if (!cell(n, y)) {
          if (stands(n, y)) add(here, id(n, y), up && tall(n, y) ? 13 : 46);
          else if (up && tall(n, y)) {
            const over = land(n, y, DEEP);
            if (over >= 0) add(here, over, 45);
            // Hanging first, one is two metres lower.
            const low = land(n, y, 5);
            if (low >= 0 && low !== over && !cell(n, y - 1)) add(here, low, 130);
          }
        }
        if (!up) continue;
        for (const s of [1, 2, 3]) {
          if (!stands(n, y + s) || !tall(n, y + s)) continue;
          let free = true;
          for (let k = 2; k <= s + 1; k++) if (cell(x, y + k)) free = false;
          // Along a wall one only gets up where the column beside it is free.
          if (free) add(here, id(n, y + s), s === 1 ? 24 : 80);
        }
        // Leaps need a metre of run, which the place itself has.
        for (let gap = 1; gap <= 5; gap++) {
          const to = x + d * (gap + 1);
          let free = true;
          for (let k = 1; k <= gap; k++) if (!tall(x + d * k, y) || (k < gap && cell(x + d * k, y + 2))) free = false; // prettier-ignore
          if (!free) break;
          let air = true;
          for (let k = 1; k <= gap; k++) if (stands(x + d * k, y)) air = false;
          if (!air && gap > 2) break;
          for (let high = GAPS[gap]!; high >= -DEEP; high--) {
            if (!stands(to, y + high) || !tall(to, y + high)) continue;
            let clear = true;
            for (let k = y + high; k <= y + 1; k++) if (cell(to, k)) clear = false;
            for (let k = y + 1; k <= y + high + 1; k++) if (cell(to - d, k)) clear = false;
            if (high < 0 && gap === 5) clear = false;
            if (clear) add(here, id(to, y + high), 40 + gap * 13 + (high > 0 ? 50 : 0));
            break;
          }
        }
      }
    }
  return { hall, ways, start: id(Math.floor(hall.start.x), hall.start.y) };
}
export function reachedFrom(ways: Net["ways"], from: number): Set<number> {
  const seen = new Set([from]);
  const list = [from];
  while (list.length > 0) for (const { to } of ways.get(list.pop()!) ?? []) if (!seen.has(to) && seen.add(to)) list.push(to); // prettier-ignore
  return seen;
}
/** Steps from every place to the nearest of some. */
export function distances({ ways, hall }: Net, goals: readonly number[]): Float64Array {
  const out = new Float64Array(hall.w * hall.h).fill(Infinity);
  const back = new Map<number, Way[]>();
  for (const [from, list] of ways)
    for (const { to, ticks } of list) {
      let b = back.get(to);
      if (!b) back.set(to, (b = []));
      b.push({ to: from, ticks });
    }
  // Buckets of ten steps are exact enough.
  const heap: number[][] = [];
  const put = (at: number, d: number): void => {
    out[at] = d;
    (heap[Math.floor(d / 10)] ??= []).push(at);
  };
  for (const g of goals) put(g, 0);
  for (let b = 0; b < heap.length; b++)
    for (const at of heap[b] ?? []) {
      const d = out[at]!;
      if (Math.floor(d / 10) < b) continue;
      for (const { to, ticks } of back.get(at) ?? []) if (d + ticks < out[to]!) put(to, d + ticks);
    }
  return out;
}
/** The places of a thing that one stands in to have it. */
export function placesOf(hall: Hall, i: number): number[] {
  const t = hall.things[i]!;
  const out: number[] = [];
  const wide = t.kind === "exit" ? 0 : 1;
  for (let y = t.y - (t.kind === "bird" ? 1 : 0); y < t.y + t.h; y++)
    for (
      let x = t.x - (t.kind === "bird" ? 0 : wide);
      x < t.x + t.w + (t.kind === "bird" ? 0 : wide);
      x++
    )
      if (x >= 0 && x < hall.w && y >= 0) out.push(y * hall.w + x);
  return out;
}
