/** What stays in the browser, read back as if a stranger had written it. */
import { LEVELS } from "./levels";
import { BARE, costOf, type Fitted, HUNTERS, type Part, PART_NAMES, PARTS } from "./tuning";
import type { World } from "./world";

/** Rosettes of a level, as bits: done, not caught, quick. */
export const DONE = 1;
export const CLEAN = 2;
export const QUICK = 4;
export interface Score {
  rosettes: number;
  /** Seconds, tenths. */
  time: number;
  points: number;
}
export interface Day {
  won: boolean;
  time: number;
  points: number;
  catches: number;
}
export interface Kept {
  sound: number;
  music: number;
  /** Less shaking, no leaning camera. */
  calm: boolean;
  levels: Record<string, Score>;
  fitted: Record<Part, number>;
  days: Record<string, Day>;
  /** The endless night: points, and how many gardens. */
  endless: number;
  nights: number;
  /** Animals that one has met: their page in the garden book is written. */
  met: string[];
  mown: number;
  clips: number;
  nears: number;
  taught: boolean;
}
const KEY = "shortcut";
const DAYS = 60;
export const fresh = (): Kept => ({
  sound: 0.8,
  music: 0.6,
  calm: false,
  levels: {},
  fitted: { ...BARE },
  days: {},
  endless: 0,
  nights: 0,
  met: [],
  mown: 0,
  clips: 0,
  nears: 0,
  taught: false,
});

const ones = (bits: number): number => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
export const rosettes = (kept: Kept): number =>
  Object.values(kept.levels).reduce((sum, l) => sum + ones(l.rosettes), 0);
export const toSpend = (kept: Kept): number => rosettes(kept) - costOf(kept.fitted);
/** The next step of a part, if it can be paid. */
export function fit(kept: Kept, part: Part): boolean {
  const cost = PARTS[part].costs[kept.fitted[part]];
  if (cost === undefined || cost > toSpend(kept)) return false;
  kept.fitted[part]++;
  return true;
}
export function unfit(kept: Kept, part: Part): boolean {
  if (kept.fitted[part] === 0) return false;
  kept.fitted[part]--;
  return true;
}
const did = (kept: Kept, i: number): boolean => ((kept.levels[LEVELS[i]!.id]?.rosettes ?? 0) & DONE) > 0; // prettier-ignore
/** A garden's first night is open once four of the garden before are done; each other one after one of the two before it. */
export function isOpen(kept: Kept, i: number): boolean {
  if (i === 0 || did(kept, i)) return true;
  if (i % 8 === 0) {
    let done = 0;
    for (let k = i - 8; k < i; k++) done += Number(did(kept, k));
    return done >= 5;
  }
  return did(kept, i - 1) || (i % 8 >= 2 && did(kept, i - 2));
}
/** Where one goes on: the first open one that is not done. */
export function nextLevel(kept: Kept): number {
  for (let i = 0; i < LEVELS.length; i++) if (isOpen(kept, i) && !did(kept, i)) return i;
  return LEVELS.length - 1;
}
export interface Outcome {
  /** Bits: what this night has earned, and what of it is new. */
  got: number;
  fresh: number;
  record: boolean;
  time: number;
}
const tally = (kept: Kept, world: World): void => {
  kept.mown += world.mown;
  kept.clips += world.clips;
  kept.nears += world.nears;
};
export function meet(kept: Kept, world: World): void {
  for (const b of world.beasts) if (!kept.met.includes(b.kind)) kept.met.push(b.kind);
}
export function finishLevel(kept: Kept, id: string, par: number, world: World): Outcome {
  tally(kept, world);
  const time = Math.round(world.tick / 6) / 10;
  if (world.phase !== "won") return { got: 0, fresh: 0, record: false, time };
  const got = DONE | (world.catches === 0 ? CLEAN : 0) | (time <= par ? QUICK : 0);
  const old = kept.levels[id];
  const record = !old || time < old.time;
  kept.levels[id] = {
    rosettes: got | (old?.rosettes ?? 0),
    time: Math.min(time, old?.time ?? Infinity),
    points: Math.max(world.points, old?.points ?? 0),
  };
  return { got, fresh: got & ~(old?.rosettes ?? 0), record: record && Boolean(old), time };
}
export function finishDay(kept: Kept, day: string, world: World): Outcome {
  tally(kept, world);
  const time = Math.round(world.tick / 6) / 10;
  const won = world.phase === "won";
  const old = kept.days[day];
  const record = !old || (won && !old.won) || (won === old.won && world.points > old.points);
  if (record) kept.days[day] = { won, time, points: world.points, catches: world.catches };
  for (const d of Object.keys(kept.days).toSorted().slice(0, -DAYS)) delete kept.days[d];
  return { got: won ? DONE : 0, fresh: 0, record, time };
}
/** One garden of the endless night is over. */
export function finishEndless(kept: Kept, world: World, n: number): boolean {
  tally(kept, world);
  kept.nights = Math.max(kept.nights, n + Number(world.phase === "won"));
  const record = world.points > kept.endless;
  if (record) kept.endless = world.points;
  return record;
}

const number = (v: unknown, least: number, most: number, whole = true): number | null =>
  typeof v === "number" && v >= least && v <= most && (!whole || Number.isInteger(v)) ? v : null;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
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
  for (const k of ["endless", "nights", "mown", "clips", "nears"] as const) out[k] = number(raw[k], 0, 1e9) ?? 0; // prettier-ignore
  out.calm = raw["calm"] === true;
  out.taught = raw["taught"] === true;
  const levels = object(raw["levels"]);
  for (const { id } of LEVELS) {
    const l = object(levels[id]);
    const bits = number(l["rosettes"], 1, 7);
    const time = number(l["time"], 0.1, 1e5, false);
    // Without the first there are no others.
    if (bits === null || time === null || !(bits & DONE)) continue;
    out.levels[id] = { rosettes: bits, time, points: number(l["points"], 0, 1e8) ?? 0 };
  }
  for (const [day, v] of Object.entries(object(raw["days"])).toSorted().slice(-DAYS)) {
    if (!/^\d{4}-\d\d-\d\d$/.test(day)) continue;
    const d = object(v);
    out.days[day] = {
      won: d["won"] === true,
      time: number(d["time"], 0, 1e5, false) ?? 0,
      points: number(d["points"], 0, 1e8) ?? 0,
      catches: number(d["catches"], 0, 3) ?? 0,
    };
  }
  if (Array.isArray(raw["met"]))
    out.met = [...new Set(raw["met"])].filter((k): k is string => typeof k === "string" && Object.hasOwn(HUNTERS, k)); // prettier-ignore
  const parts = object(raw["fitted"]);
  for (const p of PART_NAMES) out.fitted[p] = number(parts[p], 0, PARTS[p].costs.length) ?? 0;
  // More than was earned: then nothing is fitted, and all can be spent anew.
  if (toSpend(out) < 0) out.fitted = { ...BARE };
  return out;
}
export const fittedOf = (kept: Kept): Fitted => ({ ...kept.fitted });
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
  [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-"); // prettier-ignore
/** 83.4 as 1:23.4 */
export const clock = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s * 10) % 10)}`;
