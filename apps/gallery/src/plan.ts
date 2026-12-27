/** The truth about the building: rooms, the ways between them, where things stand. Metres, y up, north is -Z. */
import type { V3 } from "@vektor/shell";

export type RoomId =
  | "foyer"
  | "hall"
  | "long"
  | "cabinet"
  | "gold"
  | "aurora"
  | "journey"
  | "endless"
  | "lift";
/** The wall in the north of a room, and so on. */
export type Side = "n" | "e" | "s" | "w";

export interface RoomPlan {
  id: RoomId;
  name: string;
  min: V3;
  max: V3;
}

/** Half the wall between two rooms. */
export const HALF = 0.25;

export const ROOMS: readonly RoomPlan[] = [
  { id: "foyer", name: "Foyer", min: [-9, 0, 0.25], max: [9, 7.5, 15] },
  { id: "hall", name: "Sculpture Hall", min: [-9, 0, -24.5], max: [9, 9.5, -0.25] },
  { id: "long", name: "The Long Room", min: [-24.5, 0, -24.5], max: [-9.5, 6.6, -0.25] },
  { id: "cabinet", name: "Cabinet of Light", min: [9.5, 0, -12.5], max: [22.5, 4.8, -0.25] },
  { id: "gold", name: "The Gold Room", min: [9.5, 0, -29], max: [26.5, 4.6, -13] },
  { id: "aurora", name: "Arctic Night", min: [-24.5, 0, -39], max: [-9.5, 7.6, -25] },
  { id: "journey", name: "The Way In", min: [-9, 0, -47], max: [9, 10, -25] },
  { id: "endless", name: "Endless", min: [15, 0, -35.5], max: [21, 3.6, -29.5] },
  { id: "lift", name: "Lift", min: [-11.35, 0, 3.6], max: [-9.5, 2.45, 5.6] },
];
export const roomIndex = (id: RoomId): number => ROOMS.findIndex((r) => r.id === id);
export const roomOf = (id: RoomId): RoomPlan => ROOMS[roomIndex(id)]!;

/** An opening from floor to `height`. `along`: the axis on which its width lies. */
export interface Opening {
  between: readonly [RoomId, RoomId];
  /** Middle of the opening on the floor, in the middle of the wall. */
  at: V3;
  along: "x" | "z";
  width: number;
  height: number;
  /** Has a sliding door. */
  door?: boolean;
}

export const OPENINGS: readonly Opening[] = [
  { between: ["foyer", "hall"], at: [0, 0, 0], along: "x", width: 5, height: 4.6 },
  { between: ["hall", "long"], at: [-9.25, 0, -6], along: "z", width: 2.8, height: 3.5 },
  { between: ["hall", "cabinet"], at: [9.25, 0, -6], along: "z", width: 2.4, height: 3.1 },
  { between: ["hall", "gold"], at: [9.25, 0, -16], along: "z", width: 1.9, height: 2.7 },
  { between: ["long", "aurora"], at: [-13, 0, -24.75], along: "x", width: 2, height: 2.8 },
  { between: ["aurora", "journey"], at: [-9.25, 0, -27.2], along: "z", width: 2, height: 2.8 },
  { between: ["hall", "journey"], at: [6.6, 0, -24.75], along: "x", width: 2, height: 2.8 },
  { between: ["cabinet", "gold"], at: [19.5, 0, -12.75], along: "x", width: 2, height: 2.7 },
  {
    between: ["gold", "endless"],
    at: [18, 0, -29.25],
    along: "x",
    width: 1.3,
    height: 2.3,
    door: true,
  },
  { between: ["foyer", "lift"], at: [-9.25, 0, 4.6], along: "z", width: 1.3, height: 2.2 },
];

/** The middle of the lift's threshold, and the way it opens. */
export const LIFT = { at: [-9, 0, 4.6], yaw: Math.PI / 2 } as const;

