/** The jobs on offer, the flight of the day, and its result as text to pass on. */
import { type Place, PLACES } from "../../places";
import { codeOf, kindsFor, KINDS, type JobKind, readCode } from "./job";
import { dateOf, dayOf, type Logbook, levelOf } from "./logbook";
import { chanceOf, pick } from "./random";
import { minutes, type Result } from "./run";

export const KIND_NAMES: Readonly<Record<JobKind, string>> = {
  mail: "Mail",
  guests: "Guests",
  photos: "Photographs",
  search: "A search",
  express: "Against the clock",
};
const AIRCRAFT = ["Kite", "Heron", "Wasp"] as const;

/** Of one aircraft at a place, by a number that anybody may count up. */
const offer = (place: Place, aircraft: number, level: number, number: number, not: JobKind[]) => {
  const chance = chanceOf(`${place.id} ${aircraft} ${number}`);
  const kinds = kindsFor(place, aircraft);
  const fresh = kinds.filter((k) => !not.includes(k));
  return { kind: pick(chance, fresh.length > 0 ? fresh : kinds), number, level, place, aircraft };
};

/**
 * Three jobs: two here with the aircraft one sits in, the second a little harder where one may, and one somewhere else, at a place
 * where one has not landed yet if there is one. They change with every job done and with `turn`.
 */
export function offers(
  here: Place,
  aircraft: number,
  book: Pick<Logbook, "points" | "jobs" | "places">,
  turn = 0,
): string[] {
  const level = levelOf(book.points);
  const number = book.jobs * 31 + turn * 7 + 1;
  const first = offer(here, aircraft, Math.max(1, level - 1), number, []);
  const second = offer(here, aircraft, level, number + 1, [first.kind]);
  const others = PLACES.filter((p) => p !== here);
  const fresh = others.filter((p) => !book.places.includes(p.id));
  const some = fresh.length > 0 ? fresh : others;
  const away = some[(book.jobs + turn) % some.length]!;
  const third = offer(away, aircraft, level, number + 2, [first.kind, second.kind]);
  return [first, second, third].map((o) => codeOf(o.place, o.kind, o.aircraft, o.level, o.number));
}

const coprime = (a: number, b: number): boolean => (b === 0 ? a === 1 : coprime(b, a % b));

/** The same for everybody on a day of UTC: all kinds and places take turns. */
export function dailyCode(day: number): string {
  const chance = chanceOf(`flight of the day ${day}`);
  // Steps that come to every place before any comes again.
  const step = [7, 9, 11, 13].find((n) => coprime(n, PLACES.length))!;
  const place = PLACES[(day * step) % PLACES.length]!;
  // Whoever has only one of a kind there still gets one that lands, if there is any.
  const able = [0, 1, 2].filter((a) => kindsFor(place, a).length > 2);
  const aircraft = pick(chance, able.length > 0 ? able : [2]);
  const kinds = kindsFor(place, aircraft);
  // Each round one further, or a place would always have the same kind.
  const kind = KINDS[(day + Math.floor(day / PLACES.length)) % KINDS.length]!;
  const level = 2 + Math.floor(chance() * 2);
  return codeOf(place, kinds.includes(kind) ? kind : pick(chance, kinds), aircraft, level, day);
}

/** `2026-12-31` to its day; null for anything else and for days that are still to come. */
export function readDay(text: string | null, now: number): number | null {
  if (!text || !/^\d{4}-\d\d-\d\d$/.test(text)) return null;
  const day = dayOf(Date.parse(`${text}T00:00:00Z`));
  // Elsewhere it may already be tomorrow.
  return Number.isNaN(day) || dateOf(day) !== text || day > dayOf(now) + 1 || day < 20_000
    ? null
    : day;
}

const url = (address: string, place: Place, set: Record<string, string>): string => {
  const to = new URL(address);
  to.search = "";
  to.hash = "";
  // These belong to the player's own page, not to the flight.
  for (const key of ["tier", "fixed", "scale"]) {
    const value = new URL(address).searchParams.get(key);
    if (value !== null) to.searchParams.set(key, value);
  }
  if (place !== PLACES[0]) to.searchParams.set("city", place.id);
  for (const [key, value] of Object.entries(set)) to.searchParams.set(key, value);
  return to.href;
};
/** The page that begins with a job. */
export const jobAddress = (code: string, address: string): string =>
  url(address, readCode(code)!.place, { job: code });
export const dailyAddress = (day: number, address: string): string =>
  url(address, readCode(dailyCode(day))!.place, { daily: dateOf(day) });

/** What a page's address asks for: a job's code and, if it is the flight of a day, that day. */
export function askedFor(
  search: string,
  here: Place,
  now: number,
): { code: string; day: number | null } | null {
  const params = new URLSearchParams(search);
  const day = readDay(params.get("daily"), now);
  const code = day === null ? params.get("job") : dailyCode(day);
  const says = readCode(code);
  return says && says.place === here ? { code: code!, day } : null;
}

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
export const dayText = (day: number): string => {
  const [y, m, d] = dateOf(day).split("-").map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
export const stars = (medal: number): string => "★".repeat(medal) + "☆".repeat(3 - medal);

/** To pass on: what it was, how it went, and where to fly it. */
export function shareText(
  day: number,
  title: string,
  result: Pick<Result, "score" | "medal" | "seconds">,
  address: string,
): string {
  const { place, aircraft } = readCode(dailyCode(day))!;
  // The player's own settings stay at home.
  const link = new URL(address);
  link.search = "";
  return [
    `Hudson, flight of the day, ${dayText(day)}`,
    `${title}, ${place.name}, in the ${AIRCRAFT[aircraft]}`,
    `${stars(result.medal)} ${result.score} of 100, ${minutes(result.seconds)}`,
    dailyAddress(day, link.href),
  ].join("\n");
}
