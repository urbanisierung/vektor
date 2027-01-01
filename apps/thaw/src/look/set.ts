/** A hall as one sees it: masonry where the rules have stone, and behind it a room, different in each of the twelve. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { Chance, seedOf } from "../core/chance";
import type { Hall, HallId } from "../core/hall";
import { type Kit, Model, type Spot } from "./kit";
import { type Bay, barrel, candle, chandelier, cloth, column, crystals, drift, fir, fringe, gear, KEPT, kept, glassTree, pan, parapet, portrait, ridge, shelf, tower, tracery, wall } from "./parts"; // prettier-ignore
import { lathe, lift, TAU } from "./shapes";
import type { Stuff } from "./stuff";
import { WINGSET } from "./wingset";

const { sin, cos, PI, floor, max, min } = Math;
/** Where the masonry that one walks on ends in front and behind, and where the room does. */
export const FRONT = 1.25;
export const DEPTH = -3;
export const BACK = -9;

export interface Lamp {
  x: number;
  y: number;
  z: number;
  /** Linear, at one metre. */
  colour: readonly [number, number, number];
  range: number;
  flicker?: number;
  /** Burns by day, too. */
  always?: boolean;
}
export interface Wheel {
  slot: number;
  x: number;
  y: number;
  z: number;
  /** Turns a second. */
  speed: number;
  swing?: number;
  /** A clock's hand: turns this often in the palace's hour. */
  hour?: number;
  /** Stands still until this minute. */
  after?: number;
}
export interface Air {
  fog: number;
  haze: V3;
  ambient: number;
  /** How much of the sun comes in. */
  sun: number;
  /** Which way the sun stands: 1 in front of the stage, -1 behind it. */
  side: number;
  open?: boolean;
}
export interface Built {
  lamps: Lamp[];
  drips: readonly (readonly [number, number, number])[];
  wheels: Wheel[];
  air: Air;
  /** Height of a polished floor. */
  mirror: number | null;
}
interface Theme {
  block: keyof Stuff;
  other: keyof Stuff;
  cap: keyof Stuff;
  nose: keyof Stuff;
  room: keyof Stuff;
  /** Height of the floor behind. */
  base: number;
  air: Air;
  mirror?: boolean;
  /** Blocks of ice among those of stone. */
  mended?: boolean;
  /** What passes in front. */
  near: "ice" | "rope" | "fir";
}
const theme = (block: keyof Stuff, other: keyof Stuff, cap: keyof Stuff, room: keyof Stuff, base: number, air: Partial<Air>, more: Partial<Theme> = {}): Theme => ({
  block, other, cap, room, base, nose: "snow", mended: true, near: "ice",
  air: { fog: 0.012, haze: [0.05, 0.08, 0.14], ambient: 0.05, sun: 1, side: 1, ...air }, ...more,
}); // prettier-ignore
const THEMES: Readonly<Record<HallId, Theme>> = {
  gate: theme("stone", "stoneDark", "snow", "snow", 2.6, { open: true, fog: 0.006 }, { near: "fir" }), // prettier-ignore
  gallery: theme("block", "blockDeep", "floor", "floor", 3, { side: -1, haze: [0.06, 0.08, 0.15] }),
  ball: theme("block", "iceBright", "floor", "floor", 3, { side: -1, fog: 0.009 }, { mirror: true, nose: "frost" }), // prettier-ignore
  kitchen: theme("stoneDark", "stone", "stone", "stoneDark", 7, { sun: 0.35, fog: 0.016, haze: [0.1, 0.06, 0.04], ambient: 0.13 }, { near: "rope" }), // prettier-ignore
  organ: theme("blockDeep", "iceDark", "floor", "stoneDark", 3, { side: -1, haze: [0.03, 0.08, 0.12], sun: 0.8, fog: 0.006 }), // prettier-ignore
  library: theme("woodDark", "wood", "wood", "wood", 3, { sun: 0.8, haze: [0.08, 0.08, 0.09] }, { near: "rope" }), // prettier-ignore
  bears: theme("rock", "stoneDark", "snow", "snow", 1.6, { fog: 0.01 }, { near: "rope" }), // prettier-ignore
  aqueduct: theme("blockDeep", "block", "ice", "ice", -14, { open: true, fog: 0.0035 }, { near: "rope" }), // prettier-ignore
  garden: theme("stone", "block", "snow", "snow", 3, { side: -1, open: true, fog: 0.012, haze: [0.05, 0.1, 0.1] }, { near: "fir" }), // prettier-ignore
  clock: theme("woodDark", "wood", "wood", "stoneDark", 3, { sun: 0.7, side: -1, fog: 0.014, haze: [0.1, 0.08, 0.05] }, { near: "rope" }), // prettier-ignore
  roofs: theme("block", "stone", "snow", "snow", -14, { open: true, fog: 0.004 }, { near: "rope" }), // prettier-ignore
  tower: theme("block", "blockDeep", "snow", "ice", -14, { open: true, fog: 0.004 }),
  lesson: theme("stone", "stoneDark", "snow", "snow", 2.6, { open: true, fog: 0.006 }, { near: "fir" }), // prettier-ignore
  heart: theme("iceDark", "blockDeep", "ice", "iceDark", 3, { sun: 0.7, fog: 0.011, haze: [0.02, 0.09, 0.2], ambient: 0.05 }, { nose: "frost" }), // prettier-ignore
};
const WARM = [9, 4.4, 1.5] as const;
const COLD = [1.2, 2.6, 4.6] as const;
const FIRE = [16, 6, 1.4] as const;

export class Builder {
  readonly m = new Model();
  /** Casts no shadow: far away. */
  readonly far = new Model();
  readonly lamps: Lamp[] = [];
  /** Where water gathers and falls once the ice melts. */
  readonly drips: [number, number, number][] = [];
  readonly wheels: Wheel[] = [];
  readonly chance: Chance;
  constructor(
    readonly kit: Kit,
    readonly s: Stuff,
    readonly hall: Hall,
    readonly t: Theme,
  ) {
    this.chance = new Chance(seedOf(hall.id));
  }
  lamp(
    x: number,
    y: number,
    z: number,
    colour: readonly [number, number, number] = WARM,
    range = 9,
    more: Partial<Lamp> = {},
  ): void {
    // prettier-ignore
    this.lamps.push({ x, y, z, colour, range, flicker: 0.12, ...more });
  }
  /** Even bays over the whole length. */
  bays(step: number, w: number, y: number, h: number, top: number, round = false): Bay[] {
    const n = floor(this.hall.w / step);
    return Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * this.hall.w) / n, y, w, h, top, round })); // prettier-ignore
  }
  turning(model: Model, x: number, y: number, z: number, speed: number, swing = 0): void {
    this.wheels.push({ slot: this.kit.mover(model), x, y, z, speed, swing });
  }
}
const at = (hall: Hall, x: number, y: number): number => (x < 0 || x >= hall.w || y < 0 || y >= hall.h ? 0 : hall.stone[y * hall.w + x]!); // prettier-ignore

