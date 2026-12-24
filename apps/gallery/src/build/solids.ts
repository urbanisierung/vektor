/** The walls as boxes, for the walk. */
import type { Portal, Rgb } from "@vektor/engine";
import { SOLID_STRIDE, type V3 } from "@vektor/shell";
import {
  cut,
  doorways,
  HALF,
  onWall,
  OPENINGS,
  type Rect,
  roomIndex,
  ROOMS,
  type RoomId,
  type Side,
  wallLength,
  WINDOWS,
} from "../plan";
import { PATH } from "../rooms/endless";
import { FRAME, valleyBlocks } from "../rooms/valley";
import { type Block, blocks } from "./things";

export const SIDES: readonly Side[] = ["n", "e", "s", "w"];

/** In the layout of `Sim.solids`. */
export function boxes(list: readonly Block[]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(list.length * SOLID_STRIDE);
  list.forEach(({ min, max, yaw = 0 }, i) => {
    out.set(
      [
        ...min.map((v, k) => (v + max[k]!) / 2),
        ...min.map((v, k) => (max[k]! - v) / 2),
        0,
        Math.sin(yaw / 2),
        0,
        Math.cos(yaw / 2),
        0,
        0,
      ],
      i * SOLID_STRIDE,
    );
  });
  return out;
}

/** What is left of a wall around its doors, and around its windows if asked. */
export function wallPieces(id: RoomId, side: Side, height: number, windows = true): Rect[] {
  // Walls along x close the corners.
  const half = wallLength(id, side) / 2 + (side === "n" || side === "s" ? HALF : 0);
  const holes = [
    ...doorways(id, side),
    ...(windows ? WINDOWS.filter((w) => w.room === id && w.side === side).map((w) => w.rect) : []),
  ];
  return cut([-half, 0, half, height], holes);
}

/** The box behind a piece of wall. */
export function behind(id: RoomId, side: Side, [u0, y0, u1, y1]: Rect, depth = HALF): Block {
  const a = onWall(id, side, u0, y0);
  const b = onWall(id, side, u1, y1, -depth);
  const order = (f: (...v: number[]) => number): V3 => [
    f(a[0], b[0]),
    f(a[1], b[1]),
    f(a[2], b[2]),
  ];
  return { min: order(Math.min), max: order(Math.max) };
}

export function buildingBlocks(): Block[] {
  return [
    // One floor for everybody, and the plaza cannot be reached.
    { min: [-40, -0.5, -60], max: [40, 0, 40] },
    ...ROOMS.flatMap((room) =>
      SIDES.flatMap((side) =>
        wallPieces(room.id, side, room.max[1], false).map((p) => behind(room.id, side, p)),
      ),
    ),
    ...blocks(),
    // The wall with the frame that one walks through.
    { min: [-9, 0, FRAME.z - 0.12], max: [-FRAME.width / 2, 5, FRAME.z] },
    { min: [FRAME.width / 2, 0, FRAME.z - 0.12], max: [9, 5, FRAME.z] },
    ...valleyBlocks(),
    ...PATH,
  ];
}

const box = (o: (typeof OPENINGS)[number], deep: number): { min: Rgb; max: Rgb } => {
  const [x, z] = o.along === "x" ? [o.width / 2, deep] : [deep, o.width / 2];
  return {
    min: [o.at[0] - x, 0, o.at[2] - z],
    max: [o.at[0] + x, o.height, o.at[2] + z],
  };
};
export const portals = (): Portal[] =>
  OPENINGS.map((o) => ({
    rooms: [roomIndex(o.between[0]), roomIndex(o.between[1])] as const,
    ...box(o, HALF),
  }));
