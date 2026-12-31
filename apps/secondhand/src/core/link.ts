/**
 * A night to pass on: the same foes, the points to beat, and the best self as company. Everything is in the address behind the #, which
 * browsers send to no server. What comes in was written by a stranger: only what fits exactly is taken.
 */
import { ARENA, HOURS, KEEPERS, type KeeperName, LOOP, type Weapon, WEAPONS } from "./tuning";
import type { Self } from "./world";

export interface Challenge {
  seed: number;
  hour: number;
  keeper: KeeperName;
  score: number;
  name: string;
  weapon: Weapon;
  /** x and y a tick. */
  path: Float32Array<ArrayBuffer>;
}
const VERSION = 1;
/** Ticks between two places in the link. */
const STEP = 10;
const PLACES = LOOP / STEP + 1;
const HEAD = 13;
export const NAME = 16;
const NAMES = Object.keys(KEEPERS) as KeeperName[];

/** Letters, digits and a few marks; no control characters and nothing that turns the direction of writing. */
export const cleanName = (name: string): string =>
  [...name.normalize("NFC").replaceAll(/[^\p{L}\p{M}\p{N} ._'-]/gu, "")]
    .slice(0, NAME)
    .join("")
    .trim();

const text = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const pack = (v: number): number =>
  Math.max(0, Math.min(4095, Math.round((v / ARENA / 2 + 0.5) * 4095)));

export function encode(
  night: { seed: number; hour: number; keeper: KeeperName },
  score: number,
  name: string,
  self: Pick<Self, "weapon" | "path" | "length">,
): string {
  const letters = new TextEncoder().encode(cleanName(name));
  const out = new Uint8Array(HEAD + PLACES * 3 + letters.length);
  const view = new DataView(out.buffer);
  out[0] = VERSION;
  view.setUint32(1, night.seed);
  out[5] = night.hour;
  out[6] = NAMES.indexOf(night.keeper);
  view.setUint32(7, score);
  out[11] = WEAPONS.indexOf(self.weapon);
  out[12] = letters.length;
  for (let i = 0; i < PLACES; i++) {
    const at = Math.min(i * STEP, self.length - 1) * 2;
    const [x, y] = [pack(self.path[at] ?? 0), pack(self.path[at + 1] ?? 0)];
    out.set([x >> 4, ((x & 15) << 4) | (y >> 8), y & 255], HEAD + i * 3);
  }
  out.set(letters, HEAD + PLACES * 3);
  return text(out);
}

export function decode(code: string): Challenge | null {
  // The longest name takes four bytes a letter.
  if (code.length > ((HEAD + PLACES * 3 + NAME * 4) * 4) / 3 + 4 || !/^[\w-]+$/.test(code))
    return null;
  let raw: string;
  try {
    raw = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
  } catch {
    return null;
  }
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  if (bytes.length < HEAD || bytes[0] !== VERSION) return null;
  if (bytes.length !== HEAD + PLACES * 3 + bytes[12]!) return null;
  const view = new DataView(bytes.buffer);
  const hour = bytes[5]!;
  const keeper = NAMES[bytes[6]!];
  const weapon = WEAPONS[bytes[11]!];
  const score = view.getUint32(7);
  if (hour < 1 || hour > HOURS || !keeper || !weapon || score > 1e6) return null;
  const path = new Float32Array(LOOP * 2);
  const place = (i: number, k: number): number => {
    const at = HEAD + i * 3;
    const n =
      k === 0
        ? (bytes[at]! << 4) | (bytes[at + 1]! >> 4)
        : ((bytes[at + 1]! & 15) << 8) | bytes[at + 2]!;
    return (n / 4095 - 0.5) * 2 * ARENA;
  };
  for (let t = 0; t < LOOP; t++) {
    const i = Math.floor(t / STEP);
    const f = (t % STEP) / STEP;
    let [x, y] = [0, 1].map((k) => place(i, k) + (place(i + 1, k) - place(i, k)) * f) as [number, number]; // prettier-ignore
    const d = Math.sqrt(x * x + y * y);
    if (d > ARENA) [x, y] = [(x / d) * ARENA, (y / d) * ARENA];
    path[t * 2] = x;
    path[t * 2 + 1] = y;
  }
  const name = cleanName(new TextDecoder().decode(bytes.subarray(HEAD + PLACES * 3)));
  return { seed: view.getUint32(1), hour, keeper, score, name: name || "A friend", weapon, path };
}
