/** What stays in the browser: settings, the season, medals, cups, and what one has won by playing. */
import { CLUBS, CUPS, dayPoints, nextLeague, placeOf, ROUNDS, type Season, seasonOver } from "./league"; // prettier-ignore
import { DRILLS, drillOf, type Medal, medalOf } from "./drills";
import { type BoatName, BOAT_NAMES, type TubName, TUB_NAMES, type Twist, TWIST_NAMES } from "./tuning"; // prettier-ignore
import type { World } from "./world";

export type BallName = "stripes" | "harbour" | "melon" | "marble" | "gold";
export const BALLS: Readonly<Record<BallName, string>> = {
  stripes: "Beach Day",
  harbour: "Harbour",
  melon: "Melon",
  marble: "Marble",
  gold: "Gold",
};
/** Colours of a club: hull and trim. */
export type PaintName = keyof typeof PAINTS;
export const PAINTS = {
  tomato: { name: "Tomato", hull: 0xe2402c, trim: 0xffd24a },
  lagoon: { name: "Lagoon", hull: 0x1c93a8, trim: 0xffe9c2 },
  lemon: { name: "Lemon", hull: 0xf4c62a, trim: 0x2a5fa8 },
  mint: { name: "Peppermint", hull: 0x5fc79a, trim: 0xf25f5c },
  plum: { name: "Plum", hull: 0x7a3b86, trim: 0xf7b955 },
  peach: { name: "Peach", hull: 0xff9a76, trim: 0x2f6f73 },
  navy: { name: "Admiral", hull: 0x1d3461, trim: 0xe8b54c },
  moss: { name: "Moss", hull: 0x55742f, trim: 0xf6e7b4 },
  candy: { name: "Candy", hull: 0xf0609a, trim: 0xffffff },
  tar: { name: "Tar", hull: 0x24262c, trim: 0xff7a2f },
} as const;
export const PAINT_NAMES = Object.keys(PAINTS) as PaintName[];
export const BALL_NAMES = Object.keys(BALLS) as BallName[];

export interface Kept {
  sound: number;
  music: number;
  /** The player's club. */
  club: string;
  boat: BoatName;
  paint: PaintName;
  ball: BallName;
  /** The last quick match. */
  tub: TubName;
  twist: Twist;
  size: 1 | 2 | 3;
  skill: number;
  minutes: number;
  /** The camera looks at the ball. */
  watch: boolean;
  matches: number;
  wins: number;
  goals: number;
  saves: number;
  waves: number;
  high: number;
  crests: number;
  dunks: number;
  /** Best of each drill; of the timed ones the least. */
  drills: Record<string, number>;
  /** By cup: how many of its rounds were won in a row, 3 is the cup. */
  cups: Record<string, number>;
  season: Season | null;
  /** The league that one may play in, and seasons won. */
  league: number;
  titles: number;
  /** Points by date, the newest 60. */
  days: Record<string, number>;
  taught: boolean;
}
const KEY = "tubthumpers";
const DAYS = 60;
export const fresh = (): Kept => ({
  sound: 0.8,
  music: 0.6,
  club: "The Thumpers",
  boat: "tug",
  paint: "tomato",
  ball: "stripes",
  tub: "rolltop",
  twist: "none",
  size: 2,
  skill: 0,
  minutes: 3,
  watch: true,
  matches: 0,
  wins: 0,
  goals: 0,
  saves: 0,
  waves: 0,
  high: 0,
  crests: 0,
  dunks: 0,
  drills: {},
  cups: {},
  season: null,
  league: 0,
  titles: 0,
  days: {},
  taught: false,
});
export const medal = (kept: Kept, id: string): Medal => medalOf(drillOf(id), kept.drills[id] ?? null); // prettier-ignore
export const medals = (kept: Kept): number => DRILLS.reduce((n, d) => n + (medal(kept, d.id) > 0 ? 1 : 0), 0); // prettier-ignore
export const golds = (kept: Kept): number => DRILLS.reduce((n, d) => n + (medal(kept, d.id) === 3 ? 1 : 0), 0); // prettier-ignore

