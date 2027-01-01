/**
 * Jobs: short flights with something to take care of. A job is made from its code alone, `como.mail.1.2.17`, so that everybody
 * who has the code flies the same: place, kind, aircraft (`Aircraft`), level 1..5 and a number.
 */
import type { Site } from "@vektor/hudson-wasm";
import type { Sight } from "../../landmarks/list";
import { type Place, PLACES } from "../../places";
import type { SkyKind } from "../../weather";
import { between, type Chance, chanceOf, pick } from "./random";
import { type Field, fieldsOf, landingsOf } from "./sites";

export const KINDS = ["mail", "guests", "photos", "search", "express"] as const;
export type JobKind = (typeof KINDS)[number];
export const LEVELS = 5;

/** What there is to do at a place. `find`: something is there, and only the area is known. */
export interface Stop {
  kind: "land" | "pass" | "photo" | "find";
  name: string;
  /** Metres; `y` is the top of what stands there. */
  x: number;
  y: number;
  z: number;
  radius: number;
  /** Heading of a runway or a stretch of water to land along, radians; without it from anywhere. */
  along?: number;
  /** Where one looks first, `find` only. */
  area?: { x: number; z: number; radius: number };
}
export interface Job {
  code: string;
  place: Place;
  kind: JobKind;
  aircraft: number;
  level: number;
  title: string;
  about: string;
  from: { x: number; y: number; z: number; heading: number };
  stops: readonly Stop[];
  /** In which it is to be done; 0: nobody waits. */
  seconds: number;
  /** Share of their comfort that the guests want to keep; 0: nobody is aboard. */
  comfort: number;
  sky: SkyKind;
  hour: number;
  /** `Settings.air` while it lasts. */
  air: number;
}
/** What the land is like. */
export interface Land {
  ground(x: number, z: number): number;
  water(x: number, z: number): boolean;
  /** `siteOf` of the wasm package. */
  site(task: number): Site | null;
}

/** Metres per second that one covers, with the way round corners. By `Aircraft`. */
const CRUISE = [52, 47, 42] as const;
/** Seconds for a landing until it stands. */
const LANDING = [130, 100, 60] as const;
/** Share of the time that a brisk flight takes, by level. */
const ROOM = [1.7, 1.55, 1.45, 1.35, 1.3] as const;
const HURRY = [1.35, 1.28, 1.22, 1.17, 1.12] as const;
const COMFORT = [0.5, 0.6, 0.68, 0.75, 0.8] as const;
const AIR = [0.4, 0.6, 0.8, 1, 1.2] as const;

type View = readonly [number, number, number];

const far = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.z - b.z);
const bearing = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.atan2(b.x - a.x, a.z - b.z);

/** Metres from a straight way to a point. */
export function past(
  a: { x: number; z: number },
  b: { x: number; z: number },
  p: { x: number; z: number },
): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1);
  const s = Math.max(0, Math.min(1, t));
  return Math.hypot(a.x + dx * s - p.x, a.z + dz * s - p.z);
}
/** No job leads close to the place that a city keeps quiet, see `Place.avoid`. */
const QUIET = 700;
const clear = (place: Place, a: { x: number; z: number }, b: { x: number; z: number }): boolean =>
  !place.avoid || past(a, b, place.avoid) > place.avoid.radius + QUIET;

export const kindsFor = (place: Place, aircraft: number): JobKind[] =>
  KINDS.filter((kind) =>
    kind === "photos"
      ? place.sights.length >= 4
      : kind === "search"
        ? place.labels.some((l) => l.water)
        : landingsOf(place, aircraft).length > 0,
  );

export const codeOf = (
  place: Place,
  kind: JobKind,
  aircraft: number,
  level: number,
  number: number,
): string => `${place.id}.${kind}.${aircraft}.${level}.${number}`;

export function readCode(code: string | null) {
  const [id, kind, ...rest] = (code ?? "").split(".");
  const place = PLACES.find((p) => p.id === id);
  if (!place || rest.length !== 3 || rest.some((v) => !/^\d{1,9}$/.test(v))) return null;
  const [aircraft, level, number] = rest.map(Number) as [number, number, number];
  if (aircraft > 2 || level < 1 || level > LEVELS) return null;
  const known = kindsFor(place, aircraft).find((k) => k === kind);
  return known ? { place, kind: known, aircraft, level, number } : null;
}

