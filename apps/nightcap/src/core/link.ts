/**
 * Levels that somebody has built, in blocks of four cells. A link holds the whole level behind the #, which browsers send to no server.
 * What comes in was written by a stranger: only what fits exactly is taken.
 */
import { Draft } from "./build";
import type { Level } from "./level";
import { DREAMS, type Dream, M } from "./tuning";

/** Blocks across and up, and cells of one. */
export const WIDE = 32;
export const HIGH = 18;
export const BLOCK = 4;
/** What a block can be; its number goes into the link. */
export const STUFF = ["air", "wall", "snow", "thatch", "water", "board", "glass", "loose"] as const;
export type Stuff = (typeof STUFF)[number];
/** Things, one each a block at most. */
export const THINGS = ["door", "back", "bed", "cat", "bell", "cock"] as const;
export type Thing = (typeof THINGS)[number];
export const LIMIT: Readonly<Record<Thing, number>> = { door: 2, back: 2, bed: 3, cat: 4, bell: 3, cock: 2 }; // prettier-ignore
export interface Built {
  name: string;
  /** `STUFF`, rows from the bottom up. */
  blocks: Uint8Array;
  things: { thing: Thing; x: number; y: number }[];
  stock: Record<Dream, number>;
  /** Sleepers of each door, and steps between two of them. */
  count: number;
  every: number;
  /** Dreams that its builder needed; 0: not yet finished by anybody. */
  par: number;
}
export const EVERY = [16, 32, 48, 64, 96] as const;
export const NAME = 24;
export const MOST_DEEDS = 64;
const VERSION = 1;
const CELLS = (WIDE * HIGH * 3) / 8;
const HEAD = 5 + DREAMS.length;

