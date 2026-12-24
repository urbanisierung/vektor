/**
 * What houses are built with. A lot has a frame of its own: `u` metres to the right as seen from the street, `v` metres from the
 * front edge to the back, heights from the lot's ground. A maker puts masses, things, ground and places into a `Yard`.
 */
import { CityThing, CityWall } from "@vektor/engine";
import { Area, bearing, Shape, type Thing, UNIT } from "@vektor/newyork";
import type { Tree } from "../order";

/** Kinds of city_town.wgsl. */
export const Kind = {
  home: 64,
  terrace: 65,
  villa: 66,
  cube: 67,
  block: 68,
  slab: 69,
  flats: 70,
  store: 71,
  office: 72,
  spire: 73,
  works: 74,
  hall: 75,
  site: 76,
  port: 77,
} as const;
/** Metres of a bay of each kind, `TOWN_GRIDS` of city_town.wgsl. */
const BAYS = [2.9, 2.6, 2.7, 4.2, 2.4, 3.2, 3.4, 5.2, 2.9, 1.5, 4, 6, 5, 3.2] as const;
export const Stuff = {
  plaster: 0,
  brick: 1,
  timber: 2,
  boards: 3,
  concrete: 4,
  metal: 5,
  ashlar: 6,
  cladding: 7,
} as const;
/** How a house fares. */
export const State = { fine: 0, noPower: 1, empty: 2, burnt: 3 } as const;
export { CityThing, CityWall, Shape };
/** Grounds of a plot, beside those of the map: `cover_look` in streets_paint.wgsl. */
export const Ground = {
  ...Area,
  lawn: 20,
  bed: 21,
  gravel: 22,
  earth: 23,
  setts: 24,
  deck: 25,
  /** Forecourts of the city's own buildings. */
  forecourt: 26,
} as const;

export interface Lot {
  id: number;
  /** Middle, metres in the world; ground, way back (length 1). */
  x: number;
  y: number;
  z: number;
  bx: number;
  bz: number;
  /** Metres. */
  wide: number;
  deep: number;
  zone: number;
  item: number;
  level: number;
  floors: number;
  seed: number;
  built: number;
  state: number;
  road: number;
  /** One number for all lots of a zone on this side of the road: a street has a character. */
  street: number;
  /** Who stands beside it without a gap, on the same line; left is at -u. */
  left: Lot | null;
  right: Lot | null;
  /** Whether a street runs along that side, too. */
  leftStreet: boolean;
  rightStreet: boolean;
}