const CARGO = [
  "A sack of letters",
  "A crate of books",
  "Fresh bread, still warm",
  "A repaired violin",
  "Seedlings for a garden",
  "A box of old photographs",
  "Spare parts for a ferry",
  "A birthday cake",
] as const;
const URGENT = [
  "The surgery waits for a part of its X-ray machine",
  "The orchestra plays tonight, and the scores are still aboard",
  "The ship sails soon, and its charts are still aboard",
  "The film crew waits for its one good lens",
  "A vet waits for a vaccine that has to stay cold",
] as const;
const GUESTS = [
  "Two grandparents on their first flight",
  "A couple on their honeymoon",
  "A painter with an open sketchbook",
  "A beekeeper with a hive on their lap",
  "A pastry cook with a tower of meringue",
  "A class prize winner who gets airsick on swings",
] as const;
const LOST = [
  "A string of orange floats has come loose from its mooring",
  "The rowing club has lost the floats of its course",
  "The floats of a survey drift somewhere out there",
] as const;

/** Sky and hour: easy ones first. */
function heaven(chance: Chance, kind: JobKind, level: number): { sky: SkyKind; hour: number } {
  const looks = kind === "photos" || kind === "search";
  const skies: readonly SkyKind[] =
    level === 1
      ? ["clear", "scattered"]
      : level === 2
        ? ["scattered", "clear", "scattered"]
        : level === 3 || looks
          ? ["scattered", "overcast"]
          : level === 4
            ? ["overcast", "rain", "scattered"]
            : ["rain", "snow", "fog", "overcast"];
  const late = level >= 4 && !looks && chance() < 0.4;
  const hour = late ? between(chance, 18.5, 21.5) : between(chance, 9.5, level > 2 ? 17 : 15.5);
  return { sky: pick(chance, skies), hour: Math.round(hour * 4) / 4 };
}

/** Metres of the last straight line before a runway. */
const FINAL = 1600;
/** Metres that are too many between two stops. */
const LONG = 9000;

/** The sights one passes, one after another, each some kilometres from the last. */
function round(
  chance: Chance,
  place: Place,
  from: { x: number; z: number },
  count: number,
  used: Set<Sight>,
  /** Where it goes afterwards. */
  then?: { x: number; z: number },
): Sight[] {
  const out: Sight[] = [];
  let at = from;
  for (let i = 0; i < count; i++) {
    const free = place.sights.filter(
      (s) =>
        !used.has(s) &&
        clear(place, at, s) &&
        // What lies beside the goal is seen anyway.
        (!then || (far(s, then) > 1200 && clear(place, s, then))),
    );
    if (free.length === 0) break;
    const near = free.filter(
      (s) => far(at, s) > 1500 && far(at, s) < 6000 && (!then || far(s, then) < LONG),
    );
    const closest = free.reduce((a, b) =>
      Math.abs(far(at, a) - 2500) <= Math.abs(far(at, b) - 2500) ? a : b,
    );
    // Rather one thing less than a long way for it.
    if (near.length === 0 && (then || (i > 0 && far(at, closest) > LONG))) break;
    const next = near.length > 0 ? pick(chance, near) : closest;
    used.add(next);
    out.push(next);
    at = next;
  }
  return out;
}

/** Water with room around it, near one of the waters that have a name. */
function adrift(
  chance: Chance,
  place: Place,
  land: Land,
): { x: number; z: number; name: string } | null {
  const waters = place.labels.filter((l) => l.water);
  for (let tries = 0; tries < 400; tries++) {
    const by = pick(chance, waters);
    const turn = chance() * Math.PI * 2;
    // Around small lakes wide throws only find land.
    const away = chance() * (400 + tries * 6);
    const x = by.x + Math.sin(turn) * away;
    const z = by.z + Math.cos(turn) * away;
    if (Math.max(Math.abs(x), Math.abs(z)) > 18_000) continue;
    if (place.avoid && far({ x, z }, place.avoid) < place.avoid.radius + 1500) continue;
    let open = land.water(x, z);
    for (let i = 0; i < 8 && open; i++)
      open = land.water(x + Math.sin((i * Math.PI) / 4) * 90, z + Math.cos((i * Math.PI) / 4) * 90);
    if (open) return { x, z, name: by.name };
  }
  return null;
}

