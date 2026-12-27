/** What stays in the browser: settings, and the best of each level. */
import type { Level } from "../core/level";

export interface Best {
  /** Bits: which lumps have ever been found. */
  sugar: number;
  /** Seconds, the shortest. */
  time: number;
  /** Most drops at once. */
  drops: number;
}
export interface Kept {
  sound: number;
  music: number;
  best: Partial<Record<Level["id"], Best>>;
}
const KEY = "kettle-run";
const IDS: readonly Level["id"][] = [
  "garden",
  "cellar",
  "roof",
  "glass",
  "clock",
  "harbour",
  "frost",
  "train",
];

/** Takes over only what fits. */
export function parse(text: string | null): Kept {
  const out: Kept = { sound: 0.8, music: 0.6, best: {} };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text ?? "{}") ?? {};
  } catch {
    return out;
  }
  for (const k of ["sound", "music"] as const) {
    const v = raw[k];
    if (typeof v === "number" && v >= 0 && v <= 1) out[k] = v;
  }
  const best = raw["best"] as Record<string, Partial<Best> | undefined> | undefined;
  for (const id of IDS) {
    const b = best?.[id];
    if (b && [b.sugar, b.time, b.drops].every((v) => typeof v === "number" && v >= 0))
      out.best[id] = { sugar: b.sugar! & 7, time: b.time!, drops: b.drops! };
  }
  return out;
}
/** Adds a run; true if it was the fastest so far. */
export function finish(kept: Kept, id: Level["id"], run: Best): boolean {
  const old = kept.best[id];
  kept.best[id] = {
    sugar: (old?.sugar ?? 0) | run.sugar,
    time: Math.min(old?.time ?? Infinity, run.time),
    drops: Math.max(old?.drops ?? 0, run.drops),
  };
  return Boolean(old) && run.time < old!.time;
}
export function load(): Kept {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return parse(null);
  }
}
export function save(kept: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Private windows may refuse; the game goes on.
  }
}
export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;