/** 0..1 by a seed, another one for every `salt`. */
export function chance(seed: number, salt: number): number {
  let h = Math.imul(seed ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** 0xRRGGBB as RGB565, never 0: that means unknown. */
export const rgb = (hex: number): number =>
  ((hex >> 8) & 0xf800) | ((hex >> 5) & 0x7e0) | ((hex >> 3) & 31) || 1;
/** Lighter or darker by a factor. */
export const tone = (hex: number, by: number): number => {
  const part = (shift: number) => Math.min(255, Math.round(((hex >> shift) & 255) * by)) << shift;
  return part(16) | part(8) | part(0);
};

export type Point = readonly [u: number, v: number];
/** Edges of a box: front, left, back, right. */
export type Edges = readonly [number, number, number, number];
export interface Mass {
  kind: number;
  /** Metres over the ground where it begins, 0 stands on it; where its walls end. */
  from?: number;
  top: number;
  colour: number;
  stuff?: number;
  /** `CityWall` bits of each edge. */
  edges?: readonly number[];
  seed?: number;
  roof?: number;
  /** Metres it rises over the walls. */
  rise?: number;
  /** Metres it reaches out: front, left, back, right for a box, one number for all. */
  eaves?: number | Edges;
  /** The way down its slope: "v" front and back, "u" to the sides; for a lean-to where it is lowest. */
  slope?: "u" | "-u" | "v" | "-v";
  roofColour?: number;
}
export interface House extends Required<Pick<Mass, "kind" | "colour" | "stuff" | "seed">> {
  ring: number[];
  edges: readonly number[];
  /** Decimetres. */
  ground: number;
  base: number;
  top: number;
  roof: number;
  roofHeight: number;
  roofTurn: number;
  roofColour: number;
  eaves: number[] | null;
}
export interface Plan {
  houses: House[];
  things: Thing[];
  /** `over`: lies on water of the same plot, such as an island. */
  areas: { ring: number[]; kind: number; over: boolean }[];
  trees: number[];
  cars: number[];
}
export const emptyPlan = (): Plan => ({ houses: [], things: [], areas: [], trees: [], cars: [] });

/** Corners of a box from its middle and size: right front, left front, left back, right back. Clockwise from above. */
export const boxOf = (u: number, v: number, w: number, d: number): Point[] => [
  [u + w / 2, v - d / 2],
  [u - w / 2, v - d / 2],
  [u - w / 2, v + d / 2],
  [u + w / 2, v + d / 2],
];
export const roundOf = (u: number, v: number, r: number, corners = 12): Point[] =>
  Array.from({ length: corners }, (_, i): Point => {
    const a = (-i * 2 * Math.PI) / corners;
    return [u + r * Math.cos(a), v + r * Math.sin(a)];
  });

export type Yard = ReturnType<typeof openYard>;

/** `x0`, `z0`: the tile's corner; `groundAt`: height of the land in the world. */
export function openYard(
  lot: Lot,
  plan: Plan,
  x0: number,
  z0: number,
  groundAt: (x: number, z: number) => number,
) {
  const { bx, bz, wide, deep, seed } = lot;
  let drawn = 0;
  const place = (u: number, v: number): [number, number] => {
    const b = v - deep / 2;
    return [lot.x - bz * u + bx * b, lot.z + bx * u + bz * b];
  };
  const [ox, oz] = [lot.x - x0, lot.z - z0];
  const stepX = (u: number, v: number) => Math.round((ox - bz * u + bx * (v - deep / 2)) * UNIT);
  const stepZ = (u: number, v: number) => Math.round((oz + bx * u + bz * (v - deep / 2)) * UNIT);
  // Hundreds of things a chunk go through here: no small arrays on the way.
  const ringOf = (points: readonly Point[]): number[] => {
    const ring: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!;
      ring.push(stepX(p[0], p[1]), stepZ(p[0], p[1]));
    }
    return ring;
  };
  /** Metres the land lies over or under the lot's own height. */
  const land = (u: number, v: number): number => groundAt(...place(u, v)) - lot.y;
  /** Decimetres over the sea. */
  const high = (over: number): number => Math.round((lot.y + over) * 10);
  const wayOf = (slope: Mass["slope"]): number => {
    const [su, sv] =
      slope === "u" ? [1, 0] : slope === "-u" ? [-1, 0] : slope === "-v" ? [0, -1] : [0, 1];
    return bearing(-bz * su + bx * sv, bx * su + bz * sv);
  };
  const mass = (points: readonly Point[], m: Mass): void => {
    const { roof = Shape.flat, eaves = 0, from = 0 } = m;
    let rise = Math.round((m.rise ?? 0) * 10);
    let top = Math.round(m.top * 10);
    let ring: number[] | null = null;
    if (roof !== Shape.flat && eaves !== 0 && points.length === 4) {
      const [f, l, b, r] = typeof eaves === "number" ? [eaves, eaves, eaves, eaves] : eaves;
      const [[ru, fv], [lu], [, bv]] = points as [Point, Point, Point];
      ring = ringOf([
        [ru + r, fv - f],
        [lu - l, fv - f],
        [lu - l, bv + b],
        [ru + r, bv + b],
      ]);
      // The roof passes through the walls' upper edge and goes on down.
      const across = m.slope === "u" || m.slope === "-u" ? ru - lu + l + r : bv - fv + f + b;
      const out = m.slope === "u" || m.slope === "-u" ? Math.max(l, r) : Math.max(f, b);
      const steep = roof === Shape.mansard ? 0.8 / 0.13 : roof === Shape.skillion ? 1 : 2;
      const share = (steep * out) / across;
      const lower = Math.round((rise * share) / Math.max(1 - share, 0.2));
      rise += lower;
      top += rise - lower;
    } else top += rise;
    plan.houses.push({
      ring: ringOf(points),
      edges: m.edges ?? points.map(() => 0),
      kind: m.kind,
      stuff: (m.stuff ?? Stuff.plaster) | (lot.state << 3),
      seed: m.seed ?? seed,
      colour: rgb(m.colour),
      ground: high(0),
      base: Math.round(from * 10),
      top,
      roof,
      roofHeight: rise,
      roofTurn: wayOf(m.slope),
      roofColour: rgb(m.roofColour ?? 0x4a4744),
      eaves: ring,
    });
  };
  const thing = (
    kind: number,
    points: readonly Point[] | readonly (readonly Point[])[],
    from: number,
    to: number,
    hex: number,
    more: Partial<Pick<Thing, "shape" | "open" | "far">> & { rise?: number } = {},
  ): void => {
    const rings = (typeof points[0]![0] === "number" ? [points] : points) as Point[][];
    let u = 0;
    let v = 0;
    let n = 0;
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        u += ring[i]![0];
        v += ring[i]![1];
        n++;
      }
    plan.things.push({
      kind,
      rings: rings.map(ringOf),
      low: high(from),
      high: Math.max(high(to), high(from) + 1),
      shape: more.shape ?? Shape.flat,
      roofHeight: Math.round((more.rise ?? 0) * 10),
      mid: [stepX(u / n, v / n), stepZ(u / n, v / n)],
      colour: rgb(hex),
      open: more.open ?? false,
      far: more.far ?? false,
    });
  };
  return {
    lot,
    wide,
    deep,
    /** The next one of a row of chances, 0..1. */
    roll: (): number => chance(seed, drawn++ + 50),
    land,
    /** A part of the building. */
    mass,
    /** `points`: an outline, or several. `from`, `to`: metres over the ground, its roof included. */
    thing,
    /** The same for a box. */
    box: (
      kind: number,
      [u, v, w, d]: readonly [number, number, number, number],
      from: number,
      to: number,
      hex: number,
      more?: Parameters<typeof thing>[5],
    ): void => thing(kind, boxOf(u, v, w, d), from, to, hex, more),
    /** Something thin that follows the land from a to b: hedges, fences, walls. */
    line(kind: number, a: Point, b: Point, thick: number, tall: number, hex: number): void {
      const [du, dv] = [b[0] - a[0], b[1] - a[1]];
      const length = Math.hypot(du, dv);
      if (length < 0.4) return;
      const [ends, falls] = [
        Math.max(1, Math.round(length / 8)),
        Math.abs(land(...a) - land(...b)) > 0.25,
      ];
      const parts = falls ? ends : 1;
      const [nu, nv] = [(-dv / length) * (thick / 2), (du / length) * (thick / 2)];
      for (let i = 0; i < parts; i++) {
        const [s, t] = [i / parts, (i + 1) / parts];
        const p: Point = [a[0] + du * s, a[1] + dv * s];
        const q: Point = [a[0] + du * t, a[1] + dv * t];
        const [low, top] = [Math.min(land(...p), land(...q)), Math.max(land(...p), land(...q))];
        thing(
          kind,
          [
            [q[0] - nu, q[1] - nv],
            [p[0] - nu, p[1] - nv],
            [p[0] + nu, p[1] + nv],
            [q[0] + nu, q[1] + nv],
          ],
          low - 0.3,
          top + tall,
          hex,
        );
      }
    },
    area(kind: number, points: readonly Point[], over = false): void {
      plan.areas.push({ ring: ringOf(points), kind, over });
    },
    tree(kind: (typeof Tree)[keyof typeof Tree], u: number, v: number, tall: number): void {
      const [x, z] = place(u, v);
      plan.trees.push(x, groundAt(x, z), z, kind, tall, chance(seed, plan.trees.length));
    },
    /** A parked one, its nose towards the street, or to the right. */
    car(u: number, v: number, sideways = false): void {
      const [x, z] = place(u, v);
      const turn = sideways ? Math.atan2(bx, -bz) : Math.atan2(-bz, -bx);
      plan.cars.push(x, groundAt(x, z), z, turn, chance(seed, plan.cars.length + 7));
    },
  };
}

