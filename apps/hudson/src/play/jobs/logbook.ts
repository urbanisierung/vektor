/**
 * The pilot's logbook, kept in the browser beside the finds and medals of `progress.ts`: hours, landings, places, jobs, the flight
 * of the day, and awards. Old saves have none of it and begin an empty one.
 */
import { PLACES } from "../../places";
import { SKIES, type SkyKind } from "../../weather";
import { type JobKind, KINDS, LEVELS } from "./job";

export const LOGBOOK_KEY = "hudson.logbook";
/** Lines and days that are kept. */
const LINES = 40;
const DAYS = 400;

export interface Line {
  /** Day of UTC, days since 1970. */
  day: number;
  /** What it was, as said when it ended. */
  title: string;
  place: string;
  aircraft: number;
  seconds: number;
  score: number;
  medal: 0 | 1 | 2 | 3;
}
export interface Day {
  score: number;
  medal: 0 | 1 | 2 | 3;
  seconds: number;
  tries: number;
}
export interface Logbook {
  /** Seconds in the air and landings, by `Aircraft`. */
  seconds: [number, number, number];
  landings: [number, number, number];
  metres: number;
  /** Ids of places where one has landed. */
  places: string[];
  /** Skies in which one has. */
  skies: string[];
  /** Softest touch-down on wheels, m/s; 0: none yet. */
  softest: number;
  points: number;
  jobs: number;
  /** Best medal by kind of job. */
  kinds: Partial<Record<JobKind, 1 | 2 | 3>>;
  /** Flights of the day by their day. */
  days: Record<string, Day>;
  awards: string[];
  lines: Line[];
}

export const dayOf = (now: number): number => Math.floor(now / 86_400_000);
export const dateOf = (day: number): string =>
  new Date(day * 86_400_000).toISOString().slice(0, 10);

/** Points from which one is it. Each one opens a level of jobs. */
export const RANKS = [
  { from: 0, name: "Trainee" },
  { from: 250, name: "Pilot" },
  { from: 800, name: "Mail pilot" },
  { from: 1800, name: "Senior pilot" },
  { from: 3500, name: "Captain" },
  { from: 6500, name: "Old hand" },
] as const;
export const rankOf = (points: number): number => {
  let rank = 0;
  while (rank + 1 < RANKS.length && points >= RANKS[rank + 1]!.from) rank++;
  return rank;
};
/** The hardest jobs that one is offered. */
export const levelOf = (points: number): number => Math.min(LEVELS, rankOf(points) + 1);
export const pointsFor = (score: number, level: number): number =>
  Math.round(score * (0.75 + 0.25 * level));

/** What a landing was like, for the awards. */
export interface Touchdown {
  aircraft: number;
  /** m/s downwards. */
  sink: number;
  /** m/s that the wind blew across. */
  across: number;
  /** 0 by day .. 1 at night, `Weather.lamps`. */
  lamps: number;
  sky: SkyKind;
  place: string;
}

/** Each says what it takes. */
export const AWARDS = {
  first: { name: "First landing", rule: "Land, anywhere." },
  feather: { name: "Feather", rule: "Touch down on wheels with less than 0.4 m/s." },
  three: { name: "Three of a kind", rule: "Land the Kite, the Heron and the Wasp." },
  across: { name: "Across the wind", rule: "Land the Kite with 10 knots from the side." },
  night: { name: "By lamplight", rule: "Land after dark." },
  skies: { name: "All weathers", rule: "Land in rain, in snow and in fog." },
  buzzard: {
    name: "Like a buzzard",
    rule: "Climb 200 m with the engine idle, on warm air or along a slope. Not the Wasp.",
  },
  places: { name: "Known in five places", rule: "Land in five places of the menu." },
  mail: { name: "Twenty-five jobs", rule: "Finish 25 jobs." },
  gold: { name: "All-rounder", rule: "Gold in every kind of job." },
  week: { name: "Seven days", rule: "Fly the flight of the day on seven days." },
  hours: { name: "Ten hours", rule: "Ten hours in the air." },
} as const;
export type Award = keyof typeof AWARDS;
const NAMES = Object.keys(AWARDS) as Award[];

const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const number = (v: unknown, most: number): number =>
  typeof v === "number" && v >= 0 && v <= most ? v : 0;
const whole = (v: unknown, most: number): number => Math.floor(number(v, most));
const three = (v: unknown, most: number): [number, number, number] => {
  const list: unknown[] = Array.isArray(v) ? v : [];
  return [number(list[0], most), number(list[1], most), number(list[2], most)];
};
const known = (v: unknown, of: readonly string[]): string[] =>
  Array.isArray(v) ? of.filter((id) => v.includes(id)) : [];
const isMedal = (v: unknown): v is 0 | 1 | 2 | 3 => v === 0 || v === 1 || v === 2 || v === 3;

