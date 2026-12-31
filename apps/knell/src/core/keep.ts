/** What stays in the browser: settings, the founder on their way, and what was done apart from it. */
import { DOORS, LIFTS, MOULDS, NAMES, POSTS } from "./map";
import { type Ending, type Known, type Progress, readProgress } from "./progress";
import { BOSSES, HEAD_NAMES, type Kind, KINDS, type Voice } from "./tuning";

export interface DayKept {
  won: boolean;
  /** Rounds that were stood. */
  rounds: number;
  seconds: number;
}
export interface Kept {
  sound: number;
  music: number;
  /** Times how fast mouse, stick and thumb turn the view. */
  turn: number;
  /** Up is down. */
  turned: boolean;
  /** Less shaking and no slow time. */
  still: boolean;
  voice: Voice;
  founder: Progress | null;
  endings: Ending[];
  /** Kinds that one has stilled: what one knows about them is in the notebook. */
  heard: Kind[];
  /** Fastest full peal, seconds, by the voice of the bells; and the farthest. */
  rush: Record<Voice, number>;
  rushFar: number;
  days: Record<string, DayKept>;
  deepest: number;
}
export const KNOWN: Known = {
  doors: [...DOORS.map((d) => d.id), ...LIFTS.map((l) => l.id)],
  bosses: BOSSES,
  things: [...MOULDS.map((m) => m.id), ...HEAD_NAMES.map((h) => `head-${h}`)],
  names: NAMES.map((n) => n.id),
  posts: POSTS.length,
};
export const freshKept = (): Kept => ({
  sound: 0.8,
  music: 0.6,
  turn: 1,
  turned: false,
  still: false,
  voice: "true",
  founder: null,
  endings: [],
  heard: [],
  rush: { true: 0, soft: 0 },
  rushFar: 0,
  days: {},
  deepest: 0,
});
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const within = (v: unknown, least: number, most: number, otherwise: number): number =>
  typeof v === "number" && v >= least && v <= most ? v : otherwise;
const DATE = /^\d{4}-\d\d-\d\d$/;

/** Reads what the browser kept as if a stranger had written it. */
export function parseKept(text: string | null): Kept {
  const kept = freshKept();
  let raw: Record<string, unknown>;
  try {
    raw = object(JSON.parse(text ?? "{}"));
  } catch {
    return kept;
  }
  kept.sound = within(raw["sound"], 0, 1, kept.sound);
  kept.music = within(raw["music"], 0, 1, kept.music);
  kept.turn = within(raw["turn"], 0.3, 2.5, kept.turn);
  kept.turned = raw["turned"] === true;
  kept.still = raw["still"] === true;
  kept.voice = raw["voice"] === "soft" ? "soft" : "true";
  if (typeof raw["founder"] === "object" && raw["founder"] !== null) kept.founder = readProgress(raw["founder"], KNOWN); // prettier-ignore
  const { endings, heard } = raw;
  if (Array.isArray(endings)) kept.endings = (["still", "ring", "peal"] as const).filter((e) => endings.includes(e)); // prettier-ignore
  if (Array.isArray(heard)) kept.heard = KINDS.filter((k) => heard.includes(k));
  const best = object(raw["rush"]);
  for (const v of ["true", "soft"] as const) kept.rush[v] = within(best[v], 0, 86_400, 0);
  kept.rushFar = Math.floor(within(raw["rushFar"], 0, BOSSES.length, 0));
  kept.deepest = Math.floor(within(raw["deepest"], 0, 99, 0));
  for (const [date, one] of Object.entries(object(raw["days"])).toSorted().slice(-60)) {
    const d = object(one);
    if (!DATE.test(date)) continue;
    kept.days[date] = {
      won: d["won"] === true,
      rounds: Math.floor(within(d["rounds"], 0, 4, 0)),
      seconds: within(d["seconds"], 0, 86_400, 0),
    };
  }
  return kept;
}
const KEY = "knell";
export function loadKept(): Kept {
  try {
    return parseKept(localStorage.getItem(KEY));
  } catch {
    return freshKept();
  }
}
export function saveKept(kept: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // A browser that keeps nothing: then it is for today only.
  }
}
/** The day where the player is. */
export const today = (now = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; // prettier-ignore

/** Better is: farther, then faster. Says whether it is one's best. */
export function keepDay(
  kept: Kept,
  date: string,
  won: boolean,
  rounds: number,
  seconds: number,
): boolean {
  const old = kept.days[date];
  const better = !old || rounds > old.rounds || (won && (!old.won || seconds < old.seconds));
  if (better) kept.days[date] = { won, rounds, seconds };
  return better;
}
export function keepRush(
  kept: Kept,
  voice: Voice,
  won: boolean,
  rounds: number,
  seconds: number,
): boolean {
  const far = rounds > kept.rushFar;
  kept.rushFar = Math.max(kept.rushFar, rounds);
  if (!won) return far;
  const old = kept.rush[voice];
  if (old > 0 && old <= seconds) return false;
  kept.rush[voice] = seconds;
  return true;
}
export const clockOf = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
