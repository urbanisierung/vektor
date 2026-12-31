/** What one founder has reached in one city: everything that a save holds, and what may be bought with bronze. */
import { CRADLES } from "./map";
import { FOUNDER, HEAD_NAMES, type Head, HEADS, MOST, price, RECAST, type Stat, STAT_NAMES, type Tone, TONE_NAMES, TONES, type Voice } from "./tuning"; // prettier-ignore

export type Ending = "still" | "ring" | "peal";
export interface Knell {
  x: number;
  y: number;
  z: number;
  bronze: number;
}
export interface Progress {
  voice: Voice;
  /** 1 the first time down. */
  descent: number;
  bronze: number;
  stats: Record<Stat, number>;
  /** Heads that one has, and how often each was recast. */
  heads: Partial<Record<Head, number>>;
  head: Head;
  /** Tones that one knows the mould of; and those that are cast. */
  moulds: Tone[];
  tones: Tone[];
  /** The two that are ready at hand. */
  hung: (Tone | null)[];
  phials: number;
  /** Cradles that burn, and the last one that one rested at. */
  lit: string[];
  cradle: string;
  opened: string[];
  /** Great bells that are still. */
  stilled: string[];
  taken: string[];
  names: string[];
  /** Foes that come only once and are down, by their number in POSTS. */
  gone: number[];
  knell: Knell | null;
  /** Ticks. */
  time: number;
  falls: number;
  stills: number;
  ended: Ending | null;
}

export const freshProgress = (voice: Voice = "true"): Progress => ({
  voice,
  descent: 1,
  bronze: 0,
  stats: { body: 0, lungs: 0, arm: 0, ear: 0 },
  heads: { maul: 0 },
  head: "maul",
  moulds: ["peal"],
  tones: [],
  hung: [null, null],
  phials: 0,
  lit: ["stairfoot"],
  cradle: "stairfoot",
  opened: [],
  stilled: [],
  taken: [],
  names: [],
  gone: [],
  knell: null,
  time: 0,
  falls: 0,
  stills: 0,
  ended: null,
});

export const steps = (p: Progress): number => STAT_NAMES.reduce((sum, s) => sum + p.stats[s], 0);
export const mostLife = (p: Progress): number => FOUNDER.life + p.stats.body * 11;
export const mostBreath = (p: Progress): number => FOUNDER.breath + p.stats.lungs * 6;
export const mostNotes = (p: Progress): number =>
  FOUNDER.notes + Number(p.stats.ear >= 4) + Number(p.stats.ear >= 8);
export const mostDraughts = (p: Progress): number => FOUNDER.draughts + p.phials;
/** Times what a blow does. */
export const strength = (p: Progress): number =>
  (1 + p.stats.arm * 0.075) * (1 + (p.heads[p.head] ?? 0) * RECAST.gain);

const pay = (p: Progress, bronze: number): boolean => {
  if (p.bronze < bronze) return false;
  p.bronze -= bronze;
  return true;
};
/** All of these answer whether it was done. */
export const raise = (p: Progress, stat: Stat): boolean => {
  if (p.stats[stat] >= MOST || !pay(p, price(steps(p)))) return false;
  p.stats[stat]++;
  return true;
};
export const recastPrice = (p: Progress, head: Head): number =>
  RECAST.price * ((p.heads[head] ?? 0) + 1);