/** Letters, digits and a few marks; no control characters and nothing that turns the direction of writing. */
export const cleanName = (name: string): string =>
  [...name.normalize("NFC").replaceAll(/[^\p{L}\p{M}\p{N} .,!?'-]/gu, "")].slice(0, NAME).join("").trim(); // prettier-ignore

export function empty(): Built {
  const blocks = new Uint8Array(WIDE * HIGH);
  for (let x = 0; x < WIDE; x++) for (let y = 0; y < 5; y++) blocks[y * WIDE + x] = 1;
  return {
    name: "",
    blocks,
    things: [
      { thing: "door", x: 2, y: 5 },
      { thing: "bed", x: 29, y: 5 },
    ],
    stock: Object.fromEntries(DREAMS.map((d) => [d, 1])) as Record<Dream, number>,
    count: 10,
    every: 48,
    par: 0,
  };
}
/** What still has to be there before anybody can walk; null when nothing is missing. */
export function lacks(built: Built): string | null {
  const has = (...of: Thing[]): boolean => built.things.some((t) => of.includes(t.thing));
  if (!has("door", "back")) return "It needs a door that they come out of.";
  if (!has("bed")) return "It needs a bed.";
  return null;
}
export function toLevel(built: Built): Level {
  const t = new Draft(WIDE * BLOCK, HIGH * BLOCK);
  const { blocks } = built;
  const at = (x: number, y: number): number => blocks[y * WIDE + x]!;
  const taken = new Uint8Array(blocks.length);
  // Blocks that lie together are one wall.
  for (let x = 0; x < WIDE; x++)
    for (let y = 0; y < HIGH; y++) {
      if (taken[y * WIDE + x] || at(x, y) === 0) continue;
      const m = at(x, y);
      let h = 1;
      while (y + h < HIGH && at(x, y + h) === m && !taken[(y + h) * WIDE + x]) h++;
      let w = 1;
      const same = (xx: number): boolean => {
        for (let k = 0; k < h; k++) if (at(xx, y + k) !== m || taken[(y + k) * WIDE + xx]) return false; // prettier-ignore
        const over = y + h < HIGH && at(xx, y + h) === m;
        const under = y > 0 && at(xx, y - 1) === m;
        return !over && !under;
      };
      while (x + w < WIDE && same(x + w)) w++;
      for (let k = 0; k < h; k++) taken.fill(1, (y + k) * WIDE + x, (y + k) * WIDE + x + w);
      const [bx, by, bw, bh] = [x * BLOCK, y * BLOCK, w * BLOCK, h * BLOCK];
      const stuff = STUFF[m]!;
      if (stuff === "wall")
        if (w >= 4 && h >= 3)
          t.house(bx, bw, by + bh, { roof: "flat", from: by, style: (["plaster", "timber", "brick"] as const)[(x + y) % 3]! }); // prettier-ignore
        else t.wall(bx, by, bw, bh, w < 3 ? "brick" : "stone");
      else if (stuff === "water") t.water(bx, by, bw, bh - 1);
      else if (stuff !== "air") t.box(M[stuff], bx, by, bw, bh);
    }
  for (const { thing, x, y } of built.things) {
    const [cx, cy] = [x * BLOCK + 1, y * BLOCK];
    if (thing === "door" || thing === "back")
      t.door(cx, cy, thing === "door" ? 1 : -1, built.count, built.every); // prettier-ignore
    else if (thing === "bed") t.bed(cx + 1, cy);
    else if (thing === "cat") t.cat(cx + 1, cy);
    else if (thing === "bell") t.bell(cx + 1, cy + 3, 24);
    else t.cock(cx + 1, cy, 24, 600);
  }
  const { level } = t;
  const all = level.doors.reduce((n, d) => n + d.count, 0);
  return Object.assign(level, {
    id: "built",
    name: built.name || "A night without a name",
    part: 0,
    stock: { ...built.stock },
    need: Math.max(1, Math.floor(all * 0.8)),
    par: built.par || DREAMS.reduce((n, d) => n + built.stock[d], 0),
  });
}

const text = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

export function encode(built: Built): string {
  const letters = new TextEncoder().encode(cleanName(built.name));
  const out = new Uint8Array(HEAD + CELLS + 1 + built.things.length * 2 + letters.length);
  out.set([VERSION, built.count, EVERY.indexOf(built.every as (typeof EVERY)[number]), built.par, letters.length]); // prettier-ignore
  DREAMS.forEach((d, i) => (out[5 + i] = built.stock[d]));
  built.blocks.forEach((m, i) => {
    for (let b = 0; b < 3; b++)
      if (m & (1 << b)) out[HEAD + ((i * 3 + b) >> 3)]! |= 1 << ((i * 3 + b) & 7);
  });
  let n = HEAD + CELLS;
  out[n++] = built.things.length;
  for (const { thing, x, y } of built.things) {
    out[n++] = (THINGS.indexOf(thing) << 5) | x;
    out[n++] = y;
  }
  out.set(letters, n);
  return text(out);
}

export function decode(code: string): Built | null {
  if (code.length > 480 || !/^[\w-]+$/.test(code)) return null;
  let raw: string;
  try {
    raw = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
  } catch {
    return null;
  }
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  if (bytes.length < HEAD + CELLS + 1 || bytes[0] !== VERSION) return null;
  const [, count, gap, par, long] = bytes as unknown as [number, number, number, number, number];
  const every = EVERY[gap];
  const many = bytes[HEAD + CELLS]!;
  if (count < 1 || count > 30 || !every || par > 31) return null;
  if (bytes.length !== HEAD + CELLS + 1 + many * 2 + long) return null;
  const stock = {} as Record<Dream, number>;
  for (const [i, d] of DREAMS.entries()) {
    if (bytes[5 + i]! > 9) return null;
    stock[d] = bytes[5 + i]!;
  }
  const blocks = new Uint8Array(WIDE * HIGH);
  for (let i = 0; i < blocks.length; i++)
    for (let b = 0; b < 3; b++)
      if (bytes[HEAD + ((i * 3 + b) >> 3)]! & (1 << ((i * 3 + b) & 7))) blocks[i]! |= 1 << b;
  const things: Built["things"] = [];
  const used = { door: 0, back: 0, bed: 0, cat: 0, bell: 0, cock: 0 };
  for (let k = 0; k < many; k++) {
    const [a, y] = [bytes[HEAD + CELLS + 1 + k * 2]!, bytes[HEAD + CELLS + 2 + k * 2]!];
    const thing = THINGS[a >> 5];
    if (!thing || y >= HIGH || ++used[thing] > LIMIT[thing]) return null;
    if (things.some((t) => t.x === (a & 31) && t.y === y)) return null;
    things.push({ thing, x: a & 31, y });
  }
  const letters = bytes.subarray(bytes.length - long);
  const built = { name: cleanName(new TextDecoder().decode(letters)), blocks, things, stock, count, every, par }; // prettier-ignore
  // No more than the rules can carry.
  if ((used.door + used.back) * count > 60) return null;
  return lacks(built) ? null : built;
}
export const tidy = (code: string): boolean => decode(code) !== null;