const block = (w: number, mat: MaterialId): Model => {
  const m = new Model();
  m.flat(mat).box([w / 2, 0.5, (FRONT - 0.9) / 2], [w / 2 - 0.012, 0.488, (FRONT + 0.9) / 2], 0.045); // prettier-ignore
  return m;
};
/** What a block of ice shows inside, by the material that it is of. */
const INSIDE: Partial<Record<keyof Stuff, keyof Stuff>> = {
  block: "deep", blockDeep: "deepViolet", ice: "deepGreen", iceBright: "deep", iceDark: "deepViolet",
}; // prettier-ignore
/** How far behind its front one sees the inside of a block. */
const HOLLOW = 0.55;
/** A block of ice: a clear front, slanting edges that catch the light, planes on which it has split, and behind them the deep. */
function iceBlock(
  s: Stuff,
  w: number,
  mat: MaterialId,
  deep: MaterialId,
  n: number,
  lean: boolean,
): Model[] {
  const c = new Chance(n * 13 + w);
  const [l, r, b, t] = [0.012, w - 0.012, 0.012, 0.988];
  const [z0, z1] = [FRONT - HOLLOW, FRONT];
  const rim = 0.11;
  const ring = (d: number, z: number): V3[] => [[l + d, b + d, z], [r - d, b + d, z], [r - d, t - d, z], [l + d, t - d, z]]; // prettier-ignore
  const shell = new Model();
  const f = shell.flat(mat);
  const back = ring(0, -0.9);
  const front = ring(0, z1);
  const within = ring(rim, z0);
  const lip = ring(0.03, z1);
  const out: V3[] = [
    [0, -1, 0],
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
  ];
  for (let k = 0; k < 4; k++) {
    const q = (k + 1) % 4;
    f.face([back[k]!, back[q]!, front[q]!, front[k]!], out[k]!);
    f.face([front[k]!, front[q]!, lip[q]!, lip[k]!], [0, 0, 1]);
    const o = out[k]!;
    f.face([lip[k]!, lip[q]!, within[q]!, within[k]!], [-o[0], -o[1], 0.2]);
  }
  const inside = new Model();
  inside.uv = [0.5, 1, c.next(), 0];
  inside.flat(deep).face(within, [0, 0, 1]);
  if (lean) return [shell, inside];
  const clear = new Model();
  clear.flat(s.front).face(ring(0.02, z1 - 0.01), [0, 0, 1]);
  for (let k = 0; k < w + (n % 2); k++) {
    // A split runs in from one side, thin as paper, with a ragged end.
    const x = 0.25 + c.next() * (w - 0.5);
    const y = 0.2 + c.next() * 0.6;
    const [a, long] = [c.next() * TAU, 0.22 + c.next() * 0.4];
    const [dx, dy] = [cos(a), sin(a) * 0.55];
    const inX = (v: number): number => max(0.14, min(w - 0.14, v));
    const inY = (v: number): number => max(0.14, min(0.86, v));
    const p = Array.from({ length: 6 }, (_, i): V3 => {
      const e = (i / 5) * 2 - 1;
      const side = (1 - e * e) * (0.1 + 0.16 * c.next());
      return [
        inX(x + dx * e * long - dy * side),
        inY(y + dy * e * long + dx * side),
        z0 + 0.1 + 0.3 * (0.5 + 0.5 * e),
      ];
    });
    clear
      .flat(s.split)
      .face([...p, [inX(x + dx * 0.2 * long), inY(y - 0.03), z0 + 0.2]], [0, 0.3, 1]);
  }
  return [shell, inside, clear];
}
/** Blocks, caps and trims of everything that is stone to the rules. */
function* masonry(b: Builder): Generator<void> {
  const { hall, s, t, chance, kit } = b;
  const kinds = [t.block, t.block, t.other] as const;
  const one: Spot[][] = Array.from({ length: 6 }, () => []);
  const two: Spot[][] = Array.from({ length: 6 }, () => []);
  const open = t.air.open === true;
  // Beyond its sides the floor of a hall goes on, so that nobody sees it end.
  const [from, to] = [-9, hall.w + 9];
  const solid = (x: number, y: number): boolean => {
    if (y < 0) return at(hall, max(0, min(hall.w - 1, x)), 0) !== 0;
    if (x >= 0 && x < hall.w) return at(hall, x, y) !== 0;
    const edge = x < 0 ? 0 : hall.w - 1;
    if (y >= hall.h) return !open;
    if (open) return at(hall, edge, y) !== 0;
    // A wall with a doorway where one comes in or goes out.
    const door = hall.things.find((e) => e.kind === "exit" && (x < 0 ? e.x < 4 : e.x > hall.w - 6));
    const starts = x < 0 ? hall.start.x < 5 : hall.start.x > hall.w - 5;
    const way = (y0: number): boolean => y >= y0 && y < y0 + 3 && (x < 0 ? x > -6 : x < hall.w + 5);
    return !((door && way(door.y)) || (starts && way(hall.start.y)));
  };
  for (let y = -3; y < hall.h; y++)
    for (let x = from; x < to; x++) {
      if (!solid(x, y)) continue;
      const long = solid(x + 1, y) && x + 1 < to && chance.next() < 0.72;
      const kind = chance.below(6);
      const jut = (chance.next() - 0.5) * 0.09;
      (long ? two : one)[kind]!.push({ x, y, z: jut });
      if (long) x++;
    }
  for (let k = 0; k < 6; k++) {
    // Walls of stone are mended with ice here and there.
    const of = !INSIDE[t.block] && t.mended && k === 5 ? "block" : kinds[k % 3]!;
    const deep = INSIDE[of];
    for (const [w, spots] of [
      [1, one[k]!],
      [2, two[k]!],
    ] as const) {
      if (!deep) kit.copies(block(w, s[of]), spots);
      else for (const m of iceBlock(s, w, s[of], s[deep], k, kit.lean)) kit.copies(m, spots);
    }
    yield;
  }
  // What is behind the blocks, in long plain pieces, and on top slabs with snow on their edge.
  const cap = b.m.flat(s[t.cap]);
  const body = b.m.flat(s[t.block]);
  const [, trim] = [0, new Model()];
  for (let y = -3; y < hall.h; y++) {
    for (let x = from; x < to; x++) {
      if (!solid(x, y)) continue;
      const x0 = x;
      while (x + 1 < to && solid(x + 1, y)) x++;
      const w = x + 1 - x0;
      body.box([x0 + w / 2, y + 0.5, (DEPTH - 0.85) / 2], [w / 2, 0.5, (-0.85 - DEPTH) / 2]);
    }
    for (let x = from; x < to; x++) {
      const top = (i: number): boolean => solid(i, y) && !solid(i, y + 1);
      if (!top(x)) continue;
      const x0 = x;
      while (x + 1 < to && top(x + 1)) x++;
      const w = x + 1 - x0;
      const smooth = at(hall, x0, y) === 2;
      const mid = x0 + w / 2;
      (smooth ? b.m.flat(s.floor) : cap).box([mid, y + 0.96, (FRONT + DEPTH) / 2 + 0.03], [w / 2 + 0.03, 0.045, (FRONT - DEPTH) / 2 + 0.03], 0.02); // prettier-ignore
      // Its edge is white, so that one sees from afar where one can stand and hold on.
      trim.flat(s.rim).box([mid, y + 0.965, FRONT + 0.05], [w / 2 + 0.05, 0.055, 0.045], 0.03);
      if (y >= 2 && t.nose === "snow") {
        for (let q = x0; q < x0 + w; q += 3 + chance.next() * 5) if (chance.next() < 0.5) drift(trim, s.snow, chance, q, min(x0 + w, q + 1 + chance.next() * 2), y + 1, FRONT - 0.5, FRONT + 0.06, 0.1); // prettier-ignore
        drift(b.m, s.snow, chance, x0, x0 + w, y + 0.98, DEPTH, DEPTH + 1.3, 0.35);
      }
    }
    // Under what juts out hang icicles.
    if (y > 2)
      for (let x = max(0, from); x < min(hall.w, to); x++) {
        const under = (i: number): boolean => solid(i, y) && !solid(i, y - 1);
        if (!under(x)) continue;
        const x0 = x;
        while (x + 1 < hall.w && under(x + 1)) x++;
        for (let q = x0 + 0.3; q < x + 1; q += 1.4 + chance.next() * 2.4)
          b.drips.push([q, y - 0.3, FRONT - 0.12]);
        fringe(trim, s.iceBright, chance, x0, x + 1, y, FRONT - 0.12, t.block === "stoneDark" ? 0.25 : 0.55, 2.2); // prettier-ignore
        fringe(trim, s.ice, chance, x0, x + 1, y, 0.1, 0.4, 1.2);
      }
    if (y % 6 === 0) yield;
  }
  kit.place(trim, false);
  yield;
  // What the lake kept, in some of the blocks, never two of a kind side by side.
  if (!INSIDE[t.block]) return;
  const spots: Spot[][] = KEPT.map(() => []);
  let last = 0;
  for (const k of [0, 1, 2, 3, 4, 5]) for (const q of two[k]!) {
    if (q.y < -1 || chance.next() > 0.16) continue;
    last = (last + 1 + chance.below(KEPT.length - 1)) % KEPT.length;
    spots[last]!.push({ x: q.x + 0.55 + chance.next() * 0.9, y: q.y + 0.38 + chance.next() * 0.24, z: FRONT - 0.34, roll: (chance.next() - 0.5) * 1.6, pitch: (chance.next() - 0.5) * 0.4, s: 0.8 + chance.next() * 0.5 });
  } // prettier-ignore
  for (const [i, what] of KEPT.entries()) {
    const m = new Model();
    kept(m, s, what);
    kit.copies(m, spots[i]!, false);
  }
}
/** Along the edge of everything under the open sky runs a low wall of arches. */
function edges(b: Builder): void {
  const { hall, m, s, t, chance } = b;
  for (let y = 0; y < hall.h - 1; y++)
    for (let x = 0; x < hall.w; x++) {
      const free = (i: number): boolean => at(hall, i, y) !== 0 && [1, 2, 3].every((k) => at(hall, i, y + k) === 0); // prettier-ignore
      if (!free(x)) continue;
      const x0 = x;
      while (x + 1 < hall.w && free(x + 1)) x++;
      if (x + 1 - x0 >= 3)
        parapet(m, s, s[t.other], chance, x0 + 0.1, x + 0.9, y + 1, DEPTH + 0.35);
    }
}
/** What passes close to the eye: out of focus, dark, and nowhere wide enough to hide anybody. */
function foreground(b: Builder): void {
  const { hall, s, t, chance } = b;
  const m = new Model();
  const z = 4.6;
  for (let x = 7 + chance.next() * 4, i = 0; x < hall.w - 3; x += 14 + chance.next() * 5, i++) {
    if (t.near === "fir") {
      // A bare trunk with boughs under snow.
      m.round(s.woodDark).pipe([[x, -2, z], [x + 0.12, hall.h / 2, z], [x - 0.05, hall.h + 6, z]], 0.075, 7); // prettier-ignore
      for (let y = 3; y < hall.h + 4; y += 1.7 + chance.next()) {
        const [k, l] = [chance.next() < 0.5 ? -1 : 1, 0.7 + chance.next()];
        m.round(s.woodDark).pipe([[x, y, z], [x + k * l * 0.35, y + 0.03, z + 0.1], [x + k * l * 0.7, y - 0.12, z + 0.1], [x + k * l, y - 0.4, z + 0.1]], 0.022, 5); // prettier-ignore
        m.round(s.snow).pipe([[x + k * 0.12, y + 0.05, z], [x + k * l * 0.35, y + 0.07, z + 0.1], [x + k * l * 0.7, y - 0.07, z + 0.1], [x + k * l * 0.94, y - 0.3, z + 0.1]], 0.032, 6); // prettier-ignore
      }
    } else if (t.near === "ice" && i % 2 === 0)
      column(m, s.iceDark, s.iceDark, x, -3, hall.h + 5, z, 0.17, true); // prettier-ignore
    else {
      // A rope or a chain, with lanterns that went out and grew beards.
      m.round(s.iron).pipe(
        [
          [x, -3, z],
          [x, hall.h + 5, z],
        ],
        0.028,
        5,
      );
      for (let y = 4 + chance.next() * 3; y < hall.h + 4; y += 6.5) {
        lathe(
          m.round(s.iron),
          [
            [0, 0.05],
            [0.04, 0.17],
            [0.1, 0.15],
            [0.12, 0.13],
          ],
          8,
          lift(x, y, z),
        );
        lathe(
          m.round(s.iron),
          [
            [0.5, 0.15],
            [0.56, 0.18],
            [0.74, 0.04],
          ],
          8,
          lift(x, y, z),
        );
        lathe(
          m.round(s.iceDark),
          [
            [0.12, 0.12],
            [0.3, 0.14],
            [0.5, 0.12],
          ],
          8,
          lift(x, y, z),
        );
        fringe(m, s.iceDark, chance, x - 0.16, x + 0.16, y + 0.03, z, 0.6, 7);
      }
    }
  }
  b.kit.place(m, false);
}
/** A doorway seen from the side, with light behind it: where one goes on. */
function portal(b: Builder, x: number, y: number, way: number, glow: boolean): void {
  const { m, s } = b;
  const f = m.flat(b.t.air.open ? s.stone : s[b.t.other]);
  for (const z of [-1.75, FRONT - 0.1]) {
    f.box([x, y + 1.35, z], [0.2, 1.35, 0.16], 0.04);
    f.box([x, y + 0.12, z], [0.27, 0.12, 0.22], 0.03);
  }
  f.box([x, y + 2.86, (FRONT - 1.85) / 2], [0.24, 0.18, (FRONT + 1.95) / 2], 0.05);
  m.flat(s.gold).box([x, y + 3.08, (FRONT - 1.85) / 2], [0.12, 0.05, (FRONT + 1.7) / 2], 0.02);
  fringe(m, s.iceBright, b.chance, x - 0.2, x + 0.2, y + 2.7, FRONT - 0.1, 0.4, 6);
  if (!glow) return;
  b.lamp(x + way * 1.2, y + 1.7, 0, [7, 5.2, 2.6], 7, { flicker: 0, always: true });
}

