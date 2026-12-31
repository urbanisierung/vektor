/** What stays in the browser: settings, marks, who is at home, levels of one's own. Read back as if a stranger had written it. */
import { FOLK, personOf, stars } from "./folk";
import { MOST_DEEDS, tidy } from "./link";
import type { Deed } from "./night";
import { LEVELS } from "./levels";
import { DREAMS, S } from "./tuning";
import { F, type World } from "./world";

/** Marks of a level, bit by bit. */
export const MARK = { done: 1, all: 2, quiet: 4, few: 8 } as const;
export const MARKS = [MARK.all, MARK.quiet, MARK.few] as const;
export interface Kept {
  sound: number;
  music: number;
  /** Level that was played last. */
  last: number;
  /** Marks, by the id of the level. */
  marks: Record<string, number>;
  /** People who lie in their own beds by now. */
  home: number[];
  /** The best night of each level, to look at again. */
  best: Record<string, Deed[]>;
  /** By date, the newest 60: marks. */
  days: Record<string, number>;
  /** Levels that one has built, as the text of their links. */
  own: string[];
  /** Nights, and people brought home in all of them. */
  nights: number;
  brought: number;
}
const KEY = "nightcap";
const DAYS = 60;
export const OWN = 12;
export const fresh = (): Kept => ({
  sound: 0.8,
  music: 0.6,
  last: 0,
  marks: {},
  home: [],
  best: {},
  days: {},
  own: [],
  nights: 0,
  brought: 0,
});
/** Marks for a night that is over, 0 when too few came home. */
export function judge(world: World): number {
  if (!world.won) return 0;
  return (
    MARK.done |
    (world.home === world.count ? MARK.all : 0) |
    (world.woken === 0 ? MARK.quiet : 0) |
    (world.used <= world.level.par ? MARK.few : 0)
  );
}
export const done = (kept: Kept, level: number): boolean =>
  ((kept.marks[LEVELS[level]?.id ?? ""] ?? 0) & MARK.done) > 0;
/** Within a part two levels are always open, so that nobody is stuck at one; the next part opens after six. */
export function open(kept: Kept, level: number): boolean {
  const { part } = LEVELS[level]!;
  const first = LEVELS.findIndex((l) => l.part === part);
  let before = 0;
  for (let i = first; i < level; i++) if (!done(kept, i)) before++;
  if (before > 1) return done(kept, level);
  return part === 0 || doneIn(kept, part - 1) >= 6 || done(kept, level);
}
export const doneIn = (kept: Kept, part: number): number =>
  LEVELS.reduce((n, l, i) => n + Number(l.part === part && done(kept, i)), 0);
/** The one to play next: the first that is open and not done, or the last one. */
export function next(kept: Kept): number {
  for (let i = 0; i < LEVELS.length; i++) if (!done(kept, i) && open(kept, i)) return i;
  return kept.last;
}
export interface Outcome {
  marks: number;
  /** Marks that this level had not had yet. */
  fresh: number;
  /** People who are home for the first time. */
  faces: number[];
  /** Part of the town that is open now and was not before, -1 for none. */
  part: number;
}
/** Writes a night down. `number`: of the level in the town, -1 for others; `day`: its date, when it was that of the day. */
export function finish(
  kept: Kept,
  world: World,
  deeds: readonly Deed[],
  number: number,
  day: string | null,
): Outcome {
  // prettier-ignore
  const marks = judge(world);
  kept.nights++;
  kept.brought += world.home;
  const out: Outcome = { marks, fresh: marks, faces: [], part: -1 };
  if (day) {
    const old = kept.days[day] ?? 0;
    out.fresh = marks & ~old;
    if (marks) kept.days[day] = old | marks;
    for (const d of Object.keys(kept.days).toSorted().slice(0, -DAYS)) delete kept.days[d];
    return out;
  }
  if (number < 0) return out;
  const { id, part } = world.level;
  const old = kept.marks[id] ?? 0;
  const closed = [0, 1, 2, 3, 4].filter((p) => !openPart(kept, p));
  out.fresh = marks & ~old;
  kept.last = number;
  if (!marks) return out;
  kept.marks[id] = old | marks;
  if (deeds.length <= MOST_DEEDS && (!kept.best[id] || count(marks) >= count(old))) kept.best[id] = deeds.map((d) => ({ ...d })); // prettier-ignore
  const faces = stars(number);
  for (let i = 0; i < world.count; i++) {
    const who = personOf(number, i);
    if (faces.includes(who) && world.get(i, F.state) === S.home && !kept.home.includes(who)) out.faces.push(who); // prettier-ignore
  }
  kept.home.push(...out.faces);
  out.part = closed.find((p) => p > part && openPart(kept, p)) ?? -1;
  return out;
}
export const openPart = (kept: Kept, part: number): boolean =>
  part === 0 || open(kept, LEVELS.findIndex((l) => l.part === part)); // prettier-ignore
export const count = (marks: number): number => MARKS.filter((m) => marks & m).length;

const number = (v: unknown, least: number, most: number, whole = true): number | null =>
  typeof v === "number" && v >= least && v <= most && (!whole || Number.isInteger(v)) ? v : null;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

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
  for (const k of ["nights", "brought"] as const) out[k] = number(raw[k], 0, 1e9) ?? 0;
  out.last = number(raw["last"], 0, LEVELS.length - 1) ?? 0;
  const [marks, best] = [object(raw["marks"]), object(raw["best"])];
  for (const { id } of LEVELS) {
    const m = Object.hasOwn(marks, id) ? number(marks[id], 1, 15) : null;
    if (!m) continue;
    out.marks[id] = m | MARK.done;
    if (!Object.hasOwn(best, id)) continue;
    const deeds = list(best[id]).slice(0, MOST_DEEDS).flatMap((d): Deed[] => {
      const { tick, who, dream } = object(d);
      const [t, w, k] = [number(tick, 0, 1e6), number(who, 0, 63), number(dream, 0, DREAMS.length)];
      return t === null || w === null || k === null ? [] : [{ tick: t, who: w, dream: k }];
    }); // prettier-ignore
    if (deeds.length > 0) out.best[id] = deeds;
  }
  out.home = [...new Set(list(raw["home"]))].filter((v): v is number => number(v, 0, FOLK.length - 1) !== null); // prettier-ignore
  for (const [day, v] of Object.entries(object(raw["days"])).slice(-DAYS)) {
    const m = number(v, 1, 15);
    if (/^\d{4}-\d\d-\d\d$/.test(day) && m) out.days[day] = m;
  }
  out.own = list(raw["own"]).filter((v): v is string => typeof v === "string" && tidy(v)).slice(0, OWN); // prettier-ignore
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
/** The day where the player is. */
export const today = (now = new Date()): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