/** What opens what. */
export interface Goal {
  kind: "boat" | "paint" | "ball";
  id: string;
  says: string;
  need: number;
  have(kept: Kept): number;
}
export const GOALS: readonly Goal[] = [
  { kind: "boat", id: "wheel", says: "Score 3 goals", need: 3, have: (k) => k.goals },
  { kind: "paint", id: "mint", says: "Play 2 matches", need: 2, have: (k) => k.matches },
  { kind: "boat", id: "nut", says: "Win 2 matches", need: 2, have: (k) => k.wins },
  { kind: "boat", id: "sub", says: "Move the ball with 12 waves", need: 12, have: (k) => k.waves },
  { kind: "ball", id: "harbour", says: "Make 8 saves", need: 8, have: (k) => k.saves },
  { kind: "boat", id: "sponge", says: "Win medals in 3 drills", need: 3, have: medals },
  { kind: "paint", id: "plum", says: "Hop from 10 crests", need: 10, have: (k) => k.crests },
  { kind: "boat", id: "dish", says: "Win the Duckling Cup", need: 3, have: (k) => k.cups["duckling"] ?? 0 }, // prettier-ignore
  { kind: "paint", id: "peach", says: "Dunk 10 boats", need: 10, have: (k) => k.dunks },
  { kind: "ball", id: "melon", says: "Play 3 cups of the day", need: 3, have: (k) => Object.keys(k.days).length }, // prettier-ignore
  { kind: "paint", id: "navy", says: "Win the Kettle Cup", need: 3, have: (k) => k.cups["kettle"] ?? 0 }, // prettier-ignore
  { kind: "paint", id: "moss", says: "Score 40 goals", need: 40, have: (k) => k.goals },
  { kind: "ball", id: "marble", says: "Score 5 goals from the air", need: 5, have: (k) => k.high },
  { kind: "paint", id: "candy", says: "Win the Neon Cup", need: 3, have: (k) => k.cups["neon"] ?? 0 }, // prettier-ignore
  { kind: "paint", id: "tar", says: "Win gold in 6 drills", need: 6, have: golds },
  { kind: "ball", id: "gold", says: "Win The Deluge", need: 3, have: (k) => k.cups["deluge"] ?? 0 },
];
export const open = (kept: Kept, kind: Goal["kind"], id: string): boolean => {
  const goal = GOALS.find((g) => g.kind === kind && g.id === id);
  return !goal || goal.have(kept) >= goal.need;
};
export function nextGoal(kept: Kept): Goal | null {
  const left = GOALS.filter((g) => g.have(kept) < g.need);
  left.sort((a, b) => b.have(kept) / b.need - a.have(kept) / a.need);
  return left[0] ?? null;
}
const opened = (kept: Kept, act: () => void): Goal[] => {
  const before = GOALS.filter((g) => g.have(kept) >= g.need);
  act();
  return GOALS.filter((g) => g.have(kept) >= g.need && !before.includes(g));
};

/** Which match it was. */
export type Kind = "quick" | "season" | "cup" | "day" | "versus" | "together";
export interface Outcome {
  won: boolean;
  opened: Goal[];
  /** Of the day: points of this match. */
  points: number;
}
/** Writes a match down. Of two players only the first one's deeds count. */
export function finish(
  kept: Kept,
  world: World,
  kind: Kind,
  cup: { id: string; round: number } | null,
): Outcome {
  // prettier-ignore
  const [ours, theirs] = world.score;
  const won = ours > theirs;
  const opens = opened(kept, () => {
    const { tally } = world.boats[0]!;
    kept.matches++;
    if (won) kept.wins++;
    kept.goals += tally.goals;
    kept.saves += tally.saves;
    kept.waves += tally.waves;
    kept.high += tally.air;
    kept.crests += tally.crests;
    kept.dunks += tally.dunks;
    const { season } = kept;
    if (kind === "season" && season && !seasonOver(season)) {
      season.results.push({ ours, theirs, golden: world.golden });
      season.round++;
      if (seasonOver(season)) {
        if (placeOf(season) === 1) kept.titles++;
        kept.league = nextLeague(season);
      }
    }
    if (kind === "cup" && cup && won) kept.cups[cup.id] = Math.max(kept.cups[cup.id] ?? 0, cup.round + 1); // prettier-ignore
  });
  return { won, opened: opens, points: dayPoints(ours, theirs) };
}
/** The three matches of a day are done. */
export function finishDay(
  kept: Kept,
  date: string,
  points: number,
): { record: boolean; opened: Goal[] } {
  // prettier-ignore
  let record = false;
  const opens = opened(kept, () => {
    record = points > (kept.days[date] ?? -1);
    if (record) kept.days[date] = points;
    for (const d of Object.keys(kept.days).toSorted().slice(0, -DAYS)) delete kept.days[d];
  });
  return { record, opened: opens };
}
export function finishDrill(
  kept: Kept,
  id: string,
  result: number | null,
): { record: boolean; opened: Goal[] } {
  // prettier-ignore
  let record = false;
  const opens = opened(kept, () => {
    if (result === null) return;
    const old = kept.drills[id];
    const { timed } = drillOf(id);
    record = old === undefined || (timed ? result < old : result > old);
    if (record) kept.drills[id] = Math.round(result * 100) / 100;
  });
  return { record, opened: opens };
}