const HALLS: Readonly<Record<HallId, (b: Builder) => void>> = {
  gate(b) {
    const { m, far, s, chance } = b;
    // Night, firs, the palace over all of it.
    ridge(far, s.mountain, -120, 240, -6, -120, 46, 1.2);
    ridge(far, s.mountainDark, -120, 240, -4, -80, 24, 4.4);
    for (let i = 0; i < 26; i++) fir(i % 3 ? far : m, s, chance, -10 + chance.next() * 36, 2.3, -5 - chance.next() * 26, 4 + chance.next() * 6); // prettier-ignore
    for (const [x, z, r, h] of [[42, -26, 3.4, 22], [56, -34, 5, 34], [72, -28, 3.2, 26], [88, -36, 4.4, 30], [100, -26, 3, 20], [30, -30, 2.4, 14]] as const) tower(far, s, s.block, x, 0, z, r, h, r * 3.4); // prettier-ignore
    far.flat(s.block).box([66, 6, -24], [40, 9, 2]);
    drift(m, s.snow, chance, -12, 26, 2.5, -14, -3, 0.9);
    // The gate house itself, with a passage and torches.
    const bays: Bay[] = [30, 38, 46, 54, 62, 70, 78, 88, 98, 106].map((x) => ({ x, y: 4.6, w: 2.6, h: 2.6, top: 1.7 }));
    wall(m, s.stone, 27, 114, 2, 18, -6.5, 1, bays);
    for (const [i, bay] of bays.entries()) {
      tracery(m, s.iron, i % 2 ? s.pane : null, bay, -6.8, 2, 0.06);
      if (i % 2) b.lamp(bay.x + 4, 6, -5.4, WARM, 9);
      torch(b, bay.x + 4, 5, -6.3);
    }
    for (let i = 0; i < 9; i++) cloth(m, i % 2 ? s.velvet : s.bookBlue, s.gold, 34 + i * 8.6, 11.4, -6.1, 1.7, 3.6, 3, 0.7);
    tower(m, s, s.stone, 27.4, 2, -5.2, 2.2, 16, 7);
    barrel(m, s, 50, 3, -4.2);
    barrel(m, s, 51.1, 3, -4.8, 0.9);
    drift(m, s.snow, chance, 28, 112, 2.6, -6.4, -3, 0.5);
    b.lamp(27.6, 6.6, 1.6, WARM, 8);
    torch(b, 27.6, 5.6, 1.35);
  },
  gallery(b) {
    const { m, s, chance, hall } = b;
    const bays = b.bays(7.4, 2.7, 4.6, 4.6, 2.2);
    wall(m, s.block, -9, hall.w + 9, 0, 19, BACK + 1.6, 0.9, bays);
    for (const [i, bay] of bays.entries()) {
      tracery(m, s.iceBright, s.pane, bay, BACK + 1.2, 2);
      const x = bay.x + 3.7;
      portrait(m, s, chance, x, 6.4, BACK + 1.7, 1.7, 2.4);
      if (i % 2 === 0) portrait(m, s, chance, x, 9.8, BACK + 1.7, 1.2, 1.5);
      column(m, s.iceBright, s.gold, x - 1.7, 3, 13, BACK + 2.2, 0.26);
      column(m, s.iceBright, s.gold, x + 1.7, 3, 13, BACK + 2.2, 0.26);
      cloth(m, s.velvet, s.gold, bay.x - 1.75, 11.9, BACK + 1.95, 0.9, 6.6, 3, 0);
      cloth(m, s.velvet, s.gold, bay.x + 1.75, 11.9, BACK + 1.95, 0.9, 6.6, 3, 0);
      if (i % 2) b.lamps.push({ x: x, y: 10.6, z: -5, colour: WARM, range: 10, flicker: 0.05 });
      if (i % 2) chandelier(m, s, chance, x, 10.2, -5, 1, 14);
    }
    // A runner, stiff with frost.
    m.flat(s.velvetDark).box([hall.w / 2, 3.02, -5.2], [hall.w / 2, 0.02, 1.1]);
    m.flat(s.gold).box([hall.w / 2, 3.03, -4.15], [hall.w / 2, 0.02, 0.05]);
  },
  ball(b) {
    const { m, s, chance, hall } = b;
    const bays = b.bays(7.7, 4.2, 3.8, 6, 3.2);
    wall(m, s.block, -9, hall.w + 9, 0, 24, BACK - 1, 1, bays);
    for (const [i, bay] of bays.entries()) {
      tracery(m, s.gold, s.pane, bay, BACK - 1.4, 3, 0.07);
      column(m, s.iceBright, s.gold, bay.x - 3.85, 3, 17, BACK - 0.2, 0.42, true);
      if (i % 2) {
        chandelier(m, s, chance, bay.x, 8.9, -4.8, 1.8, 22);
        b.lamp(bay.x, 9.4, -4.2, [20, 11, 5], 15, { flicker: 0.05 });
      }
    }
    for (let i = 0; i < 8; i++) cloth(m, i % 2 ? s.velvetDark : s.bookBlue, s.gold, 4 + i * 7.7, 16.6, BACK - 0.4, 3.2, 1.6, 3, -0.5);
    // Those who danced when the frost came.
    for (const x of [8, 16.5, 30, 44, 54]) crystals(m, s.iceBright, chance, x, 3, -5.8, 0.55, 6, 0.7);
    m.flat(s.gold).box([hall.w / 2, 14.2, BACK - 0.6], [hall.w / 2 + 9, 0.12, 0.3], 0.05);
  },
  kitchen(b) {
    const { m, s, chance, hall } = b;
    const bays = b.bays(9.2, 5.4, 7, 1.6, 2.6, true);
    wall(m, s.stone, -9, hall.w + 9, 0, 19, -6.4, 1.6, bays);
    m.flat(s.stoneDark).box([hall.w / 2, 9, -8.4], [hall.w / 2 + 9, 9, 0.4]);
    for (const [i, bay] of bays.entries()) {
      const { x } = bay;
      if (i % 2 === 0) {
        // A hearth with its fire.
        m.flat(s.stoneDark).box([x, 7.35, -7.2], [2.2, 0.35, 0.8], 0.06);
        for (let k = 0; k < 5; k++) m.round(s.woodDark).pipe([[x - 1 + k * 0.4, 7.75 + 0.1 * (k % 2), -7.4], [x - 0.6 + k * 0.4, 7.85 + 0.12 * (k % 2), -6.9]], 0.1, 7);
        for (let k = 0; k < 7; k++) lathe(m.round(k % 2 ? s.ember : s.fire), [[0, 0.08], [0.18 + 0.2 * chance.next(), 0.1], [0.6 + 0.4 * chance.next(), 0]], 7, lift(x - 0.9 + k * 0.3, 7.75, -7.15));
        lathe(m.round(s.iron), [[0, 0.3], [0.1, 0.5], [0.45, 0.55], [0.7, 0.46], [0.74, 0.5]], 14, lift(x, 8.75, -7.1));
        m.round(s.iron).pipe([[x, 9.5, -7.1], [x, 12, -7.1]], 0.03, 5);
        b.lamp(x, 8.4, -5.9, FIRE, 13, { always: true, flicker: 0.25 });
      } else {
        m.flat(s.wood).box([x, 8.05, -6.7], [2.3, 0.07, 0.75], 0.02);
        for (const k of [-1, 1]) m.flat(s.wood).box([x + k * 2, 7.5, -6.7], [0.09, 0.5, 0.6], 0.02);
        for (let k = 0; k < 6; k++) {
          const q = x - 1.8 + k * 0.7;
          if (k % 3 === 0) crystals(m, s.iceBright, chance, q, 8.1, -6.6, 0.5, 3, 0.7);
          else lathe(m.round(k % 2 ? s.copper : s.linen), [[0, 0.1], [0.05, 0.2], [0.3, 0.17], [0.4, 0.08], [0.45, 0]], 10, lift(q, 8.12, -6.5));
        }
        barrel(m, s, x + 3.4, 7, -5.4);
      }
      // An oil lamp of copper between two bays.
      m.round(s.iron).pipe([[x + 4.6, 16, -4], [x + 4.6, 11.7, -4]], 0.025, 5);
      lathe(m.round(s.copper), [[0, 0.02], [0.02, 0.42], [0.14, 0.3], [0.32, 0.07], [0.4, 0]], 16, lift(x + 4.6, 11.4, -4));
      lathe(m.round(s.emberSoft), [[-0.12, 0], [-0.06, 0.09], [0.02, 0.08], [0.05, 0]], 10, lift(x + 4.6, 11.4, -4));
      b.lamp(x + 4.6, 11.0, -3.6, [30, 16, 6.5], 15, { always: true, flicker: 0.05 });
      const shelfY = 12.2;
      m.flat(s.wood).box([x + 4.6, shelfY, -6.1], [1.7, 0.05, 0.3], 0.01);
      for (let k = 0; k < 6; k++) pan(m, s, x + 3.2 + k * 0.56, shelfY - 0.1, -5.95, 0.2 + 0.1 * chance.next(), k % 3 === 1);
      // Hams and sausages from the vault.
      for (let k = 0; k < 3; k++) {
        const q = x - 1.6 + k * 1.5;
        m.round(s.iron).pipe([[q, 15, -4.6], [q, 13.4, -4.6]], 0.02, 4);
        lathe(m.round(s.bookBrown), [[-0.75, 0.05], [-0.55, 0.2], [-0.25, 0.23], [0, 0.07], [0.05, 0]], 10, lift(q, 13.4, -4.6));
      }
    }
  },
  organ(b) {
    const { m, s, chance, hall } = b;
    m.flat(s.blockDeep).box([hall.w / 2, 15, BACK - 1.4], [hall.w / 2 + 9, 18, 0.5]);
    // Pipes from the floor to the roof, in towers.
    for (let x = -4; x < hall.w + 5; x += 0.62) {
      const t = (x + 4) / 11.5;
      const tent = Math.abs((t % 1) * 2 - 1);
      const h = 8 + 15 * (1 - tent) + 2 * sin(x * 0.4);
      const r = 0.2 + 0.09 * (1 - tent);
      const z = BACK + 0.5 - tent * 0.7;
      const y = 5 + 1.6 * tent;
      const mat = floor(t) % 2 ? s.iceBright : s.ice;
      lathe(m.round(mat), [[0, 0.05], [0.7, r], [h, r], [h + 0.02, r * 0.8]], 10, lift(x, y, z));
      lathe(m.round(s.gold), [[0.95, r + 0.015], [1.0, r + 0.03], [1.05, r + 0.015]], 10, lift(x, y, z));
      m.flat(s.guardDark).box([x, y + 1.35, z + r - 0.02], [r * 0.55, 0.12, 0.05], 0.02);
      lathe(m.round(s.gold), [[h - 0.12, r + 0.01], [h, r + 0.05], [h + 0.05, r]], 10, lift(x, y, z));
    }
    m.flat(s.woodDark).box([hall.w / 2, 4.1, BACK + 0.6], [hall.w / 2 + 8, 1.1, 0.8], 0.08);
    m.flat(s.gold).box([hall.w / 2, 5.25, BACK + 0.8], [hall.w / 2 + 8, 0.08, 0.7], 0.03);
    for (let x = -4; x < hall.w + 6; x += 2.6) {
      m.flat(s.wood).box([x, 4.1, BACK + 1.42], [1, 0.72, 0.04], 0.03);
      m.flat(s.gold).box([x + 1.3, 4.1, BACK + 1.42], [0.05, 1, 0.05], 0.02);
      lathe(m.round(s.gold), [[0, 0.22], [0.04, 0.2], [0.06, 0.05], [0.1, 0]], 10, ([p, y, r]) => [x + p, 4.1 + r, BACK + 1.46 + y]);
    }
    // The case below the pipes: arches with a light behind each.
    const arches = b.bays(5.2, 2.6, 5.4, 1.3, 1.1);
    wall(m, s.block, -9, hall.w + 9, 5.2, 8.6, BACK + 1.7, 0.3, arches);
    m.flat(s.gold).box([hall.w / 2, 8.66, BACK + 1.6], [hall.w / 2 + 9, 0.08, 0.24], 0.03);
    for (const [i, bay] of arches.entries()) {
      tracery(m, s.gold, i % 3 ? s.pane : s.glassRose, bay, BACK + 1.5, 2, 0.05);
      column(m, s.iceBright, s.gold, bay.x + 2.6, 3, 8.6, BACK + 2.1, 0.2, true);
      if (i % 2 === 0) b.lamp(bay.x, 6.6, BACK + 0.9, i % 4 ? [3, 9, 8] : [14, 6, 3], 8, { always: true });
    }
    // Its table, with four rows of keys.
    const q = 50 + hall.shift;
    m.flat(s.woodDark).box([q, 4, -5.4], [1.8, 1, 0.8], 0.06);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 24; k++) m.flat(k % 7 === 1 || k % 7 === 4 ? s.woodDark : s.ivory).box([q - 1.5 + k * 0.13, 5.05 + r * 0.14, -4.9 - r * 0.26], [0.058, 0.03, 0.13]);
    for (const y of [9, 15, 21]) for (let x = 8; x < hall.w - 8; x += 14) {
      b.lamp(x + (y % 4) * 2, y + 1.5, -4.2, y === 15 ? COLD : WARM, 10);
      candle(m, s, x + (y % 4) * 2, y, -4.3, 1.2);
      candle(m, s, x + 0.3 + (y % 4) * 2, y, -4.1, 0.9);
    }
    for (let i = 0; i < hall.w / 13; i++) crystals(m, s.ice, chance, 4 + i * 13, 3, -6, 2.4, 6, 0.7);
  },
  library(b) {
    const { m, s, chance, hall } = b;
    m.flat(s.woodDark).box([hall.w / 2, 10, BACK + 0.6], [hall.w / 2 + 9, 11, 0.3]);
    const step = 5.2;
    for (let x = 1; x < hall.w + 4; x += step) {
      const i = Math.round(x / step);
      if (i % 4 === 2) {
        // Between the shelves a round window, half full of snow.
        const bay = { x, y: 8.4, w: 3, h: 1.6, top: 1.5, round: true };
        m.flat(s.pearl).box([x, 9.1, BACK + 0.95], [1.45, 0.75, 0.02]);
        lathe(m.round(s.pearl), [[-0.02, 1.45], [0.02, 1.45], [0.03, 0]], 26, ([p, q, r]) => [x + p, 9.95 + r, BACK + 0.95 + q]);
        tracery(m, s.gold, null, bay, BACK + 1.1, 3, 0.07);
        shelf(m, s, chance, x, 3, BACK + 1.6, step - 0.6, 4.6);
        b.lamp(x, 9.6, BACK + 2.6, COLD, 11, { flicker: 0, always: true });
      } else shelf(m, s, chance, x, 3, BACK + 1.6, step - 0.4, 14);
      if (i % 3 === 0) {
        // Ladders, reading lamps.
        for (const k of [-0.25, 0.25]) m.round(s.wood).pipe([[x + k, 3, -5.4], [x + k, 11, BACK + 1.9]], 0.045, 6);
        for (let r = 0; r < 14; r++) m.round(s.wood).pipe([[x - 0.25, 3.4 + r * 0.55, -5.55 - r * 0.115], [x + 0.25, 3.4 + r * 0.55, -5.55 - r * 0.115]], 0.028, 5);
      }
      if (i % 3 === 1) {
        lathe(m.round(s.gold), [[0, 0.3], [0.06, 0.28], [0.1, 0.05], [1.2, 0.04], [1.25, 0]], 12, lift(x, 3, -4.6));
        lathe(m.round(s.bookGreen), [[1.2, 0.34], [1.45, 0.2], [1.52, 0]], 14, lift(x, 3, -4.6));
        b.lamp(x, 4.1, -4.2, [6, 6.2, 2.4], 7, { flicker: 0.03 });
      }
      drift(m, s.snow, chance, x - 2.6, x + 2.6, 3, BACK + 1.8, -3.2 - chance.next() * 2, 0.5 + chance.next() * 1.5);
    }
    // Books that fell, stacked.
    for (let i = 0; i < 30; i++) {
      const [x, z] = [chance.next() * hall.w, -3.4 - chance.next() * 1.4];
      for (let k = 0; k < 1 + chance.below(5); k++) m.flat([s.velvet, s.bookBlue, s.bookGreen, s.bookBrown][chance.below(4)]!).box([x, 3.3 + k * 0.1, z], [0.24, 0.045, 0.17], 0.01, chance.next() * 3);
    }
    globe(b, 70, 3, -5);
  },
  bears(b) {
    const { m, far, s, chance, hall } = b;
    // Rows of seats around the pit, all under snow, and the sky.
    for (let r = 0; r < 6; r++) {
      const z = -5.2 - r * 1.5;
      m.flat(s.rock).box([hall.w / 2, 1 + r * 1.15, z - 0.75], [hall.w / 2 + 12, 3.4, 0.75]);
      m.flat(s.snow).box([hall.w / 2, 4.44 + r * 1.15, z - 0.7], [hall.w / 2 + 12, 0.06, 0.72], 0.04);
    }
    for (let i = 0; i < hall.w / 11.4; i++) {
      const x = 4 + i * 11.4;
      column(m, s.rock, s.stoneDark, x, 1.6, 15, -5, 0.5);
      cloth(m, i % 2 ? s.velvet : s.velvetDark, s.gold, x + 5.6, 14.2, -4.9, 2.2, 5, 3, 0.9);
      if (i % 2) {
        b.lamp(x, 9.4, -4, WARM, 11);
        torch(b, x, 8.6, -4.5);
      }
    }
    m.flat(s.rock).box([hall.w / 2, 15.6, -5], [hall.w / 2 + 9, 0.6, 0.7], 0.06);
    // Two bears of stone keep watch over a third.
    for (const x of [27, 72]) statueBear(m, s.iceBright, x, x < 50 ? 1.7 : 9, -4.1, x < 50 ? 1.5 : 1.1);
    for (let i = 0; i < 10; i++) crystals(m, i % 2 ? s.ice : s.iceDark, chance, 11 + i * 4, 1.8, -3.6 - chance.next(), 1.6, 5, 0.8);
    ridge(far, s.mountain, -120, 220, 6, -90, 34, 2.6);
  },
  aqueduct(b) {
    const { m, far, s, chance, hall } = b;
    ridge(far, s.mountain, -160, 280, -14, -150, 62, 3.3);
    ridge(far, s.mountain, -160, 280, -14, -100, 36, 0.4);
    ridge(far, s.mountainDark, -160, 280, -16, -64, 20, 5.2);
    // More of the same water-bridge crosses behind, two storeys of arches.
    for (const [z, y, k] of [[-17, -2, 1], [-30, 3, 1.4]] as const) {
      const bays: Bay[] = Array.from({ length: 33 }, (_, i) => ({ x: -28 + i * 7 * k, y: -20, w: 5 * k, h: 16, top: 3 * k, round: true }));
      wall(k === 1 ? m : far, k === 1 ? s.block : s.blockDeep, -34, 202 * k, -20, y + 3, z, 2, bays);
      (k === 1 ? m : far).flat(s.snow).box([84, y + 3.05, z - 1], [120, 0.12, 1.2]);
      fringe(k === 1 ? m : far, s.iceBright, chance, -20, 196, y + 2.9, z + 0.1, 1.6, 0.6);
    }
    for (let i = 0; i < 56; i++) fir(far, s, chance, -20 + chance.next() * 215, -15 - chance.next() * 2, -24 - chance.next() * 34, 6 + chance.next() * 6);
    far.flat(s.snow).box([50, -17, -60], [180, 0.5, 60]);
    // Arches that carry the channel itself.
    const own: Bay[] = [];
    for (let x = 13.5; x < hall.w; x += 17) own.push({ x, y: -20, w: 10, h: 20, top: 5, round: true });
    for (const [x, z] of [[17, -2], [61, -3]] as const) tower(far, s, s.block, x + 20, -8, z - 44, 3, 26, 11);
    for (let i = 0; i < hall.w / 18 - 0.5; i++) {
      const x = 8 + i * 18;
      lathe(m.round(s.stone), [[0, 0.24], [0.2, 0.16], [2.4, 0.12], [2.5, 0.2], [2.6, 0]], 10, lift(x, 8, -2.4));
      m.flat(s.emberSoft).box([x, 10.85, -2.4], [0.12, 0.18, 0.12], 0.02);
      m.flat(s.iron).box([x, 11.1, -2.4], [0.2, 0.05, 0.2], 0.02);
      b.lamp(x, 10.8, -1.9, WARM, 9);
    }
  },
  garden(b) {
    const { m, far, s, chance, hall } = b;
    ridge(far, s.mountain, -120, 240, -2, -110, 40, 2.2);
    // Ribs of iron and panes over everything.
    for (let x = 0; x <= hall.w; x += 6) {
      m.round(s.iron).pipe([[x, 3, BACK - 1], [x, 12, BACK - 1], [x, 16.5, BACK + 1.6], [x, 18.6, -3]], 0.1, 6);
      if (x < hall.w) for (const y of [5.6, 8.6, 11.6]) m.round(s.iron).pipe([[x, y, BACK - 1], [x + 6, y, BACK - 1]], 0.05, 5);
      m.flat(s.pane).box([x + 3, 7.5, BACK - 1], [2.95, 4.5, 0.01]);
    }
    m.round(s.iron).pipe([[-6, 12, BACK - 1], [hall.w + 6, 12, BACK - 1]], 0.09, 6);
    for (let i = 0; i < hall.w / 4.7 - 0.5; i++) {
      const [x, z] = [2 + i * 4.7 + chance.next() * 2, -4.4 - chance.next() * 3.6];
      if (i % 3 === 2) fir(m, s, chance, x, 3, z, 3 + chance.next() * 2);
      else glassTree(m, s, chance, x, 3, z, 5 + chance.next() * 3.4, i % 2 ? s.ember : s.pearl);
    }
    for (let i = 0; i < 26; i++) crystals(m, i % 3 ? s.leaf : s.iceBright, chance, chance.next() * hall.w, 3, -3.4 - chance.next(), 0.7, 5, 1);
    for (let i = 0; i < hall.w / 14.6 - 0.5; i++) {
      const x = 9 + i * 14.6;
      m.round(s.iron).pipe([[x, 3, -3.5], [x, 5.6, -3.5], [x + 0.4, 6, -3.5], [x + 0.8, 5.7, -3.5]], 0.04, 6);
      lathe(m.round(s.emberSoft), [[-0.16, 0], [-0.1, 0.1], [0.06, 0.12], [0.14, 0]], 10, lift(x + 0.8, 5.5, -3.5));
      b.lamp(x + 0.8, 5.4, -3.1, i % 2 ? WARM : [3, 7, 5], 8);
    }
    drift(m, s.snow, chance, 0, hall.w, 2.9, BACK, -3, 0.6);
  },
  clock(b) {
    const { m, s, chance, hall } = b;
    const o = hall.shift;
    m.flat(s.stoneDark).box([o / 2 - 1, 14, BACK - 3], [o / 2 + 8, 17, 0.5]);
    m.flat(s.stoneDark).box([hall.w + 1, 14, BACK - 3], [9, 17, 0.5]);
    // The dial from behind, daylight through milky glass.
    const [cx, cy, r] = [o + 30, 13, 11.5];
    const face = Array.from({ length: 41 }, (_, i): V3 => [cx + sin((i / 40) * TAU) * r, cy + cos((i / 40) * TAU) * r, BACK - 2.6]);
    m.flat(s.dial).grid([face.toReversed(), face.map((): V3 => [cx, cy, BACK - 2.6])]);
    m.round(s.iron).pipe(face.map(([x, y, z]): V3 => [x, y, z + 0.1]), 0.3, 8);
    m.round(s.iron).pipe(face.map(([x, y, z]): V3 => [cx + (x - cx) * 0.78, cy + (y - cy) * 0.78, z + 0.1]), 0.09, 6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      m.round(s.iron).pipe([[cx + sin(a) * r * 0.8, cy + cos(a) * r * 0.8, BACK - 2.4], [cx + sin(a) * r * 0.97, cy + cos(a) * r * 0.97, BACK - 2.4]], i % 3 ? 0.13 : 0.26, 6);
    }
    for (const k of [-1, 1]) m.flat(s.stoneDark).box([cx + k * 19, 14, BACK - 3], [7.4, 17, 0.6]);
    for (const [x, y, z, q, teeth, speed] of [[12, 9, -6.5, 3.2, 26, 0.05], [17.2, 6.4, -6.2, 2, 16, -0.08], [46, 11, -6.4, 3.8, 32, -0.035], [40.4, 14.6, -6.1, 2.2, 18, 0.061], [48, 20, -6.8, 2.6, 20, 0.05], [9, 19, -6.4, 2.7, 22, -0.05], [14, 23.6, -6.2, 1.8, 14, 0.077], [35, 5, -7, 2.6, 22, 0.05], [30, 13, -9.6, 1.4, 12, 0.02]] as const) {
      const g = new Model();
      gear(g, chance.next() < 0.6 ? s.gold : s.copper, s.iron, q, teeth, q > 2.4 ? 6 : 5);
      b.turning(g, o + x, y, z, speed);
    }
    // Its hands tell the hour that the palace has, readable from inside.
    for (const [hour, long, wide] of [[1, 9.6, 0.3], [1 / 12, 6.2, 0.44]] as const) {
      const g = new Model();
      g.flat(s.iron).prism([[-wide * 0.6, -1.6], [wide * 0.6, -1.6], [wide, long * 0.72], [0, long], [-wide, long * 0.72]], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.05);
      b.wheels.push({ slot: b.kit.mover(g), x: cx, y: cy, z: BACK - 2.3, speed: 0, hour });
    }
    lathe(m.round(s.gold), [[-0.1, 0.8], [0.1, 0.8], [0.2, 0]], 18, ([x, y, z]) => [cx + x, cy + z, BACK - 2.2 + y]);
    const pend = new Model();
    pend.round(s.gold).pipe([[0, 0, 0], [0, -9, 0]], 0.07, 6);
    lathe(pend.round(s.gold), [[-0.14, 0], [-0.1, 0.9], [0.1, 0.9], [0.14, 0]], 22, ([x, y, z]) => [x, -9 + z, y]);
    b.turning(pend, o + 26, 24, -7.6, 0.25, 0.22);
    for (const [dx, y] of [[6, 5.6], [22, 6.4], [40, 5.8], [18, 17], [44, 18], [30, 22.6]] as const) {
      const x = o + dx;
      b.lamp(x, y, -4, WARM, 10);
      candle(m, s, x, y - 0.6, -4, 0.4);
      m.round(s.iron).pipe([[x, y - 0.6, -4], [x, y - 1, -4.2], [x, y - 1, -5]], 0.04, 5);
    }
    for (const x of [4, 20, 38, 56]) m.flat(s.woodDark).box([o + x, 14, -5], [0.28, 15, 0.28], 0.04);
  },
  roofs(b) {
    const { m, far, s, chance, hall } = b;
    ridge(far, s.mountain, -160, 280, -30, -150, 66, 5.1);
    ridge(far, s.mountainDark, -160, 280, -30, -100, 36, 2.4);
    for (const [x, z, r, h] of [[6, -14, 2.6, 22], [24, -20, 3.6, 30], [44, -13, 2.2, 21], [58, -24, 4.6, 36], [78, -15, 2.8, 26], [96, -20, 3.4, 33], [112, -13, 2.4, 24]] as const) tower(x % 4 ? far : m, s, s.block, x, -12, z, r, h, r * 3.2);
    // Steep roofs behind the ridge one walks on.
    for (let i = 0; i < hall.w / 14; i++) {
      const x = -4 + i * 14;
      const y = 3 + 3 * sin(i * 2.1);
      m.flat(i % 2 ? s.roof : s.snow).prism([[x - 7, y - 6, 0], [x + 7, y - 6, 0], [x, y + 3.6, 0]].map(([a, c]): [number, number] => [a!, c!]), [0, 0, -7.4], [1, 0, 0], [0, 1, 0], 2.8);
      lathe(m.round(s.gold), [[0, 0.1], [0.5, 0.05], [0.7, 0.16], [0.86, 0.05], [1.6, 0]], 8, lift(x, y + 3.5, -4.4));
    }
    for (const x of [15.5, 48, 57, 74, 98]) {
      const y = [8, 11, 10, 11, 13][[15.5, 48, 57, 74, 98].indexOf(x)]!;
      m.flat(s.stone).box([x, y + 0.9, -2.2], [0.55, 1, 0.5], 0.05);
      m.flat(s.snow).box([x, y + 1.95, -2.2], [0.65, 0.12, 0.6], 0.06);
    }
    for (const x of [12, 35, 64, 100]) {
      const y = x === 12 ? 8 : x === 35 ? 9 : x === 64 ? 10 : 13;
      m.round(s.iron).pipe([[x, y, -2], [x, y + 3.4, -2]], 0.05, 6);
      m.flat(s.gold).box([x + 0.5, y + 3.2, -2], [0.45, 0.2, 0.02], 0);
    }
    far.flat(s.snow).box([hall.w / 2, -24, -60], [180, 0.5, 60]);
    for (let i = 0; i < 42; i++) fir(far, s, chance, -20 + chance.next() * 215, -23, -30 - chance.next() * 30, 6 + chance.next() * 6);
  },
  tower(b) {
    const { m, far, s, chance, hall } = b;
    ridge(far, s.mountain, -160, 200, -30, -150, 66, 4.1);
    ridge(far, s.mountainDark, -160, 200, -30, -100, 36, 1.4);
    // A round tower of which the front has gone: its wall behind, windows on the way up.
    for (let y = 0; y < hall.h; y += 12) {
      const bays: Bay[] = [6, 12, 18].map((x, i) => ({ x, y: y + 3 + ((i + y / 12) % 2) * 3, w: 2, h: 2.6, top: 1.6 }));
      wall(m, s.block, 0, hall.w, y, min(hall.h, y + 12), -4.6, 0.8, bays);
      for (const bay of bays) if (bay.y + 4.2 < hall.h) tracery(m, s.gold, s.pane, bay, -4.9, 1, 0.06);
      for (const x of [3, 21]) {
        torch(b, x, y + 5, -4.3);
        b.lamp(x, y + 5.8, -3.6, WARM, 10);
      }
      cloth(m, (y / 12) % 2 ? s.velvet : s.bookBlue, s.gold, 9, y + 10.6, -4.3, 1.4, 4.4, 3, 0.6);
      cloth(m, (y / 12) % 2 ? s.bookBlue : s.velvet, s.gold, 15, y + 10.6, -4.3, 1.4, 4.4, 3, 0.6);
    }
    for (const k of [0, hall.w]) for (let y = 0; y < hall.h; y += 6) column(m, s.blockDeep, s.gold, k, y, y + 6, -4, 0.7);
    for (const [x, z, r, h] of [[-14, -22, 3, 30], [40, -26, 3.8, 44], [56, -20, 2.4, 26], [-30, -34, 4, 52]] as const) tower(far, s, s.block, x, -8, z, r, h, r * 3.2);
    void chance;
  },
  lesson(b) {
    const { m, far, s, chance, hall } = b;
    ridge(far, s.mountain, -120, 200, -6, -110, 44, 2.2);
    for (let i = 0; i < 34; i++) fir(i % 2 ? far : m, s, chance, -8 + chance.next() * 88, 2.3, -5.5 - chance.next() * 22, 4 + chance.next() * 6);
    for (const [x, z, r, h] of [[20, -40, 4, 26], [34, -46, 6, 40], [50, -40, 3.6, 30]] as const) tower(far, s, s.block, x, 0, z, r, h, r * 3.4);
    // The glass-blower's own house, with a light in it.
    m.flat(s.wood).box([5, 4.6, -5.4], [3.2, 2, 1.6], 0.06);
    m.flat(s.snow).prism([[1.2, 6.5], [8.8, 6.5], [5, 9.4]], [0, 0, -5.4], [1, 0, 0], [0, 1, 0], 2.1);
    for (const x of [3.4, 6.4]) m.flat(s.emberSoft).box([x, 4.9, -3.78], [0.42, 0.5, 0.02]);
    m.flat(s.stone).box([7.4, 8.6, -5.4], [0.4, 1.4, 0.4], 0.05);
    b.lamp(5, 5, -2.6, WARM, 9);
    for (let i = 0; i < 6; i++) {
      const x = 14 + i * 11;
      m.round(s.iron).pipe([[x, 3, -3.6], [x, 5.8, -3.6], [x + 0.5, 6.1, -3.6]], 0.05, 6);
      m.flat(s.emberSoft).box([x + 0.5, 5.7, -3.6], [0.12, 0.18, 0.12], 0.02);
      b.lamp(x + 0.5, 5.6, -3.1, WARM, 8);
    }
    drift(m, s.snow, chance, -9, hall.w + 9, 2.7, -14, -3, 0.8);
  },
  heart(b) {
    const { m, s, chance, hall } = b;
    m.flat(s.iceDark).box([hall.w / 2, 11, BACK - 2.5], [hall.w / 2 + 9, 14, 0.5]);
    // Everything points at one place.
    const o = hall.shift;
    for (let i = 0; i < 54; i++) {
      const a = chance.next() * TAU;
      const r = 5.5 + chance.next() * 12;
      const x = o + 56 + cos(a) * r * 1.5;
      const y = 9 + sin(a) * r;
      if (y < 3 || x > hall.w + 6 || x < o) continue;
      const long = 2 + chance.next() * 3.4;
      const w = 0.24 + 0.2 * chance.next();
      const z = BACK + 0.6 + chance.next() * 2;
      const [dx, dy] = [-cos(a), -sin(a) * 0.8];
      const rows = [[0, w], [long * 0.75, w * 0.8], [long, 0.01]].map(([t, q]) => Array.from({ length: 6 }, (_, k): V3 => {
        const p = -(k / 6) * TAU;
        return [x + dx * t! - dy * cos(p) * q!, y + dy * t! + dx * cos(p) * q!, z + sin(p) * q!];
      }));
      m.flat(i % 3 ? s.ice : s.iceBright).grid(rows, true);
    }
    for (let i = 0; i < 16; i++) crystals(m, i % 2 ? s.ice : s.iceDark, chance, o + chance.next() * (hall.w - o), 3, -4.5 - chance.next() * 3, 3.4, 7, 0.8);
    for (let i = 0; i < 6; i++) column(m, s.iceDark, s.ice, o + 4 + i * 11.5, 3, 24, BACK + 0.4, 0.8, true);
    b.lamp(o + 57, 9.5, -2.4, [6, 14, 24], 20, { flicker: 0.02, always: true });
    b.lamp(o + 57, 7, 2.6, [2, 5, 8], 9, { flicker: 0.02, always: true });
    for (const [x, c] of [[9, [7, 3, 9]], [24, [2, 9, 6]], [36, [8, 3, 5]], [47, [2, 8, 8]]] as const) b.lamp(o + x, 7, -5, c, 13, { flicker: 0, always: true });
    // Behind it all a round window, petal by petal in another colour.
    const [wx, wy, wz] = [o + 53.4, 12.2, BACK - 1.6];
    const spoke = (a: number, r: number, z = wz): V3 => [wx + sin(a) * r, wy + cos(a) * r, z];
    for (const [r0, r1, n, mats] of [[0.9, 2.7, 8, [s.paneGold, s.paneRose]], [2.95, 5.1, 16, [s.paneViolet, s.paneRose, s.paneGreen, s.paneRose]], [5.35, 6.5, 24, [s.paneGold, s.paneViolet, s.paneViolet]]] as const) {
      for (let i = 0; i < n; i++) {
        const [a, w] = [(i / n) * TAU, (0.88 * PI) / n];
        m.flat(mats[i % mats.length]!).face([spoke(a - w, r0), spoke(a - w, r1 - 0.24 * (r1 - r0)), spoke(a - w * 0.55, r1 - 0.07 * (r1 - r0)), spoke(a, r1), spoke(a + w * 0.55, r1 - 0.07 * (r1 - r0)), spoke(a + w, r1 - 0.24 * (r1 - r0)), spoke(a + w, r0)], [0, 0, 1]);
        m.round(s.iceBright).pipe([spoke(a + w * 1.13, r0, wz + 0.05), spoke(a + w * 1.13, r1, wz + 0.05)], 0.07, 5);
      }
      m.round(s.gold).pipe(Array.from({ length: 49 }, (_, i) => spoke((i / 48) * TAU, r1 + 0.12, wz + 0.08)), 0.09, 6);
    }
    lathe(m.round(s.pearl), [[0, 0.7], [0.12, 0.6], [0.2, 0]], 18, ([x, y, z]) => [wx + x, wy + z, wz + y]);
    b.lamp(wx, wy - 2, -5.2, [15, 6, 9], 16, { flicker: 0, always: true });
    b.lamp(o + 56.2, 8.8, 1.6, [6, 3.6, 2], 4.5, { flicker: 0.02, always: true });
    // A seat that nobody ever left first.
    const seat = o + 49.5;
    const z = -2.2;
    for (const [dx, dz] of [[-0.42, 0.4], [0.42, 0.4], [-0.42, -0.36], [0.42, -0.36]] as const) lathe(m.round(s.gold), [[0, 0.07], [0.08, 0.05], [0.3, 0.035], [0.44, 0.06], [0.5, 0.06]], 8, lift(seat + dx, 6, z + dz));
    m.flat(s.gold).box([seat, 6.54, z], [0.52, 0.06, 0.48], 0.03);
    m.flat(s.hostCoat).box([seat, 6.62, z + 0.03], [0.46, 0.05, 0.42], 0.05);
    m.flat(s.gold).box([seat, 7.55, z - 0.42], [0.5, 1, 0.06], 0.03);
    m.flat(s.hostCoat).box([seat, 7.5, z - 0.35], [0.4, 0.84, 0.05], 0.04);
    for (const k of [-1, 1]) {
      m.flat(s.gold).box([seat + 0.48 * k, 7, z], [0.045, 0.04, 0.44], 0.02);
      m.flat(s.gold).box([seat + 0.48 * k, 6.78, z + 0.36], [0.035, 0.22, 0.035], 0.01);
    }
    for (let k = -2; k <= 2; k++) lathe(m.flat(s.iceBright), [[0, 0.075], [0.3 + 0.24 * (2 - Math.abs(k)), 0.05], [0.62 + 0.36 * (2 - Math.abs(k)), 0]], 6, lift(seat + k * 0.2, 8.5, z - 0.42));
  },
}; // prettier-ignore

