/** Six toys that want to go somewhere. Nobody has to help them, and nothing is ever too late. */
import type { P3 } from "./room";
import { PLACES, type PlaceId } from "./room";

export const WHO = ["bear", "frog", "bird", "sock", "owl", "snail"] as const;
export type Who = (typeof WHO)[number];
/** What the picture over their head shows. `night`: the lamp out; `ride`: anywhere at all. */
export type Wish = PlaceId | "night" | "ride";

export type Mood =
  /** Has no wish, or keeps it to itself for now. */
  | "idle"
  | "wishing"
  /** On the way into a wagon or out of one. */
  | "boarding"
  | "riding"
  | "leaving"
  /** Its surprise. */
  | "happy";

export interface Passenger {
  readonly who: Who;
  mood: Mood;
  /** Seconds in this mood. */
  time: number;
  wish: Wish;
  pos: Float64Array;
  /** Where it looks, radians, 0 along +z and growing towards +x. */
  yaw: number;
  /** Where a hop began. */
  from: Float64Array;
  to: Float64Array;
  /** Which train and seat while it is on the way there or rides. */
  train: number;
  seat: number;
  /** Distance the train had gone when it got in. */
  since: number;
  /** How often it has arrived. */
  trips: number;
  /** It has told its wish, and has not been there yet. */
  wants: boolean;
}

export const HOME: Readonly<Record<Who, { at: P3; yaw: number; wish: Wish }>> = {
  bear: { at: [-3.4, 0.16, 2.6], yaw: 0.3, wish: "honey" },
  frog: { at: [5.6, 1, 2.4], yaw: -0.2, wish: "water" },
  bird: { at: [1.4, 0.16, -5.6], yaw: 0.2, wish: "high" },
  sock: { at: [-6.4, 0.16, -4.6], yaw: 0.7, wish: "curtain" },
  owl: { at: [-1.6, 0, -13.6], yaw: 0.1, wish: "night" },
  snail: { at: [8.8, 0.16, 5.6], yaw: -0.8, wish: "ride" },
};
/** Where somebody stands who has arrived: beside the thing, one place for each. */
export function standAt(place: PlaceId, who: Who): P3 {
  const { at, r } = PLACES[place];
  const turn: Readonly<Record<PlaceId, number>> = {
    honey: 0.4,
    water: 2.4,
    high: 0.2,
    curtain: 0.6,
    box: 2.6,
  };
  const a = turn[place] + (who === "frog" && place === "water" ? 0 : WHO.indexOf(who) * 0.62 - 1.2);
  // The frog goes where its wish says: into the water.
  if (who === "frog" && place === "water") return [at[0], at[1] + 0.95, at[2]];
  const d = r + 1;
  return [at[0] + Math.sin(a) * d, at[1], at[2] + Math.cos(a) * d];
}

/** How near a train has to come. */
export const PICK_UP = 2.3;
export const ARRIVE = 3.6;
/** Seconds of a hop, of a surprise, and until there is a new wish. */
export const HOP = 0.75;
export const JOY = 9;
const REST = 40;
/** As many wish at a time: a child chooses between two, not between six. */
const AT_ONCE = 2;
/** The snail wants to see something of the world. */
export const TOUR = 26;

export const passengers = (): Passenger[] =>
  WHO.map((who) => {
    const { at, yaw, wish } = HOME[who];
    return {
      who,
      mood: "idle",
      time: 0,
      wish,
      pos: Float64Array.from(at),
      yaw,
      from: Float64Array.from(at),
      to: Float64Array.from(at),
      train: -1,
      seat: 0,
      since: 0,
      trips: 0,
      wants: false,
    };
  });

export function set(p: Passenger, mood: Mood): void {
  p.mood = mood;
  p.time = 0;
}

/** Gives wishes to those who are due, in the order of `WHO`. True when somebody has a new one. */
export function wishes(all: readonly Passenger[], night: boolean): Passenger | null {
  const busy = all.filter(
    (p) => p.mood === "wishing" || p.mood === "riding" || p.mood === "boarding",
  );
  if (busy.length >= AT_ONCE) return null;
  const due = all.filter(
    (p) => p.mood === "idle" && p.time > (p.trips === 0 ? 2 : REST) && !(p.who === "owl" && night),
  );
  // First those who have not been anywhere.
  const next = due.toSorted((a, b) => a.trips - b.trips)[0];
  if (!next) return null;
  if (next.trips > 0) next.wish = another(next);
  next.wants = true;
  set(next, "wishing");
  return next;
}

const TOURS: readonly PlaceId[] = ["honey", "high", "water", "box", "curtain"];
/** Later on they want to see where the others went. */
function another(p: Passenger): Wish {
  if (p.who === "owl") return "night";
  if (p.who === "snail") return "ride";
  const near = TOURS.filter((id) => {
    const { at } = PLACES[id];
    return Math.hypot(at[0] - p.pos[0]!, at[1] - p.pos[1]!, at[2] - p.pos[2]!) > 5;
  });
  return near[p.trips % near.length]!;
}