export const recast = (p: Progress, head: Head): boolean => {
  const at = p.heads[head];
  if (at === undefined || at >= RECAST.most || !pay(p, recastPrice(p, head))) return false;
  p.heads[head] = at + 1;
  return true;
};
/** A head whose mould one has found is poured. */
export const pour = (p: Progress, head: Head): boolean => {
  if (p.heads[head] !== undefined || !p.taken.includes(`head-${head}`) || !pay(p, HEADS[head].price)) return false; // prettier-ignore
  p.heads[head] = 0;
  p.head = head;
  return true;
};
export const cast = (p: Progress, tone: Tone): boolean => {
  if (p.tones.includes(tone) || !p.moulds.includes(tone) || !pay(p, TONES[tone].price))
    return false;
  p.tones.push(tone);
  const free = p.hung.indexOf(null);
  if (free >= 0) p.hung[free] = tone;
  return true;
};
export const hang = (p: Progress, tone: Tone, place: 0 | 1): boolean => {
  if (!p.tones.includes(tone)) return false;
  const other = place === 0 ? 1 : 0;
  if (p.hung[other] === tone) p.hung[other] = p.hung[place]!;
  p.hung[place] = tone;
  return true;
};
/** The same founder goes down again: what is learnt stays, the city is as it was. */
export function descend(p: Progress): Progress {
  const { voice, descent, bronze, stats, heads, head, moulds, tones, hung, phials, time, falls, stills } = p; // prettier-ignore
  const next = freshProgress(voice);
  const kept = p.taken.filter((t) => t.startsWith("head-"));
  Object.assign(next, { descent: descent + 1, bronze, stats, heads, head, moulds, tones, hung, phials: Math.min(phials, 4), time, falls, stills, taken: kept }); // prettier-ignore
  return next;
}

const number = (v: unknown, least: number, most: number, whole = true): number | null =>
  typeof v === "number" && v >= least && v <= most && (!whole || Number.isInteger(v)) ? v : null;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const some = <T extends string>(v: unknown, of: readonly T[]): T[] =>
  Array.isArray(v) ? of.filter((x) => v.includes(x)) : [];

export interface Known {
  doors: readonly string[];
  bosses: readonly string[];
  things: readonly string[];
  names: readonly string[];
  posts: number;
}
/** Out of anything at all: only what can really be is taken over. */
export function readProgress(from: unknown, known: Known): Progress {
  const raw = object(from);
  const out = freshProgress(raw["voice"] === "soft" ? "soft" : "true");
  out.descent = number(raw["descent"], 1, 99) ?? 1;
  out.bronze = number(raw["bronze"], 0, 1e7) ?? 0;
  for (const s of STAT_NAMES) out.stats[s] = number(object(raw["stats"])[s], 0, MOST) ?? 0;
  for (const h of HEAD_NAMES) {
    const at = number(object(raw["heads"])[h], 0, RECAST.most);
    if (at !== null) out.heads[h] = at;
  }
  const head = raw["head"] as Head;
  if (typeof head === "string" && out.heads[head] !== undefined) out.head = head;
  out.tones = some(raw["tones"], TONE_NAMES);
  out.moulds = TONE_NAMES.filter((t) => t === "peal" || out.tones.includes(t) || some(raw["moulds"], TONE_NAMES).includes(t)); // prettier-ignore
  const hung = Array.isArray(raw["hung"]) ? raw["hung"] : [];
  out.hung = [0, 1].map((i) => out.tones.find((t) => t === hung[i]) ?? null);
  if (out.hung[0] === out.hung[1]) out.hung[1] = null;
  out.phials = number(raw["phials"], 0, 8) ?? 0;
  const cradles = CRADLES.map((c) => c.id);
  out.lit = [...new Set(["stairfoot", ...some(raw["lit"], cradles)])];
  out.cradle = out.lit.find((c) => c === raw["cradle"]) ?? "stairfoot";
  out.opened = some(raw["opened"], known.doors);
  out.stilled = some(raw["stilled"], known.bosses);
  out.taken = some(raw["taken"], known.things);
  out.names = some(raw["names"], known.names);
  out.gone = Array.isArray(raw["gone"])
    ? [...new Set(raw["gone"].filter((n) => number(n, 0, known.posts - 1) !== null) as number[])]
    : [];
  const k = object(raw["knell"]);
  const [x, y, z, bronze] = [number(k["x"], -130, 110, false), number(k["y"], -20, 60, false), number(k["z"], -280, 20, false), number(k["bronze"], 0, 1e7)]; // prettier-ignore
  if (x !== null && y !== null && z !== null && bronze !== null) out.knell = { x, y, z, bronze };
  for (const n of ["time", "falls", "stills"] as const) out[n] = number(raw[n], 0, 1e9) ?? 0;
  const ended = raw["ended"];
  if (ended === "still" || ended === "ring" || ended === "peal") out.ended = ended;
  return out;
}