function torch(b: Builder, x: number, y: number, z: number): void {
  const { m, s } = b;
  m.round(s.iron).pipe(
    [
      [x, y - 0.5, z - 0.2],
      [x, y - 0.35, z],
      [x, y, z],
    ],
    0.035,
    5,
  );
  lathe(
    m.round(s.iron),
    [
      [0, 0.05],
      [0.16, 0.12],
      [0.18, 0.1],
    ],
    8,
    lift(x, y, z),
  );
  lathe(
    m.round(s.flame),
    [
      [0.14, 0],
      [0.24, 0.085],
      [0.38, 0.06],
      [0.6, 0],
    ],
    8,
    lift(x, y, z),
  );
}
function globe(b: Builder, x: number, y: number, z: number): void {
  const { m, s } = b;
  const r = 0.9;
  lathe(m.round(s.bookBlue), Array.from({ length: 11 }, (_, i) => [1.7 - cos((i / 10) * PI) * r, sin((i / 10) * PI) * r] as const), 20, lift(x, y, z)); // prettier-ignore
  m.round(s.gold).pipe(Array.from({ length: 21 }, (_, i): V3 => [x + sin((i / 20) * TAU) * r * 1.12, y + 1.7 + cos((i / 20) * TAU) * r * 1.12, z]), 0.035, 6); // prettier-ignore
  lathe(
    m.round(s.wood),
    [
      [0, 0.5],
      [0.1, 0.45],
      [0.2, 0.1],
      [0.6, 0.09],
      [0.62, 0],
    ],
    12,
    lift(x, y, z),
  );
}
export function statueBear(
  m: Model,
  mat: MaterialId,
  x: number,
  y: number,
  z: number,
  k: number,
): void {
  // prettier-ignore
  const r = m.round(mat);
  const p = lift(x, y, z, k);
  lathe(
    r,
    [
      [0, 0.5],
      [0.5, 0.62],
      [1.3, 0.55],
      [1.9, 0.42],
      [2.2, 0.25],
      [2.3, 0],
    ],
    14,
    p,
  );
  lathe(r, [[2.05, 0.1], [2.2, 0.27], [2.45, 0.3], [2.7, 0.2], [2.78, 0]], 12, ([a, b, c]) => p([a, b, c + 0.1])); // prettier-ignore
  lathe(
    r,
    [
      [0, 0.14],
      [0.3, 0.12],
      [0.36, 0],
    ],
    10,
    ([a, b, c]) => p([a, 2.4 + c, 0.3 + b]),
  );
  for (const e of [-1, 1]) {
    lathe(
      r,
      [
        [0, 0.09],
        [0.12, 0.07],
        [0.14, 0],
      ],
      8,
      ([a, b, c]) => p([a + e * 0.2, 2.68 + b, c + 0.05]),
    );
    r.pipe(
      [p([e * 0.45, 1.7, 0.1]), p([e * 0.55, 1.2, 0.42]), p([e * 0.4, 0.8, 0.62])],
      0.17 * k,
      9,
    );
    lathe(
      r,
      [
        [0, 0.24],
        [0.2, 0.26],
        [0.5, 0.16],
      ],
      10,
      ([a, b, c]) => p([a + e * 0.45, b, c + 0.4]),
    );
  }
}