/** From storage: anything may be in it. */
export function parseLogbook(text: string | null): Logbook {
  let raw: Record<string, unknown> = {};
  try {
    raw = object(JSON.parse(text ?? "{}"));
  } catch {
    // An empty one.
  }
  const kinds: Logbook["kinds"] = {};
  const from = object(raw["kinds"]);
  for (const kind of KINDS) {
    const medal = from[kind];
    if (isMedal(medal) && medal > 0) kinds[kind] = medal as 1 | 2 | 3;
  }
  const days: Logbook["days"] = {};
  for (const [day, v] of Object.entries(object(raw["days"]))) {
    const { score, medal, seconds, tries } = object(v);
    if (/^\d{5}$/.test(day) && isMedal(medal))
      days[day] = {
        score: whole(score, 100),
        medal,
        seconds: whole(seconds, 86_400),
        tries: Math.max(1, whole(tries, 9999)),
      };
  }
  const lines = (Array.isArray(raw["lines"]) ? raw["lines"] : []).flatMap((v: unknown): Line[] => {
    const { day, title, place, aircraft, seconds, score, medal } = object(v);
    if (typeof title !== "string" || !isMedal(medal)) return [];
    if (!PLACES.some((p) => p.id === place)) return [];
    return [
      {
        day: whole(day, 99_999),
        title: title.slice(0, 80),
        place: place as string,
        aircraft: whole(aircraft, 2),
        seconds: whole(seconds, 86_400),
        score: whole(score, 100),
        medal,
      },
    ];
  });
  const landings = three(raw["landings"], 1e6).map(Math.floor) as [number, number, number];
  return {
    seconds: three(raw["seconds"], 1e8),
    landings,
    metres: number(raw["metres"], 1e11),
    places: known(
      raw["places"],
      PLACES.map((p) => p.id),
    ),
    skies: known(raw["skies"], Object.keys(SKIES)),
    softest: number(raw["softest"], 20),
    points: whole(raw["points"], 1e7),
    jobs: whole(raw["jobs"], 1e6),
    kinds,
    days,
    awards: known(raw["awards"], NAMES),
    lines: lines.slice(0, LINES),
  };
}

const add = (list: string[], id: string): void => {
  if (!list.includes(id)) list.push(id);
};

type Store = Pick<Storage, "getItem" | "setItem">;

export function createLogbook(store: Store | null, now: () => number = Date.now) {
  let text: string | null = null;
  try {
    text = store?.getItem(LOGBOOK_KEY) ?? null;
  } catch {
    // Without storage it lasts as long as the page.
  }
  const data = parseLogbook(text);
  let changed = false;
  const save = (): void => {
    changed = false;
    try {
      store?.setItem(LOGBOOK_KEY, JSON.stringify(data));
    } catch {
      // As above.
    }
  };
  const has = (award: Award): boolean => data.awards.includes(award);
  /** What has just been earned. */
  const honour = (checks: Partial<Record<Award, boolean>>): Award[] => {
    const won = NAMES.filter((award) => checks[award] && !has(award));
    data.awards.push(...won);
    return won;
  };
  return {
    data: data as Readonly<Logbook>,
    has,
    /** Once per frame in the air: no allocation, and nothing is saved. */
    fly(aircraft: number, dt: number, metres: number): void {
      data.seconds[aircraft as 0 | 1 | 2] += dt;
      data.metres += metres;
      changed = true;
    },
    land(t: Touchdown): Award[] {
      data.landings[t.aircraft as 0 | 1 | 2]++;
      add(data.places, t.place);
      add(data.skies, t.sky);
      if (t.aircraft === 0 && t.sink > 0 && (data.softest === 0 || t.sink < data.softest))
        data.softest = Math.round(t.sink * 100) / 100;
      const won = honour({
        first: true,
        feather: t.aircraft === 0 && t.sink < 0.4,
        three: data.landings.every((n) => n > 0),
        across: t.aircraft === 0 && t.across >= 5.1,
        night: t.lamps > 0.9,
        skies: ["rain", "snow", "fog"].every((sky) => data.skies.includes(sky)),
        places: data.places.length >= 5,
        hours: data.seconds[0] + data.seconds[1] + data.seconds[2] >= 36_000,
      });
      save();
      return won;
    },
    /** Without an engine up and up. */
    soared(): Award[] {
      const won = honour({ buzzard: true });
      if (won.length > 0) save();
      return won;
    },
    /** A job is done. `day`: it was the flight of that day. */
    finish(
      job: { title: string; place: string; aircraft: number; kind: JobKind; level: number },
      result: { score: number; medal: 0 | 1 | 2 | 3; seconds: number },
      day: number | null = null,
    ): { points: number; rank: number; promoted: boolean; awards: Award[] } {
      const before = rankOf(data.points);
      const points = pointsFor(result.score, job.level);
      data.points += points;
      data.jobs++;
      const { medal, score } = result;
      const seconds = Math.round(result.seconds);
      if (medal > (data.kinds[job.kind] ?? 0)) data.kinds[job.kind] = medal as 1 | 2 | 3;
      if (day !== null) {
        const old = data.days[day];
        const best = !old || score > old.score ? { score, medal, seconds } : old;
        data.days[day] = {
          score: best.score,
          medal: best.medal,
          seconds: best.seconds,
          tries: (old?.tries ?? 0) + 1,
        };
        const all = Object.keys(data.days).toSorted();
        for (const gone of all.slice(0, Math.max(0, all.length - DAYS))) delete data.days[gone];
      }
      data.lines.unshift({
        day: dayOf(now()),
        title: job.title,
        place: job.place,
        aircraft: job.aircraft,
        seconds,
        score,
        medal,
      });
      data.lines.length = Math.min(LINES, data.lines.length);
      const awards = honour({
        mail: data.jobs >= 25,
        gold: KINDS.every((kind) => data.kinds[kind] === 3),
        week: Object.keys(data.days).length >= 7,
      });
      save();
      const rank = rankOf(data.points);
      return { points, rank, promoted: rank > before, awards };
    },
    /** What has been flown since the last time, if anything. */
    keep(): void {
      if (changed) save();
    },
  };
}
export type Book = ReturnType<typeof createLogbook>;
