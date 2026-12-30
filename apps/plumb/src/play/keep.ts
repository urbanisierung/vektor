/** What stays in the browser: settings and the best time. */
export interface Kept {
  sound: number;
  music: number;
  /** Seconds, 0 for none yet. */
  best: number;
}
const KEY = "plumb";

/** Takes over only what fits. */
export function parse(text: string | null): Kept {
  const out: Kept = { sound: 0.8, music: 0.6, best: 0 };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text ?? "{}") ?? {};
  } catch {
    return out;
  }
  for (const k of ["sound", "music", "best"] as const) {
    const v = raw[k];
    if (typeof v === "number" && v >= 0 && v <= (k === "best" ? 1e5 : 1)) out[k] = v;
  }
  return out;
}
/** True if it was faster than the best before. */
export function finish(kept: Kept, seconds: number): boolean {
  const old = kept.best;
  kept.best = old ? Math.min(old, seconds) : seconds;
  return old > 0 && seconds < old;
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
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
