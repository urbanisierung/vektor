/** What stays in the browser: settings, and which rooms are done in how many transfers. */
import { ALL, ROOMS } from "./rooms";

export interface Kept {
  sound: number;
  music: number;
  /** Speed of the look, 1 is usual. */
  look: number;
  invert: boolean;
  /** Fewest transfers, by room. */
  best: Record<string, number>;
  /** Rooms of the day that are done, by date: transfers. The newest 60. */
  days: Record<string, number>;
}
const KEY = "fairshare";
const DAYS = 60;
/** Rooms ahead that are open: nobody has to stay with one they do not like. */
const AHEAD = 2;
export const fresh = (): Kept => ({ sound: 0.8, music: 0.5, look: 1, invert: false, best: {}, days: {} }); // prettier-ignore

const number = (v: unknown, least: number, most: number, whole = true): number | null =>
  typeof v === "number" && v >= least && v <= most && (!whole || Number.isInteger(v)) ? v : null;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Takes over only what fits. */
export function parse(json: string | null): Kept {
  const out = fresh();
  let raw: Record<string, unknown>;
  try {
    raw = object(JSON.parse(json ?? "{}"));
  } catch {
    return out;
  }
  for (const k of ["sound", "music"] as const) out[k] = number(raw[k], 0, 1, false) ?? out[k];
  out.look = number(raw["look"], 0.2, 3, false) ?? 1;
  out.invert = raw["invert"] === true;
  const best = object(raw["best"]);
  for (const { id } of ALL) {
    const n = Object.hasOwn(best, id) ? number(best[id], 0, 9999) : null;
    if (n !== null) out.best[id] = n;
  }
  for (const [day, v] of Object.entries(object(raw["days"])).toSorted().slice(-DAYS)) {
    const n = number(v, 0, 9999);
    if (/^\d{4}-\d\d-\d\d$/.test(day) && n !== null) out.days[day] = n;
  }
  return out;
}
export function load(): Kept {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return fresh();
  }
}
export function save(kept: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Private windows may refuse; the game goes on.
  }
}
export const doneOf = (kept: Kept): number =>
  ROOMS.filter((r) => kept.best[r.id] !== undefined).length;
export const isOpen = (kept: Kept, index: number): boolean =>
  kept.best[ROOMS[index]!.id] !== undefined || index <= doneOf(kept) + AHEAD - 1;
/** The first that is not done, or the first of all. */
export const nextOf = (kept: Kept): number =>
  Math.max(
    0,
    ROOMS.findIndex((r) => kept.best[r.id] === undefined),
  );
/** Writes a room down. True: fewer than ever before. */
export function finish(kept: Kept, id: string, count: number): boolean {
  const old = kept.best[id];
  if (old !== undefined && old <= count) return false;
  kept.best[id] = count;
  return old !== undefined;
}
export function finishDay(kept: Kept, day: string, count: number): void {
  kept.days[day] = Math.min(kept.days[day] ?? Infinity, count);
  for (const d of Object.keys(kept.days).toSorted().slice(0, -DAYS)) delete kept.days[d];
}
export const today = (now = new Date()): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-"); // prettier-ignore