// ---------------------------------------------------------------- reading it back, as if a stranger had written it

const number = (v: unknown, least: number, most: number, whole = true): number | null =>
  typeof v === "number" && v >= least && v <= most && (!whole || Number.isInteger(v)) ? v : null;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const oneOf = <T extends string>(v: unknown, all: readonly T[], other: T): T =>
  all.includes(v as T) ? (v as T) : other;
export const DATE = /^\d{4}-\d\d-\d\d$/;

function parseSeason(raw: unknown): Season | null {
  const from = object(raw);
  const seed = number(from["seed"], 0, 2 ** 32);
  const league = number(from["league"], 0, 3);
  const size = number(from["size"], 1, 3);
  const { others, results } = from;
  if (seed === null || league === null || size === null || !Array.isArray(others) || !Array.isArray(results)) return null; // prettier-ignore
  const ids = CLUBS.map((c) => c.id);
  if (others.length !== ROUNDS || new Set(others).size !== ROUNDS || !others.every((o) => ids.includes(o as string))) return null; // prettier-ignore
  const clean = results.map((r) => {
    const { ours, theirs, golden } = object(r);
    const [a, b] = [number(ours, 0, 99), number(theirs, 0, 99)];
    return a === null || b === null || a === b ? null : { ours: a, theirs: b, golden: golden === true }; // prettier-ignore
  });
  if (clean.length > ROUNDS || clean.includes(null)) return null;
  return { seed, league, size: size as 1 | 2 | 3, others: others as string[], round: clean.length, results: clean as Season["results"] }; // prettier-ignore
}

/** Takes over only what fits. */
export function parse(json: string | null): Kept {
  const out = fresh();
  let raw: Record<string, unknown>;
  try {
    raw = object(JSON.parse(json ?? "{}"));
  } catch {
    return out;
  }
  for (const key of ["sound", "music"] as const) out[key] = number(raw[key], 0, 1, false) ?? out[key]; // prettier-ignore
  for (const key of ["matches", "wins", "goals", "saves", "waves", "high", "crests", "dunks", "titles"] as const) out[key] = number(raw[key], 0, 1e7) ?? 0; // prettier-ignore
  const { club } = raw;
  if (typeof club === "string" && club.trim()) out.club = club.trim().slice(0, 22);
  out.skill = number(raw["skill"], 0, 3) ?? out.skill;
  out.league = number(raw["league"], 0, 3) ?? 0;
  out.minutes = number(raw["minutes"], 1, 5) ?? out.minutes;
  out.size = (number(raw["size"], 1, 3) as 1 | 2 | 3 | null) ?? out.size;
  out.tub = oneOf(raw["tub"], TUB_NAMES, out.tub);
  out.twist = oneOf(raw["twist"], TWIST_NAMES, out.twist);
  out.watch = raw["watch"] !== false;
  out.taught = raw["taught"] === true;
  const drills = object(raw["drills"]);
  for (const { id } of DRILLS) {
    const best = number(drills[id], 0, 999, false);
    if (best !== null) out.drills[id] = best;
  }
  const cups = object(raw["cups"]);
  for (const { id } of CUPS) {
    const rounds = number(cups[id], 0, 3);
    if (rounds !== null) out.cups[id] = rounds;
  }
  for (const [day, points] of Object.entries(object(raw["days"]))) {
    const p = number(points, 0, 1e6);
    if (DATE.test(day) && p !== null) out.days[day] = p;
  }
  out.season = parseSeason(raw["season"]);
  // Only what one has won.
  const boat = oneOf(raw["boat"], BOAT_NAMES, out.boat);
  const paint = oneOf(raw["paint"], PAINT_NAMES, out.paint);
  const look = oneOf(raw["ball"], BALL_NAMES, out.ball);
  if (open(out, "boat", boat)) out.boat = boat;
  if (open(out, "paint", paint)) out.paint = paint;
  if (open(out, "ball", look)) out.ball = look;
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
