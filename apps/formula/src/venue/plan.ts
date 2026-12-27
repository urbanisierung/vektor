/** What a circuit's venue is made of, placed by `s` and `d` (metres along the road, and right of its centre). One file per circuit. */
import type { Road } from "@vektor/formula-wasm";
import type { Banking } from "./banking";
import type { Bowl } from "./bowl";

export type Side = "left" | "right";

/** The pits lie along a straight. `s` may be negative or beyond the lap. */
export interface Pits {
  side: Side;
  /** From entry to exit of the paved ground. */
  from: number;
  to: number;
  /** Distances from the centre of the road: middle of the fast lane, garage doors, back of the paddock. */
  lane: number;
  doors: number;
  back: number;
  /** Middle of the first garage, and metres from one to the next, along the road. */
  first: number;
  bay: number;
  /** Another roof over the garages: a silver blade, `models/wing.ts`; or two floors of glass with a party on top, `models/boulevard.ts`. */
  roof?: "wing" | "club";
}

export type TribuneKind = "main" | "roofed" | "open";
/** A straight stand of bays, each `BAY` wide. */
export interface Tribune {
  kind: TribuneKind;
  /** Its middle, and metres from the wall to its foot. */
  s: number;
  side: Side;
  behind: number;
  bays: number;
  /** Bays that share one level, where the road climbs. Default all. */
  level?: number;
  /** Radians to the left, away from looking straight at the road. */
  turn?: number;
}
/** Grass where people sit. Metres behind the wall. */
export interface Bank {
  from: number;
  to: number;
  side: Side;
  near: number;
  deep: number;
  /** People per square metre at the best places. */
  crowd: number;
  /** Metres of an earth wall heaped up for them, where the land is flat. */
  high?: number;
}
/** Anything that stands alone. */
export interface Thing {
  model: string;
  s: number;
  side: Side;
  /** Metres from the wall to its origin. */
  behind: number;
  turn?: number;
  /** Width and depth of level ground it needs. Default none: it stands on the land as it is. */
  pad?: readonly [number, number];
}
/** Boards with sponsors behind the wall, facing the cars that come. */
export interface Boards {
  from: number;
  to: number;
  side: Side;
  brand: number;
}
/** Tents, caravans, cars in rows on a meadow: middle in the world, x and z. */
export interface Field {
  kind: "camping" | "parking";
  at: readonly [number, number];
  size: readonly [number, number];
  yaw: number;
}
/** Floodlights along the whole road, by turns on both sides. */
export interface Masts {
  /** Metres of road from one to the next. */
  every: number;
  /** Metres behind the wall. */
  behind: number;
  /** Times the usual light of the lamps under the stands' roofs. */
  roofs: number;
}
export interface Venue {
  pits: Pits;
  tribunes: readonly Tribune[];
  banks: readonly Bank[];
  things: readonly Thing[];
  /** Bridges over the road. */
  bridges: readonly { s: number; model: string }[];
  boards: readonly Boards[];
  /** Marshal posts: their `s` and side. The first is number 1. */
  posts: readonly (readonly [number, Side])[];
  fields: readonly Field[];
  /** Where the helicopter's pad is. */
  helipad: { s: number; side: Side; behind: number };
  /** Where the crowd burns orange smoke before the start and after the flag. */
  flares?: readonly { s: number; side: Side; behind: number }[];
  /** An old banked oval in the woods. */
  banking?: Banking;
  /** Roofs of cloth over the garages and the stands that have a roof. */
  tents?: boolean;
  /** Light for races at night, see masts.ts. */
  masts?: Masts;
  /** Stands of a stadium that go round corners, see bowl.ts. */
  bowls?: readonly Bowl[];
  /** Things by their place in the world: model, x, z, yaw. The land lies as it is, or level over `pad`. */
  placed?: readonly (readonly [string, number, number, number, (readonly [number, number])?])[];
  /** Pleated roofs of woven bands over the main stands, in place of their own: `models/klang.ts`. Give those an even number of bays. */
  sails?: boolean;
  /** Where aeroplanes begin to roll (metres x and z), the bearing they fly, and where others are parked: x, z and their bearing. */
  runway?: {
    at: readonly [number, number];
    heading: number;
    parked: readonly (readonly [number, number, number])[];
  };
  /** Rain comes as a wall over the hills, and the wet road steams when the sun is back. */
  storms?: boolean;
}

/** Metres. */
export const BAY = 12;
/** Of the five columns of lamps on the gantry: metres right of its middle as the grid sees them from the left, and over the road. */
export const START_LIGHT = { x: (i: number): number => (2 - i) * 1.3, y: 6.7 } as const;
export const sign = (side: Side): 1 | -1 => (side === "right" ? 1 : -1);

/** A place in the world; models look along -z, so `yaw` 0 looks north and grows to the left. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
const TURN = Math.PI * 2;
export const wrap = (s: number, length: number): number => ((s % length) + length) % length;

export function wallAt(road: Road, s: number, side: Side): number {
  const { nodes, length } = road;
  const f = (wrap(s, length) / length) * nodes.length;
  const i = Math.floor(f) % nodes.length;
  const [a, b] = [nodes[i]![side].wall, nodes[(i + 1) % nodes.length]![side].wall];
  return a + (b - a) * (f - Math.floor(f));
}

/** Stands at s, d and looks at the road, turned to the left by `turn`. The height is that of the road's own formulas. */
export function spotAt(road: Road, s: number, d: number, turn = 0): Spot {
  const at = wrap(s, road.length);
  const found = road.at([at, d, at, 0, at, 1]);
  const [x, y, z] = [found[0]!, found[1]!, found[2]!];
  // To the right of the road, on level ground.
  const [rx, rz] = [found[16]! - found[8]!, found[18]! - found[10]!];
  const to = d > 0 ? -1 : 1;
  return { x, y, z, yaw: (Math.atan2(-rx * to, -rz * to) + turn + TURN) % TURN };
}
export const behindWall = (road: Road, s: number, side: Side, behind: number, turn = 0): Spot =>
  spotAt(road, s, sign(side) * (wallAt(road, s, side) + behind), turn);

/** From a spot's own axes, x to its right and z behind it, to the world: x and z. */
export const outOf = ({ x, z, yaw }: Spot, right: number, back: number): [number, number] => [
  x + Math.cos(yaw) * right + Math.sin(yaw) * back,
  z - Math.sin(yaw) * right + Math.cos(yaw) * back,
];

/** Steady numbers 0..1. */
export function dice(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