/** Metres that it is longer to come in along a runway, from the end that is closer, than straight. */
function detour(at: { x: number; z: number }, stop: Stop): number {
  if (stop.along === undefined) return 0;
  let least = Infinity;
  for (const s of [-1, 1]) {
    const final = {
      x: stop.x + s * Math.sin(stop.along) * FINAL,
      z: stop.z - s * Math.cos(stop.along) * FINAL,
    };
    least = Math.min(least, far(at, final) + FINAL);
  }
  return least - far(at, stop);
}

/** High enough over what lies on the first kilometres. */
function begin(place: Place, land: Land, view: View, to: Stop) {
  const at = { x: view[0], z: view[2] };
  const goal = to.area ?? to;
  const heading = bearing(at, goal);
  let y = view[1];
  // Straight ahead it clears every ridge while it climbs a little: a job is no maze.
  const whole = far(at, goal);
  for (let d = 0; d <= whole; d += 100) {
    const p = { x: at.x + Math.sin(heading) * d, z: at.z - Math.cos(heading) * d };
    y = Math.max(y, land.ground(p.x, p.z) + 220 - d * 0.03);
  }
  const reach = Math.min(4000, whole);
  const ahead = {
    x: at.x + Math.sin(heading) * reach,
    z: at.z - Math.cos(heading) * reach,
  };
  for (const s of place.sights)
    if (past(at, ahead, s) < 500) y = Math.max(y, Math.min(s.height, 450) + 60);
  return { x: at.x, y: Math.round(y), z: at.z, heading };
}

const passing = (s: Sight, kind: "pass" | "photo"): Stop => ({
  kind,
  name: s.name,
  x: s.x,
  y: s.height,
  z: s.z,
  radius: kind === "pass" ? 700 : 1600,
});
const landing = (f: Field): Stop => ({
  kind: "land",
  name: f.name,
  x: f.x,
  y: f.y,
  z: f.z,
  radius: f.radius,
  ...(f.heading >= 0 && { along: (f.heading * Math.PI) / 180 }),
});

