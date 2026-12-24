/** Turns the plan into boxes: what the player bumps into, and what `shell.ts` draws. No engine here. */
import type { Portal } from "@vektor/engine";
import { SOLID_STRIDE, Solid } from "@vektor/shell";
import {
  type Area,
  AREAS,
  type Box,
  FACADE,
  GAP,
  type Glazing,
  OPENINGS,
  type Opening,
  roomOf,
  type Side,
  STATIONS,
  type V3,
} from "./plan";
import { DESIGNS } from "./places";

export const Kind = {
  floor: 0,
  wall: 1,
  ceiling: 2,
  furniture: 3,
  glass: 4,
  screen: 5,
  /** Solid, drawn by whoever put it there. */
  machine: 6,
  /** In the order of `DOORS` with a leaf. Lets people through unless it is locked. */
  door: 7,
} as const;
export type KindId = (typeof Kind)[keyof typeof Kind];

export interface SolidBox extends Box {
  kind?: KindId;
  /** Index in `AREAS`. */
  room?: number;
}

const PARAPET = 1.1;
/** Thickness of floors, ceilings and of each room's half of a wall. */
const HALF = GAP / 2;
const SIDES: readonly Side[] = ["north", "east", "south", "west"];

/** In the layout of `Sim.solids`. */
export function boxes(list: readonly SolidBox[]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(list.length * SOLID_STRIDE);
  list.forEach(({ min, max, yaw = 0, kind = 0, room = 0 }, i) => {
    out.set(
      [
        ...min.map((v, k) => (v + max[k]!) / 2),
        ...min.map((v, k) => (max[k]! - v) / 2),
        0,
        Math.sin(yaw / 2),
        0,
        Math.cos(yaw / 2),
        kind,
        room,
      ],
      i * SOLID_STRIDE,
    );
  });
  return out;
}

/** 0: the wall runs along x and is crossed along z. */
const along = ({ between, at }: Opening): 0 | 2 => {
  const [a, b] = between.map((id) => AREAS[roomOf(id)]!) as [Area, Area];
  const meets = (axis: 0 | 2): boolean =>
    at[axis] > Math.max(a.min[axis], b.min[axis]) && at[axis] < Math.min(a.max[axis], b.max[axis]);
  return meets(0) ? 0 : 2;
};

/** The box of a hole through both halves of the wall. */
export function hole(opening: Opening): Box {
  const { at, width, height } = opening;
  const axis = along(opening);
  const [x, z] = axis === 0 ? [width / 2, HALF] : [HALF, width / 2];
  return { min: [at[0] - x, at[1], at[2] - z], max: [at[0] + x, at[1] + height, at[2] + z] };
}

export const portals = (): Portal[] =>
  OPENINGS.map((o) => ({
    rooms: [roomOf(o.between[0]), roomOf(o.between[1])] as const,
    ...hole(o),
  }));

/** The hole of a window to the outside; `axis` runs along the wall. */
export function facadeHole({ area, at, width, height }: Glazing): Box & { axis: 0 | 2 } {
  const { max } = AREAS[roomOf(area)]!;
  const axis = Math.abs(at[0] - max[0] - HALF) < 1e-6 ? 2 : 0;
  const [x, z] = axis === 0 ? [width / 2, HALF] : [HALF, width / 2];
  return { axis, min: [at[0] - x, at[1], at[2] - z], max: [at[0] + x, at[1] + height, at[2] + z] };
}

/** Cuts holes out of a wall, given as u0, y0, u1, y1 along it. */
export function cut(wall: readonly number[], holes: readonly (readonly number[])[]): number[][] {
  let pieces: number[][] = [[...wall]];
  for (const [hu0, hy0, hu1, hy1] of holes as readonly [number, number, number, number][]) {
    pieces = pieces.flatMap((piece) => {
      const [u0, y0, u1, y1] = piece as [number, number, number, number];
      if (hu0 >= u1 || hu1 <= u0 || hy0 >= y1 || hy1 <= y0) return [piece];
      const left = Math.max(u0, hu0);
      const right = Math.min(u1, hu1);
      return [
        [u0, y0, left, y1],
        [right, y0, u1, y1],
        [left, y0, right, hy0],
        [left, hy1, right, y1],
      ].filter(([a, b, c, d]) => c! - a! > 1e-6 && d! - b! > 1e-6);
    });
  }
  return pieces;
}

/** A corner of a wall: `u` along it, `v` across. */
export const put = (axis: 0 | 2, u: number, y: number, v: number): V3 =>
  axis === 0 ? [u, y, v] : [v, y, u];

