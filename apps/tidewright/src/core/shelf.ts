/** What this device remembers: the islands, the choices, the tides of the days. Read back as if a stranger had written it. */
import { type Kept, peek } from "./keep";
import { CHAPTERS } from "./story";

/** So many islands have room. */
export const PLACES = 4;
const NAME = "tidewright";
const slot = (i: number): string => `${NAME}.island.${i}`;

export interface Shelf {
  sound: number;
  music: number;
  /** Times the usual turn of the view. */
  turn: number;
  invert: boolean;
  /** Degrees from top to bottom. */
  view: number;
  /** The island one was on last. */
  last: number;
  /** What was held dry on a day's tide, the best of each day. */
  days: Record<string, number>;
  /** Hints that have been said. */
  told: string[];
}
export interface Card {
  slot: number;
  mode: Kept["mode"];
  seed: number;
  day: number;
  chapter: number;
  held: number;
}
const part = (v: unknown, low: number, high: number, or: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : or;
const store = (): Storage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};
const read = (key: string): string | null => {
  try {
    return store()?.getItem(key) ?? null;
  } catch {
    return null;
  }
};
/** Whether it could be written: private windows and full stores refuse. */
const write = (key: string, text: string): boolean => {
  try {
    const s = store();
    s?.setItem(key, text);
    return s !== null;
  } catch {
    return false;
  }
};

export function load(): Shelf {
  let v: Record<string, unknown> = {};
  try {
    const got: unknown = JSON.parse(read(NAME) ?? "{}");
    if (typeof got === "object" && got) v = got as Record<string, unknown>;
  } catch {
    // Not ours.
  }
  const days: Record<string, number> = {};
  if (typeof v.days === "object" && v.days)
    for (const [day, n] of Object.entries(v.days).toSorted().slice(-60))
      if (/^\d{4}-\d\d-\d\d$/.test(day)) days[day] = Math.floor(part(n, 0, 30_000, 0));
  return {
    sound: part(v.sound, 0, 1, 0.8),
    music: part(v.music, 0, 1, 0.6),
    turn: part(v.turn, 0.2, 3, 1),
    invert: v.invert === true,
    view: part(v.view, 50, 95, 68),
    last: Math.floor(part(v.last, 0, PLACES - 1, 0)),
    days,
    told: Array.isArray(v.told) ? v.told.filter((t): t is string => typeof t === "string" && t.length < 24).slice(0, 60) : [], // prettier-ignore
  };
}
export const save = (shelf: Shelf): boolean => write(NAME, JSON.stringify(shelf));
export const island = (i: number): Kept | null => peek(read(slot(i)));
export const saveIsland = (i: number, text: string): boolean => write(slot(i), text);
export function sink(i: number): void {
  try {
    store()?.removeItem(slot(i));
  } catch {
    // Then it was never there.
  }
}
export function cards(): (Card | null)[] {
  return Array.from({ length: PLACES }, (_, i) => {
    const k = island(i);
    return k && { slot: i, mode: k.mode, seed: k.seed, day: k.day, chapter: Math.floor(part(k.chapter, 0, CHAPTERS.length, 0)), held: Math.floor(part(k.heldBest, 0, 30_000, 0)) }; // prettier-ignore
  });
}
/** The first empty place, or -1. */
export const room = (): number => cards().indexOf(null);
export const today = (now = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; // prettier-ignore

const WHITE = ["Gull", "Bell", "Salt", "Lamp", "Tern", "Moon", "Amber", "Reed", "Clover", "Copper", "Mussel", "Lantern", "Heron", "Rope", "Kelp", "Morning"] as const; // prettier-ignore
const FORMS = ["Holm", "Sound", "Skerries", "Reach", "Haven", "Strand", "Shoals", "Ness"] as const;
/** Every seed has a name that one remembers. */
export const nameOf = (seed: number): string =>
  `${WHITE[seed % WHITE.length]!} ${FORMS[Math.floor(seed / WHITE.length) % FORMS.length]!}`;
