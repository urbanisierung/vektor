/** What stays in the browser: settings, records, and what one has opened. */
import { HOURS, KEEPERS, type KeeperName, LOOPS, type Weapon, WEAPONS } from "./tuning";
import type { World } from "./world";

export interface Day {
  score: number;
  loops: number;
  won: boolean;
}
export interface Kept {
  sound: number;
  music: number;
  name: string;
  /** The last choice. */
  hour: number;
  keeper: KeeperName;
  /** Highest hour that is open. */
  open: number;
  /** Points, by hour. */
  best: Record<string, number>;
  /** By date, the newest 60. */
  days: Record<string, Day>;
  nights: number;
  wins: number;
  fallen: number;
  rescues: number;
  /** Most loops held, most of them clean, in one night. */
  loops: number;
  clean: number;
  /** Seen the first loop's words. */
  taught: boolean;
}
const KEY = "secondhand";
const DAYS = 60;
export const fresh = (): Kept => ({
  sound: 0.8,
  music: 0.6,
  name: "",
  hour: 1,
  keeper: "ines",
  open: 1,
  best: {},
  days: {},
  nights: 0,
  wins: 0,
  fallen: 0,
  rescues: 0,
  loops: 0,
  clean: 0,
  taught: false,
});

/** What opens what. `have` of `need`: how far one is. */
export interface Goal {
  id: Weapon | KeeperName;
  says: string;
  need: number;
  have(kept: Kept): number;
}
export const GOALS: readonly Goal[] = [
  { id: "winter", says: "Hold two loops in one night", need: 2, have: (k) => k.loops },
  { id: "trap", says: "Bring down 150 foes in all", need: 150, have: (k) => k.fallen },
  { id: "tock", says: "Help up two selves who fell", need: 2, have: (k) => k.rescues },
  { id: "lantern", says: "Hold four loops: outlast the Moth Queen", need: 4, have: (k) => k.loops },
  { id: "odile", says: "Hold three loops in one night without a bite on the flame", need: 3, have: (k) => k.clean }, // prettier-ignore
  { id: "thread", says: "Hold six loops in one night", need: 6, have: (k) => k.loops },
  { id: "bram", says: "Bring down 1000 foes in all", need: 1000, have: (k) => k.fallen },
  { id: "music", says: "Hold a whole night", need: 1, have: (k) => k.wins },
];
const reached = (kept: Kept, id: string): boolean => {
  const goal = GOALS.find((g) => g.id === id);
  return !goal || goal.have(kept) >= goal.need;
};
export const weaponsOf = (kept: Kept): Weapon[] => WEAPONS.filter((w) => reached(kept, w));
export const keepersOf = (kept: Kept): KeeperName[] =>
  (Object.keys(KEEPERS) as KeeperName[]).filter((k) => reached(kept, k));
/** The one that one is nearest to. */
export function nextGoal(kept: Kept): Goal | null {
  const left = GOALS.filter((g) => g.have(kept) < g.need);
  left.sort((a, b) => b.have(kept) / b.need - a.have(kept) / a.need);
  return left[0] ?? null;
}

export interface Outcome {
  record: boolean;
  opened: (Weapon | KeeperName)[];
  /** An hour that was closed before, 0 for none. */
  hour: number;
}
/** Writes a night down. `day`: its date, when it was that of the day. */
export function finish(kept: Kept, world: World, day: string | null): Outcome {
  const before = GOALS.filter((g) => reached(kept, g.id)).map((g) => g.id);
  const won = world.phase === "won";
  const loops = won ? LOOPS : world.loop;
  const { hour } = world.night;
  kept.nights++;
  kept.fallen += world.fallen;
  kept.rescues += world.rescues;
  kept.loops = Math.max(kept.loops, loops);
  kept.clean = Math.max(kept.clean, world.clean);
  let opens = 0;
  if (won) {
    kept.wins++;
    if (hour === kept.open && hour < HOURS) opens = kept.open = hour + 1;
  }
  let record: boolean;
  if (day) {
    const old = kept.days[day];
    record = !old || world.score > old.score;
    if (record) kept.days[day] = { score: world.score, loops, won };
    for (const d of Object.keys(kept.days).toSorted().slice(0, -DAYS)) delete kept.days[d];
  } else {
    record = world.score > (kept.best[hour] ?? 0);
    if (record) kept.best[hour] = world.score;
  }
  const opened = GOALS.filter((g) => reached(kept, g.id) && !before.includes(g.id)).map(
    (g) => g.id,
  );
  return { record, opened, hour: opens };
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
  for (const k of ["hour", "open"] as const) out[k] = number(raw[k], 1, HOURS) ?? 1;
  for (const k of ["nights", "wins", "fallen", "rescues"] as const)
    out[k] = number(raw[k], 0, 1e9) ?? 0;
  for (const k of ["loops", "clean"] as const) out[k] = number(raw[k], 0, LOOPS) ?? 0;
  if (typeof raw["name"] === "string") out.name = raw["name"].slice(0, 32);
  if (typeof raw["keeper"] === "string" && Object.hasOwn(KEEPERS, raw["keeper"]))
    out.keeper = raw["keeper"] as KeeperName;
  out.taught = raw["taught"] === true;
  const best = object(raw["best"]);
  for (let h = 1; h <= HOURS; h++) {
    const score = number(best[h], 1, 1e6);
    if (score) out.best[h] = score;
  }
  for (const [day, v] of Object.entries(object(raw["days"])).slice(-DAYS)) {
    if (!/^\d{4}-\d\d-\d\d$/.test(day)) continue;
    const { score, loops, won } = object(v);
    out.days[day] = {
      score: number(score, 0, 1e6) ?? 0,
      loops: number(loops, 0, LOOPS) ?? 0,
      won: won === true,
    };
  }
  out.hour = Math.min(out.hour, out.open);
  if (!keepersOf(out).includes(out.keeper)) out.keeper = "ines";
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
