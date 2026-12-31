/** What stays when the page is closed. It is read back as if a stranger had written it. */
import { COATS, PAINTS } from "./tuning";
import { GOODS } from "./shop";
import { ORDERS } from "./side";
import { JOBS } from "./story";
import { clamp } from "./chance";
import type { Owned, World } from "./world";

export const NAME = "hueandcry";
export interface Kept {
  v: 1;
  sound: number;
  music: number;
  /** The camera neither shakes nor rises. */
  calm: boolean;
  /** Whether the stick or the keys point on the map instead of turning the wheel. */
  compass: boolean;
  station: number;
  taught: boolean;
  city: {
    money: number;
    hour: number;
    day: number;
    coat: number;
    brush: number;
    thumb: boolean;
    painted: boolean;
    colours: boolean;
    farthest: number;
    owned: (keyof Owned)[];
    jumped: number[];
    restored: number[];
    shipped: number[];
    stats: Record<string, number>;
  };
  /** Best strokes of each job: 1 done, 2 the first mark, 4 the second. */
  jobs: Record<string, number>;
  /** Best seconds of each day. */
  days: Record<string, number>;
}
export const fresh = (): Kept => ({
  v: 1,
  sound: 0.8,
  music: 0.6,
  calm: false,
  compass: false,
  station: 0,
  taught: false,
  city: { money: 60, hour: 9.5, day: 0, coat: 0, brush: 0, thumb: false, painted: false, colours: false, farthest: 0, owned: [], jumped: [], restored: [], shipped: [], stats: {} }, // prettier-ignore
  jobs: {},
  days: {},
});
type Loose = Record<string, unknown>;
const record = (v: unknown): Loose => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Loose) : {}); // prettier-ignore
const number = (v: unknown, other: number, min: number, max: number): number =>
  typeof v === "number" && Number.isFinite(v) ? clamp(v, min, max) : other;
const whole = (v: unknown, other: number, min: number, max: number): number =>
  Math.floor(number(v, other, min, max));
const few = (v: unknown, count: number): number[] =>
  Array.isArray(v)
    ? [
        ...new Set(
          v.filter(
            (n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < count,
          ),
        ),
      ]
    : [];

export function parse(text: string | null): Kept {
  const out = fresh();
  let raw: Loose;
  try {
    raw = record(JSON.parse(text ?? "null"));
  } catch {
    return out;
  }
  if (raw.v !== 1) return out;
  out.sound = number(raw.sound, out.sound, 0, 1);
  out.music = number(raw.music, out.music, 0, 1);
  out.calm = raw.calm === true;
  out.compass = raw.compass === true;
  out.taught = raw.taught === true;
  out.station = whole(raw.station, 0, 0, 4);
  const c = record(raw.city);
  const { city } = out;
  city.money = whole(c.money, city.money, 0, 99999);
  city.hour = number(c.hour, city.hour, 0, 23.99);
  city.day = whole(c.day, 0, 0, 1e6);
  city.coat = whole(c.coat, 0, 0, COATS.length - 1);
  city.brush = whole(c.brush, 0, 0, PAINTS.length - 1);
  city.farthest = number(c.farthest, 0, 0, 200);
  city.thumb = c.thumb === true;
  city.painted = c.painted === true;
  city.colours = c.colours === true;
  city.owned = Array.isArray(c.owned) ? GOODS.map((g) => g.id).filter((id) => (c.owned as unknown[]).includes(id)) : []; // prettier-ignore
  city.jumped = few(c.jumped, 6);
  city.restored = few(c.restored, 12);
  city.shipped = few(c.shipped, ORDERS.length);
  for (const [k, v] of Object.entries(record(c.stats))) if (/^[a-z]{2,12}$/.test(k)) city.stats[k] = whole(v, 0, 0, 1e9); // prettier-ignore
  const jobs = record(raw.jobs);
  for (const { id } of JOBS) if (Object.hasOwn(jobs, id)) out.jobs[id] = whole(jobs[id], 1, 1, 7) | 1; // prettier-ignore
  for (const [k, v] of Object.entries(record(raw.days)).slice(-60)) if (/^\d{4}-\d\d-\d\d$/.test(k) && typeof v === "number") out.days[k] = whole(v, 9999, 1, 9999); // prettier-ignore
  return out;
}
/** Sets a city up as it was left. */
export function settle(w: World, kept: Kept): void {
  const { city } = kept;
  w.money = city.money;
  w.hour = city.hour;
  w.day = city.day;
  w.me.coat = city.coat;
  w.me.brush = city.brush;
  w.thumb = city.thumb;
  w.painted = city.painted;
  w.colours = city.colours;
  w.farthest = city.farthest;
  for (const id of city.owned) w.owned[id] = true;
  for (const i of city.jumped) w.jumped.add(i);
  for (const i of city.restored) w.restored.add(i);
  for (const i of city.shipped) w.shipped.add(i);
  for (const id of Object.keys(kept.jobs)) w.done.add(id);
  const stats = w.stats as Record<string, number>;
  for (const k of Object.keys(stats)) stats[k] = city.stats[k] ?? 0;
}
export function note(w: World, kept: Kept): void {
  kept.city = {
    money: w.money,
    hour: Math.round(w.hour * 100) / 100,
    day: w.day,
    coat: w.me.coat,
    brush: w.me.brush,
    thumb: w.thumb && (w.done.has("tide") || w.done.has("finale")),
    painted: w.painted && w.done.has("finale"),
    colours: w.colours && w.done.has("finale"),
    farthest: Math.round(w.farthest * 10) / 10,
    owned: GOODS.map((g) => g.id).filter((id) => w.owned[id]),
    jumped: [...w.jumped],
    restored: [...w.restored],
    shipped: [...w.shipped],
    stats: { ...w.stats },
  };
}
export const strokesOf = (n: number): number => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
export function load(): Kept {
  try {
    return parse(localStorage.getItem(NAME));
  } catch {
    return fresh();
  }
}
export function save(kept: Kept): void {
  try {
    localStorage.setItem(NAME, JSON.stringify(kept));
  } catch {
    // A full or closed store: the game goes on without.
  }
}