/** Null if the code says nothing. On the page of the job's own place only: it needs the land. */
export function makeJob(code: string, land: Land): Job | null {
  const says = readCode(code);
  if (!says) return null;
  const { place, aircraft, level } = says;
  let { kind } = says;
  const chance = chanceOf(code);
  const fields = fieldsOf(place, aircraft, land.site);
  const spot = kind === "search" ? adrift(chance, place, land) : null;
  if (kind === "search" && !spot) kind = "photos";
  const used = new Set<Sight>();
  const stops: Stop[] = [];
  let title: string;
  let about: string;
  /** Where it begins: where one sees some sight well, or else anywhere over the land. */
  const start = (to: { x: number; z: number }, least: number, most: number): View => {
    const good = place.sights.filter((s) => {
      const from = { x: s.view[0], z: s.view[2] };
      const d = far(from, to);
      return d > least && d < most && clear(place, from, to);
    });
    if (good.length > 0) {
      const chosen = pick(chance, good);
      used.add(chosen);
      return chosen.view;
    }
    for (let tries = 0; ; tries++) {
      const turn = chance() * Math.PI * 2;
      const away = between(chance, least + 1000, most * 0.8);
      const from = { x: to.x + Math.sin(turn) * away, z: to.z + Math.cos(turn) * away };
      const on = Math.max(Math.abs(from.x), Math.abs(from.z)) < 18_500;
      if (tries > 99 || (on && clear(place, from, to)))
        return [from.x, land.ground(from.x, from.z) + 300, from.z];
    }
  };
  let first: View;
  if (spot) {
    const radius = 700 + 260 * level;
    const turn = chance() * Math.PI * 2;
    const off = Math.sqrt(chance()) * radius * 0.7;
    const area = { x: spot.x + Math.sin(turn) * off, z: spot.z + Math.cos(turn) * off, radius };
    first = start(area, 2500, 8000);
    stops.push({
      kind: "find",
      name: spot.name,
      x: spot.x,
      y: land.ground(spot.x, spot.z),
      z: spot.z,
      radius: 260,
      area,
    });
    title = `Lost on the water: ${spot.name}`;
    about = `${pick(chance, LOST)}. Look for it and fly past low.`;
  } else if (kind === "photos") {
    // One that has another near by.
    const some = place.sights.filter((a) => {
      const from = { x: a.view[0], z: a.view[2] };
      return place.sights.some(
        (b) => a !== b && far(from, b) > 1500 && far(from, b) < 6000 && clear(place, from, b),
      );
    });
    const sight = pick(chance, some.length > 0 ? some : place.sights);
    used.add(sight);
    first = sight.view;
    const from = { x: first[0], z: first[2] };
    const all = round(chance, place, from, level < 3 ? 2 : 3, used);
    stops.push(...all.map((s) => passing(s, "photo")));
    title = `Pictures for a calendar`;
    about = `Wanted: ${all.map((s) => s.name).join(", ")}. Large, in the middle, and level.`;
  } else {
    const goal = pick(chance, fields);
    first = start(goal, 3500, 10_000);
    const from = { x: first[0], z: first[2] };
    if (kind === "guests") {
      const all = round(chance, place, from, level < 3 ? 1 : 2, used, goal);
      stops.push(...all.map((s) => passing(s, "pass")));
      title = `Guests for ${goal.name}`;
      about = `${pick(chance, GUESTS)}. Gentle turns, no bumps, a soft landing${
        all.length > 0 ? `, and a look at ${all.map((s) => s.name).join(" and ")}` : ""
      }.`;
    } else if (kind === "express") {
      title = `In a hurry to ${goal.name}`;
      about = `${pick(chance, URGENT)}. Straight there and down.`;
    } else {
      const other = fields.filter((f) => f !== goal && far(f, goal) < 12_000);
      if (level >= 3 && other.length > 0) {
        const way = pick(chance, other);
        if (far(from, way) < 12_000 && clear(place, from, way) && clear(place, way, goal))
          stops.push(landing(way));
      }
      title = `Mail to ${goal.name}`;
      about = `${pick(chance, CARGO)}${stops.length > 0 ? `, by way of ${stops[0]!.name}` : ""}.`;
    }
    stops.push(landing(goal));
  }
  const from = begin(place, land, first, stops[0]!);
  let at: { x: number; z: number } = from;
  let height = from.y;
  let brisk = 0;
  for (const s of stops) {
    const to = s.area ?? s;
    // A mountain on the way takes as long as the climb, a start high up as long as the way down.
    const climb = Math.max(0, s.y + 60 - height) / 2.8;
    const drop = Math.max(0, height - s.y - 60) / 6;
    brisk += Math.max((far(at, to) + detour(at, s)) / CRUISE[aircraft]!, climb, drop);
    height = Math.max(200, s.y + 60);
    brisk +=
      s.kind === "land"
        ? LANDING[aircraft]!
        : s.area
          ? // Up and down over the area, half a kilometre seen on either side.
            (Math.PI * s.area.radius ** 2) / (CRUISE[aircraft]! * 1000) + 30
          : 0;
    at = to;
  }
  // Off again after a landing on the way.
  brisk += 60 * (stops.filter((s) => s.kind === "land").length - 1 > 0 ? 1 : 0);
  const room = kind === "express" ? HURRY : ROOM;
  const waits = kind !== "photos" && kind !== "guests";
  return {
    code,
    place,
    kind,
    aircraft,
    level,
    title,
    about,
    from,
    stops,
    seconds: waits ? Math.round((brisk * room[level - 1]!) / 10) * 10 : 0,
    comfort: kind === "guests" ? COMFORT[level - 1]! : 0,
    ...heaven(chance, kind, level),
    air: AIR[level - 1]!,
  };
}
