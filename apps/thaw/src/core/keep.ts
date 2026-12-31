/** What stays in the browser. Read as if a stranger had written it. */
import { BIRDS, GUESTS, hallOf, ORDER, type PlanId } from "./halls";
import { type Arrival, count, type Ending, ENDINGS, keyOf, type Saved } from "./journey";
import { HOUR } from "./tuning";
import { type Carried, setOut } from "./world";

export interface Kept {
  sound: number;
  music: number;
  gentle: boolean;
  shake: boolean;
  /** Which light burns in the lantern, 0 amber. */
  light: number;
  run: Saved | null;
  endings: string[];
  /** Ever found and ever freed, as bits. */
  birds: number;
  guests: number;
  runs: number;
  /** Minutes that the quickest whole run took, 0 for none. */
  quickest: number;
  /** Steps of 1/60 s, by hall. */
  trials: Partial<Record<PlanId, number>>;
  /** By date, the newest 40. */
  climbs: Record<string, number>;
  taught: boolean;
}
const KEY = "thaw";
const DAYS = 40;
export const fresh = (): Kept => ({ sound: 0.8, music: 0.6, gentle: false, shake: true, light: 0, run: null, endings: [], birds: 0, guests: 0, runs: 0, quickest: 0, trials: {}, climbs: {}, taught: false }); // prettier-ignore

/** Lights for the lantern, and how many birds each wants. */
export const LIGHTS = [
  { name: "Amber", needs: 0, colour: [1.5, 0.66, 0.2] },
  { name: "Rose", needs: 3, colour: [1.5, 0.45, 0.6] },
  { name: "Green", needs: 6, colour: [0.55, 1.3, 0.5] },
  { name: "Violet", needs: 9, colour: [0.95, 0.5, 1.6] },
  { name: "White", needs: 12, colour: [1.2, 1.15, 1.1] },
] as const;
export const lightsOf = (kept: Kept): number => LIGHTS.filter((l) => count(kept.birds) >= l.needs).length; // prettier-ignore
/** Minutes at which one may set out: later ones once the palace has been left. */
export const beginnings = (kept: Kept): number[] => (kept.runs > 0 ? [0, 15, 30] : [0]);
/** Halls that one has come to, for trials and for the unhurried hour. */
export const known = (kept: Kept): PlanId[] => (kept.runs > 0 ? [...ORDER] : ORDER.filter((id) => id === "gate" || kept.run?.arrivals.some((a) => a.hall === id))); // prettier-ignore

export interface Outcome {
  /** An ending that is new, more birds, a quicker way. */
  fresh: boolean;
  quicker: boolean;
  first: boolean;
}
export function finish(kept: Kept, ending: Ending, run: Carried, began: number): Outcome {
  const key = keyOf(ending);
  const out: Outcome = { fresh: !kept.endings.includes(key), quicker: false, first: kept.runs === 0 }; // prettier-ignore
  if (out.fresh) kept.endings.push(key);
  collect(kept, run);
  kept.runs++;
  if (ending.id !== "flood") {
    const took = Math.round((ending.minute - began) * 100) / 100;
    if (took > 0 && (!kept.quickest || took < kept.quickest)) {
      out.quicker = kept.quickest > 0;
      kept.quickest = took;
    }
  }
  return out;
}
export function collect(kept: Kept, run: Carried): void {
  kept.birds |= run.birds;
  kept.guests |= run.guests;
}

const number = (v: unknown, least: number, most: number, whole = false): number | null =>
  typeof v === "number" && v >= least && v <= most && (!whole || Number.isInteger(v)) ? v : null;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const list = (v: unknown, most: number): unknown[] => (Array.isArray(v) ? v.slice(0, most) : []);
const plan = (v: unknown): PlanId | null => ((ORDER as readonly unknown[]).includes(v) ? (v as PlanId) : null); // prettier-ignore

function carried(v: unknown): Carried {
  const o = object(v);
  const run = setOut();
  run.time = number(o["time"], 0, HOUR * 60) ?? 0;
  run.runs = o["runs"] !== false && run.time < HOUR * 60;
  run.ember = number(o["ember"], 0, 1) ?? 1;
  run.warmth = number(o["warmth"], 0.1, 1) ?? 1;
  run.birds = number(o["birds"], 0, 2 ** BIRDS - 1, true) ?? 0;
  run.guests = number(o["guests"], 0, 2 ** GUESTS - 1, true) ?? 0;
  run.spared = o["spared"] === true;
  run.gentle = o["gentle"] === true;
  run.falls = number(o["falls"], 0, 1e6, true) ?? 0;
  run.steps = number(o["steps"], 0, 1e9, true) ?? 0;
  run.seed = number(o["seed"], 0, 2 ** 32, true) ?? 7;
  run.seen = list(o["seen"], ORDER.length).filter((s) => plan(s) !== null) as string[];
  return run;
}
function saved(v: unknown): Saved | null {
  const o = object(v);
  const hall = plan(o["hall"]);
  if (!hall) return null;
  const m = object(o["mark"]);
  const most = hallOf(hall).things.length;
  const indices = (a: unknown): number[] => list(a, most).filter((n) => number(n, 0, most - 1, true) !== null) as number[]; // prettier-ignore
  const arrivals = list(o["arrivals"], ORDER.length).flatMap((a): Arrival[] => {
    const id = plan(object(a)["hall"]);
    return id ? [{ hall: id, run: carried(object(a)["run"]) }] : [];
  });
  return {
    hall,
    run: carried(o["run"]),
    mark: { hearth: number(m["hearth"], -1, most - 1, true) ?? -1, molten: indices(m["molten"]), gone: indices(m["gone"]) }, // prettier-ignore
    arrivals,
    began: number(o["began"], 0, 45) ?? 0,
  };
}
export function parse(json: string | null): Kept {
  const out = fresh();
  let raw: Record<string, unknown>;
  try {
    raw = object(JSON.parse(json ?? "{}"));
  } catch {
    return out;
  }
  for (const k of ["sound", "music"] as const) out[k] = number(raw[k], 0, 1) ?? out[k];
  out.gentle = raw["gentle"] === true;
  out.shake = raw["shake"] !== false;
  out.taught = raw["taught"] === true;
  out.birds = number(raw["birds"], 0, 2 ** BIRDS - 1, true) ?? 0;
  out.guests = number(raw["guests"], 0, 2 ** GUESTS - 1, true) ?? 0;
  out.runs = number(raw["runs"], 0, 1e6, true) ?? 0;
  out.quickest = number(raw["quickest"], 0, HOUR) ?? 0;
  out.endings = ENDINGS.filter((e) => list(raw["endings"], 20).includes(e));
  out.light = Math.min(number(raw["light"], 0, LIGHTS.length - 1, true) ?? 0, lightsOf(out) - 1);
  const trials = object(raw["trials"]);
  for (const id of ORDER) {
    const t = number(trials[id], 60, 60 * 3600, true);
    if (t) out.trials[id] = t;
  }
  for (const [day, v] of Object.entries(object(raw["climbs"])).toSorted().slice(-DAYS)) {
    const t = number(v, 60, 60 * 7200, true);
    if (/^\d{4}-\d\d-\d\d$/.test(day) && t) out.climbs[day] = t;
  }
  out.run = saved(raw["run"]);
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
export const today = (now = new Date()): string => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-"); // prettier-ignore
