/**
 * An island as text: the seed, and what is different from it. What comes back in is read as if a stranger had written it: every number is
 * looked at, and whatever makes no sense is left out.
 */
import { B, type Item, ITEMS, KINDS, MOST, T, type Tool, TOOLS } from "./blocks";
import type { Land } from "./gen";
import { CELLS, COLUMNS, HIGH, inside, SEA, yOf } from "./grid";
import { CHAPTERS, LETTERS, MARKS, RELICS } from "./story";
import { DAY } from "./tide";
import { type Mode, World } from "./world";

const VERSION = 1;
export const MODES: readonly Mode[] = ["story", "quiet", "daily", "free"];

export interface Kept {
  v: number;
  seed: number;
  mode: Mode;
  day: number;
  hour: number;
  [more: string]: unknown;
}

/** Whole numbers, small ones in one letter. */
export function pack(numbers: readonly number[]): string {
  const bytes: number[] = [];
  for (let n of numbers) {
    n = Math.max(0, Math.floor(n));
    while (n > 127) {
      bytes.push((n & 127) | 128);
      n = Math.floor(n / 128);
    }
    bytes.push(n);
  }
  let text = "";
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.slice(i, i + 4096)); // prettier-ignore
  return btoa(text);
}
export function unpack(text: unknown, most = 2_000_000): number[] {
  if (typeof text !== "string" || text.length > 6_000_000) return [];
  let raw: string;
  try {
    raw = atob(text);
  } catch {
    return [];
  }
  const out: number[] = [];
  let [n, scale] = [0, 1];
  for (let i = 0; i < raw.length && out.length < most; i++) {
    const byte = raw.charCodeAt(i);
    n += (byte & 127) * scale;
    if (byte & 128) {
      scale *= 128;
      if (scale > 2 ** 35) return out;
    } else {
      out.push(n);
      [n, scale] = [0, 1];
    }
  }
  return out;
}
/** Rising numbers with something each, as the steps between them. */
function packPairs(pairs: [number, number][]): string {
  pairs.sort((a, b) => a[0] - b[0]);
  const out: number[] = [];
  let last = 0;
  for (const [at, what] of pairs) {
    out.push(at - last, what);
    last = at;
  }
  return pack(out);
}
function* unpackPairs(text: unknown): Generator<[number, number]> {
  const numbers = unpack(text);
  let at = 0;
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    at += numbers[i]!;
    yield [at, numbers[i + 1]!];
  }
}

export function keep(w: World): string {
  const held: [number, number][] = [];
  if (w.part > 0.5) for (let c = 0; c < COLUMNS; c++) if (w.held[c]) held.push([c, 1]);
  const kept: Kept = {
    v: VERSION,
    seed: w.land.seed,
    mode: w.mode,
    day: w.day,
    hour: w.hour,
    great: w.great,
    chance: w.chance.state,
    at: [w.x, w.y, w.z, w.input.yaw, w.input.pitch].map((n) => Math.round(n * 1000) / 1000),
    hearts: w.hearts,
    bed: w.bed,
    warm: w.warm,
    bag: Object.fromEntries(w.bag),
    tools: [...w.tools],
    holding: w.holding,
    chapter: w.chapter,
    flame: w.flameBurns,
    given: Object.fromEntries(w.given),
    relics: [...w.relics],
    letters: w.letters.size,
    marks: [...w.marks],
    heldNow: w.heldNow,
    heldBest: w.heldBest,
    greatDry: w.greatDry,
    greatFlame: w.greatFlame,
    held: packPairs(held),
    lost: Object.fromEntries(w.lostThings()),
    lostAt: w.lostAt,
    cells: packPairs([...w.origin.keys()].map((c) => [c, w.blocks[c]!])),
    things: packPairs([...w.touched].map((c) => [c, w.thing[c]! * 64 + w.thingAt[c]!])),
    growing: packPairs(w.growing.map((g) => [g.column, g.kind * 4096 + Math.min(4095, g.day)])),
    parts: packPairs([...w.parts.values()].map((p) => [p.cell, p.yaw * 2 + Number(p.on)])),
    pools: packPairs(w.water.pools()),
  };
  return JSON.stringify(kept);
}