export function* buildSet(kit: Kit, s: Stuff, hall: Hall): Generator<void, Built> {
  const t = THEMES[hall.id];
  const b = new Builder(kit, s, hall, t);
  for (const _ of masonry(b)) yield;
  // The room behind.
  if (t.base > -10) {
    b.m.flat(s[t.room]).box([hall.w / 2, t.base - 4, (DEPTH + BACK - 4) / 2], [hall.w / 2 + 10, 4, (DEPTH - BACK + 4) / 2]); // prettier-ignore
  }
  yield;
  HALLS[hall.id](b);
  yield;
  // The second half; where that lies in front, the first begins at `shift`.
  WINGSET[hall.id]?.(b, hall.seam);
  yield;
  if (t.air.open) edges(b);
  foreground(b);
  yield;
  // Where one came in, and where it goes on.
  const { start } = hall;
  if (start.x < 5) portal(b, 0.2, start.y, -1, false);
  for (const e of hall.things)
    if (e.spec.kind === "exit")
      portal(b, e.spec.way > 0 ? e.x + e.w - 0.1 : e.x + 0.1, e.y, e.spec.way, true);
  kit.place(b.m);
  yield;
  kit.place(b.far, false);
  yield;
  return {
    lamps: b.lamps,
    drips: b.drips,
    wheels: b.wheels,
    air: t.air,
    mirror: t.mirror ? 3 : null,
  };
}
