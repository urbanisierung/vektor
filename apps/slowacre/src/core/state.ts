/** All that a farm is, as plain data: this is what is kept. */
import type { BuildingId, CatchId, CropId, FindId, Item, Place, ToolId, Weather } from "./goods";
import { CROP_IDS, TOOL_IDS } from "./goods";
import { type PersonId, PERSON_IDS } from "./people";
import { BERTHS, PLATES } from "./shell";
import type { Trait } from "./villages";

export interface Bed {
  crop: CropId | null;
  /** Days grown. */
  grown: number;
  wet: boolean;
}
export interface PlateState {
  open: boolean;
  kind: BuildingId | null;
  /** Twelve, or none. */
  beds: Bed[];
  /** Days until tubs, hives or ducks have something; what lies ready. */
  wait: number;
  ready: number;
}
/** How far somebody is: unknown, on board and not yet spoken to, a guest without a house, at home. */
export const Bond = { none: 0, new: 1, guest: 2, home: 3 } as const;
export interface Friend {
  bond: number;
  /** The next of the scenes, and whether it has been told that something is wanted. */
  scene: number;
  asked: boolean;
  /** From this day on there is something new. */
  from: number;
  /** Last day they were spoken to, and how many of their sayings are used up. */
  talked: number;
  said: number;
}
export interface Road {
  place: Place;
  name: string;
  miles: number;
  trait: Trait;
  /** Which two of the place's villages. */
  villages: readonly [number, number];
  /** Whether the player has heard what is special about it. */
  known: boolean;
}
export interface Gifts {
  crop: CropId | null;
  find: FindId | null;
  catch: CatchId | null;
}
export interface Market {
  place: Place;
  village: number;
  /** She goes on at this hour of this day. */
  day: number;
  hour: number;
  order: { item: Item; count: number; why: string; pays: number } | null;
  /** Seeds that are for sale. */
  seeds: CropId[];
  boards: number;
}
export interface Mark {
  x: number;
  z: number;
}
export interface State {
  seed: number;
  /** Counted from 0. */
  round: number;
  /** From 1, on through all rounds. */
  day: number;
  /** 6 to 23. */
  hour: number;
  /** The roads that were taken in this round; the last is the one that she is on. */
  roads: Road[];
  miles: number;
  /** What there is to choose at the end of this road, and what was chosen, -1: nothing yet. */
  forks: Road[];
  turn: number;
  /** 0 she stands, 1 she ambles, 2 she walks. */
  pace: number;
  /** Too tired: she stands until she likes to go on. */
  resting: boolean;
  weather: Weather;
  // Marrow, 0 to 100 each; trust has no end.
  tired: number;
  thirst: number;
  comfort: number;
  trust: number;
  /** What was done for her today. */
  scratched: number;
  sung: boolean;
  treat: number;
  // The farm.
  barrel: number;
  can: number;
  buttons: number;
  boards: number;
  bag: Partial<Record<Item, number>>;
  seeds: Record<CropId, number>;
  /** Kinds of seed that one has ever seen: they can be ordered by post. */
  seen: CropId[];
  pick: CropId;
  tools: Record<ToolId, number>;
  plates: PlateState[];
  berths: (PersonId | null)[];
  friends: Record<PersonId, Friend>;
  /** By leg. */
  chest: Gifts[];
  /** Harvested in this place, and happy here. */
  here: CropId[];
  itches: Mark[];
  finds: (Mark & { id: FindId })[];
  market: Market | null;
  /** The village that comes next on this road, 2 when both are passed. */
  next: number;
  letter: string;
  read: string[];
  /** Lies beside Hob: the last evening. */
  arrived: boolean;
  /** Things that Hob has been given in all rounds. */
  hob: number;
  /** Where the player stands. */
  x: number;
  z: number;
  /** For the book. */
  found: Item[];
  eaten: number;
  walked: number;
  earned: number;
}

export const emptyBeds = (): Bed[] =>
  Array.from({ length: 12 }, () => ({ crop: null, grown: 0, wet: false }));
const record = <K extends string, V>(keys: readonly K[], make: (key: K) => V): Record<K, V> =>
  Object.fromEntries(keys.map((k) => [k, make(k)])) as Record<K, V>;

export function freshState(seed: number): State {
  return {
    seed,
    round: 0,
    day: 1,
    hour: 6,
    roads: [],
    miles: 0,
    forks: [],
    turn: -1,
    pace: 2,
    resting: false,
    weather: "clear",
    tired: 20,
    thirst: 20,
    comfort: 45,
    trust: 0,
    scratched: 0,
    sung: false,
    treat: 0,
    barrel: 40,
    can: 8,
    buttons: 30,
    boards: 4,
    bag: {},
    seeds: record(CROP_IDS, (c) => (c === "marshbeet" ? 14 : c === "paperleaf" ? 4 : 0)),
    seen: ["marshbeet", "paperleaf"],
    pick: "marshbeet",
    tools: record(TOOL_IDS, () => 0),
    plates: PLATES.map((_, i) => ({
      open: i < 3,
      kind: i === 2 ? "field" : null,
      beds: i === 2 ? emptyBeds() : [],
      wait: 0,
      ready: 0,
    })),
    berths: BERTHS.map(() => null),
    friends: record(PERSON_IDS, () => ({
      bond: 0,
      scene: 0,
      asked: false,
      from: 0,
      talked: 0,
      said: 0,
    })),
    chest: [],
    here: [],
    itches: [],
    finds: [],
    market: null,
    next: 0,
    letter: "first",
    read: [],
    arrived: false,
    hob: 0,
    x: 0,
    z: -4,
    found: [],
    eaten: 0,
    walked: 0,
    earned: 0,
  };
}
