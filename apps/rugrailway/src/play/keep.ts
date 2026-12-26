/** What stays in the browser: the railway, what grown-ups have set, and how long there has been play today. */
import type { Saved } from "../core/world";

/** Minutes of play a day; 0: without an end. */
export const TIMES = [10, 20, 30, 45, 0] as const;
export interface Settings {
  minutes: number;
  volume: number;
}
export interface Today {
  /** Local date. */
  day: string;
  seconds: number;
}
export interface Kept {
  settings: Settings;
  today: Today;
  world: Saved | null;
}
const KEY = "rug-railway";

export const dayOf = (now: Date): string =>
  `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

/** Takes over only what fits. */
export function parse(text: string | null, now: Date): Kept {
  const out: Kept = {
    settings: { minutes: 20, volume: 0.7 },
    today: { day: dayOf(now), seconds: 0 },
    world: null,
  };
  let raw: Partial<Record<keyof Kept, Record<string, unknown>>>;
  try {
    raw = JSON.parse(text ?? "{}") ?? {};
  } catch {
    return out;
  }
  const { settings, today, world } = raw;
  if ((TIMES as readonly unknown[]).includes(settings?.["minutes"]))
    out.settings.minutes = settings!["minutes"] as number;
  const volume = settings?.["volume"];
  if (typeof volume === "number" && volume >= 0 && volume <= 1) out.settings.volume = volume;
  const seconds = today?.["seconds"];
  if (today?.["day"] === out.today.day && typeof seconds === "number" && seconds > 0)
    out.today.seconds = seconds;
  if (
    world &&
    (["track", "trains", "riders"] as const).every((k) => Array.isArray(world[k])) &&
    (world["track"] as unknown[]).every(Array.isArray)
  )
    out.world = world as unknown as Saved;
  return out;
}
export function load(now = new Date()): Kept {
  try {
    return parse(localStorage.getItem(KEY), now);
  } catch {
    return parse(null, now);
  }
}
export function save(kept: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Private windows may refuse; the game goes on.
  }
}

/** Counts play and says when it is evening. `left`: seconds, Infinity without an end. */
export function left({ settings, today }: Kept): number {
  return settings.minutes === 0 ? Infinity : settings.minutes * 60 - today.seconds;
}