const whole = (v: unknown, low: number, high: number, or: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(high, Math.max(low, Math.floor(v))) : or;
const real = (v: unknown, low: number, high: number, or: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : or;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
function goods(v: unknown): Map<Item, number> {
  const out = new Map<Item, number>();
  if (typeof v !== "object" || !v) return out;
  for (const item of ITEMS) {
    const n = whole((v as Record<string, unknown>)[item], 0, MOST, 0);
    if (n > 0) out.set(item, n);
  }
  return out;
}

/** The first look at a text: which seed has to be grown? */
export function peek(text: string | null): Kept | null {
  if (!text) return null;
  try {
    const v = JSON.parse(text) as Kept;
    if (typeof v !== "object" || !v || v.v !== VERSION || !MODES.includes(v.mode)) return null;
    if (!Number.isSafeInteger(v.seed) || v.seed < 0 || v.seed > 0xffffffff) return null;
    v.day = whole(v.day, 1, 100_000, 1);
    v.hour = whole(v.hour, 0, DAY - 1, 0);
    return v;
  } catch {
    return null;
  }
}
/** The world again, on land that was grown from the same seed. */
export function revive(land: Land, v: Kept): World {
  const w = new World(land, v.mode);
  w.day = v.day;
  w.hour = v.hour;
  w.chapter = whole(v.chapter, 0, CHAPTERS.length, 0);
  w.great = whole(v.great, 0, 100_001, 0);
  if (w.great && w.great < w.day) w.great = 0;
  w.tide = w.tideFor(w.day);
  w.bag = goods(v.bag);
  w.tools.clear();
  for (const t of list(v.tools)) if (typeof t === "string" && Object.hasOwn(TOOLS, t)) w.tools.add(t as Tool); // prettier-ignore
  w.given = goods(v.given);
  w.setLost(goods(v.lost));
  w.lostAt = whole(v.lostAt, -1, COLUMNS - 1, -1);
  for (const r of list(v.relics)) if (Number.isInteger(r) && (r as number) >= 0 && (r as number) < RELICS.length) w.relics.add(r as number); // prettier-ignore
  for (let i = whole(v.letters, 0, LETTERS.length, 0) - 1; i >= 0; i--) w.letters.add(i);
  for (const m of list(v.marks)) if (Number.isInteger(m) && MARKS[m as number]) w.marks.add(m as number); // prettier-ignore
  w.heldNow = whole(v.heldNow, 0, COLUMNS, 0);
  w.heldBest = whole(v.heldBest, 0, COLUMNS, 0);
  w.greatDry = whole(v.greatDry, 0, 6, 0);
  w.greatFlame = v.greatFlame === true;
  w.warm = whole(v.warm, 0, 100_000, 0);
  // The tower first: what somebody has changed in it comes after.
  w.restore(w.chapter, v.flame === true);
  for (const [cell, block] of unpackPairs(v.cells)) {
    if (cell >= CELLS || cell % HIGH < 3 || !inside(Math.floor(cell / HIGH))) continue;
    if (
      block !== B.air &&
      (!KINDS[block] || block === B.bedrock || KINDS[block] === KINDS[B.tower])
    )
      continue;
    w.set(cell, block);
  }
  for (const [cell, state] of unpackPairs(v.parts)) {
    const p = w.parts.get(cell);
    if (!p) continue;
    p.on = (state & 1) === 1;
    p.yaw = (state >> 1) % 6;
  }
  for (const [c, packed] of unpackPairs(v.things)) {
    const kind = Math.floor(packed / 64);
    if (c >= COLUMNS || !inside(c) || kind > T.hearth) continue;
    const once = kind === T.relic || kind === T.hearth || kind === T.tidestone;
    if (once && land.thing[c] !== kind) continue;
    w.setThing(c, kind, Math.min(HIGH - 1, packed % 64));
  }
  for (const [c, packed] of unpackPairs(v.growing)) {
    const kind = Math.floor(packed / 4096);
    if (c < COLUMNS && kind > 0 && kind <= T.stones && kind !== T.relic) w.growing.push({ column: c, kind, day: packed % 4096 }); // prettier-ignore
  }
  for (const [c] of unpackPairs(v.held)) if (c < COLUMNS) w.held[c] = 1;
  w.water.pool.fill(0);
  w.water.settle(w.seaLevel());
  w.water.pour(unpackPairs(v.pools));
  if (typeof v.chance === "number" && Number.isFinite(v.chance)) w.chance.state = v.chance >>> 0;
  const bed = whole(v.bed, -1, CELLS - 1, -1);
  w.bed = bed >= 0 && w.blocks[bed] === B.bed ? bed : -1;
  w.holding = ITEMS.includes(v.holding as Item) ? (v.holding as Item) : null;
  w.hearts = whole(v.hearts, 1, w.mostHearts, w.mostHearts);
  w.breath = w.mostBreath;
  const at = list(v.at);
  if (at.length >= 5) {
    w.x = real(at[0], -74, 74, w.x);
    w.y = real(at[1], yOf(3), yOf(HIGH), yOf(SEA));
    w.z = real(at[2], -74, 74, w.z);
    w.input.yaw = real(at[3], -100, 100, 0);
    w.input.pitch = real(at[4], -1.5, 1.5, 0);
  }
  return w;
}
/** Grows the land at once, for tests and programs without a page. */
export function growNow(steps: Generator<void, Land>): Land {
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}