/** Where the shader puts the door into a front of `width` metres that begins at `right`: its u. */
export function doorAt(kind: number, right: number, width: number, seed: number): number {
  const bays = Math.max(1, Math.floor(width / BAYS[kind - Kind.home]! + 0.5));
  return right - ((((seed >> 3) % bays) + 0.5) * width) / bays;
}

/** Colours of the town. Names say what they are of. */
export const PLASTERS = [
  0xe9dfca, 0xe3cfa4, 0xd9b98a, 0xdcc7b4, 0xc9d0c4, 0xd8d5cc, 0xe6c2a6, 0xb9c6cf, 0xefe9dc,
  0xcfa98a, 0xe5d9a8, 0xc8b8a6,
] as const;
export const BRICKS = [0x8e5644, 0x7d4a3e, 0x9a6650, 0x6e463c, 0xa8835f, 0x8a6552] as const;
export const TILES = [0x92543f, 0x7f4837, 0x9c6249, 0x6d4236, 0x85543f, 0x5d3d35] as const;
export const SLATES = [0x4a4e55, 0x3f4248, 0x565a5e, 0x4b4a50] as const;
export const HEDGES = [0x3b5a26, 0x34501f, 0x4a6a2e, 0x2e4a26] as const;
export const WOODS = [0x7a5a3c, 0x8c7458, 0x5e4a38, 0x9a8a74] as const;
export const WHITES = [0xf0ede6, 0xe6e4de, 0xf4f2ee, 0xdcdad4] as const;
export const of = <T>(list: readonly T[], share: number): T =>
  list[Math.min(list.length - 1, Math.floor(share * list.length))]!;