/** Four walls outside the room's own box, with the holes of its doors and windows. */
function walls(area: Area, room: number): SolidBox[] {
  const openings = OPENINGS.filter((o) => o.between.includes(area.id));
  return SIDES.flatMap((side) => {
    const axis = side === "north" || side === "south" ? 0 : 2;
    const across = axis === 0 ? 2 : 0;
    const outward = side === "south" || side === "east";
    const face = outward ? area.max[across] : area.min[across];
    const mine = openings.filter(
      (o) =>
        along(o) === axis && Math.abs(o.at[across] - face) < GAP && o.at[across] > face === outward,
    );
    const top = area.open && mine.length === 0 ? area.min[1] + PARAPET : area.max[1];
    // Walls along x close the corners.
    const more = axis === 0 ? HALF : 0;
    const holes = mine.map((o) => {
      const { min, max } = hole(o);
      return [min[axis], min[1], max[axis], max[1]];
    });
    for (const g of FACADE) {
      if (g.area !== area.id) continue;
      const { axis: runs, min, max } = facadeHole(g);
      if (runs !== axis || !outward) continue;
      holes.push([min[axis], min[1], max[axis], max[1]]);
    }
    return cut([area.min[axis] - more, area.min[1], area.max[axis] + more, top], holes).map(
      ([u0, y0, u1, y1]): SolidBox => {
        const [from, to] = outward ? [face, face + HALF] : [face - HALF, face];
        return {
          min: put(axis, u0!, y0!, from),
          max: put(axis, u1!, y1!, to),
          kind: Kind.wall,
          room,
        };
      },
    );
  });
}

function slabs({ min, max, open }: Area, room: number): SolidBox[] {
  const slab = (y: number, kind: KindId): SolidBox => ({
    min: [min[0] - HALF, y, min[2] - HALF],
    max: [max[0] + HALF, y + HALF, max[2] + HALF],
    kind,
    room,
  });
  return [slab(min[1] - HALF, Kind.floor), ...(open ? [] : [slab(max[1], Kind.ceiling)])];
}

/** A stand with a screen on it, turned to the person in front. */
function machines(): SolidBox[] {
  return STATIONS.flatMap(({ area, spot, screen: [x, y, z] }) => {
    const room = roomOf(area);
    const back = (d: number): [number, number] => [
      x - Math.sin(spot.yaw) * d,
      z - Math.cos(spot.yaw) * d,
    ];
    const box = (
      [cx, cz]: readonly [number, number],
      halfX: number,
      halfZ: number,
      y0: number,
      y1: number,
      kind: KindId,
    ): SolidBox => ({
      min: [cx - halfX, y0, cz - halfZ],
      max: [cx + halfX, y1, cz + halfZ],
      yaw: spot.yaw,
      kind,
      room,
    });
    return [
      box(back(0.05), 0.5, 0.25, spot.at[1], y - 0.3, Kind.furniture),
      box(back(0.05), 0.42, 0.04, y - 0.27, y + 0.27, Kind.furniture),
      box(back(0), 0.39, 0.011, y - 0.24, y + 0.24, Kind.screen),
    ];
  });
}

/** The openings that have a door leaf. */
export const LEAVES: readonly Opening[] = OPENINGS.filter((o) => o.leaf);

/** Everything solid in the building. */
export function buildingBoxes(): SolidBox[] {
  return [
    ...AREAS.flatMap((area, room) => [
      ...slabs(area, room),
      ...walls(area, room),
      ...[...(area.furniture ?? []), ...(DESIGNS[area.id]?.solids ?? [])].map((f) => ({
        ...f,
        kind: Kind[f.kind],
        room,
      })),
    ]),
    ...OPENINGS.filter((o) => o.glass).map((o): SolidBox => {
      const { min, max } = hole(o);
      const thin = (k: 0 | 2, d: number): number =>
        max[k] - min[k] > GAP + 1e-6 ? (d < 0 ? min[k] : max[k]) : (min[k] + max[k]) / 2 + d;
      return {
        min: [thin(0, -0.01), min[1], thin(2, -0.01)],
        max: [thin(0, 0.01), max[1], thin(2, 0.01)],
        kind: Kind.glass,
        room: roomOf(o.between[0]),
      };
    }),
    ...FACADE.map((g): SolidBox => {
      const { axis, min, max } = facadeHole(g);
      const v = (min[2 - axis]! + max[2 - axis]!) / 2;
      return {
        min: put(axis, min[axis], min[1], v - 0.02),
        max: put(axis, max[axis], max[1], v + 0.02),
        kind: Kind.glass,
        room: roomOf(g.area),
      };
    }),
    ...machines(),
    ...LEAVES.map((o): SolidBox => ({ ...hole(o), kind: Kind.door, room: roomOf(o.between[0]) })),
  ];
}

/** For the walk: doors let people through. */
export const passableDoors = (solids: Float32Array): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(
    { length: solids.length / SOLID_STRIDE },
    (_, i) => +(solids[i * SOLID_STRIDE + Solid.kind] === Kind.door),
  );