/** Yaw of somebody's back who leans against this wall: things on it face that way. */
export const YAW: Readonly<Record<Side, number>> = {
  n: 0,
  w: Math.PI / 2,
  s: Math.PI,
  e: -Math.PI / 2,
};

/** From a point: `u` to the right of who looks at it, `y` up, `out` towards them. */
export function local(at: V3, yaw: number, u: number, y: number, out: number): V3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [at[0] + c * u + s * out, at[1] + y, at[2] - s * u + c * out];
}

/** A point on a wall: `u` metres right of its middle, `y` above the floor, `out` in front of it. */
export function onWall(id: RoomId, side: Side, u: number, y: number, out = 0): V3 {
  const { min, max } = roomOf(id);
  const middle: V3 = [
    side === "w" ? min[0] : side === "e" ? max[0] : (min[0] + max[0]) / 2,
    0,
    side === "n" ? min[2] : side === "s" ? max[2] : (min[2] + max[2]) / 2,
  ];
  return local(middle, YAW[side], u, y, out);
}
export const wallLength = (id: RoomId, side: Side): number => {
  const { min, max } = roomOf(id);
  return side === "n" || side === "s" ? max[0] - min[0] : max[2] - min[2];
};

/** u0, y0, u1, y1 on a wall, see `onWall`. */
export type Rect = readonly [number, number, number, number];

/** What is left of `rect` around `holes`, as rectangles. */
export function cut(rect: Rect, holes: readonly Rect[]): Rect[] {
  let left: Rect[] = [rect];
  for (const [a, b, c, d] of holes)
    left = left.flatMap(([u0, y0, u1, y1]): Rect[] => {
      if (a >= u1 || c <= u0 || b >= y1 || d <= y0) return [[u0, y0, u1, y1]];
      const [l, r] = [Math.max(u0, a), Math.min(u1, c)];
      const parts: Rect[] = [
        [u0, y0, l, y1],
        [r, y0, u1, y1],
        [l, y0, r, Math.max(y0, b)],
        [l, Math.min(y1, d), r, y1],
      ];
      return parts.filter((p) => p[2] - p[0] > 1e-4 && p[3] - p[1] > 1e-4);
    });
  return left;
}

/** Windows to the outside, on the wall's own axes. */
export const WINDOWS: readonly { room: RoomId; side: Side; rect: Rect }[] = [
  { room: "foyer", side: "s", rect: [-8.4, 0.25, 8.4, 6.9] },
  { room: "cabinet", side: "e", rect: [-4.4, 0.55, -0.6, 3.9] },
];

/** The doorways in a wall. */
export function doorways(id: RoomId, side: Side): Rect[] {
  const horizontal = side === "n" || side === "s";
  const { min, max } = roomOf(id);
  const face = side === "w" ? min[0] : side === "e" ? max[0] : side === "n" ? min[2] : max[2];
  const middle = horizontal ? (min[0] + max[0]) / 2 : (min[2] + max[2]) / 2;
  return OPENINGS.filter(
    (o) =>
      o.between.includes(id) &&
      (o.along === "x") === horizontal &&
      Math.abs(o.at[horizontal ? 2 : 0] - face) < 0.4,
  ).map((o): Rect => {
    const away = o.at[horizontal ? 0 : 2] - middle;
    // To the right of who looks at the wall is +X for the northern wall and +Z for the eastern one.
    const u = side === "n" || side === "e" ? away : -away;
    return [u - o.width / 2, -1, u + o.width / 2, o.height];
  });
}

/** Where the visitor comes in: on the mat, looking through the foyer into the hall. */
export const START = { at: [0, 0, 12.6], yaw: 0 } as const;

/** The room around a point; doorways belong to the nearer room. -1 outside. */
export function roomAt(x: number, z: number): number {
  for (let i = 0; i < ROOMS.length; i++) {
    const { min, max } = ROOMS[i]!;
    if (x >= min[0] - HALF && x <= max[0] + HALF && z >= min[2] - HALF && z <= max[2] + HALF)
      return i;
  }
  return -1;
}
