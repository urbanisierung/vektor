/**
 * The Wasp's lines, shared by its outside and its cabin. Aircraft's axes: x right, y up, z back, metres, 0 at the centre
 * of gravity. The sim (crates/hudson/src/wasp.rs) has skids at x 1.0 with their bottom at y -1.35, the rotor's head at
 * y 1.9, a radius of 5 m and the tail at z 5.6.
 */
import type { V3 } from "@vektor/shell";
import { type Cut, curve, polygon, type Surface } from "../shape";

/** Of the cabin: its nose, its widest section, its end under the engine deck. */
export const NOSE = -2;
const WIDEST = -0.35;
export const END = 1.45;
export const HALF_WIDTH = 0.79;
/** Top of the floor. */
export const FLOOR = -0.48;

/** z: height of the widest line, above it, below it. */
const LINES = curve([
  [-2, -0.16, 0.6, 0.6],
  [-1.2, -0.06, 0.86, 0.76],
  [-0.35, 0.02, 0.9, 0.77],
  [0.6, 0.05, 0.87, 0.74],
  [1.45, 0.22, 0.65, 0.55],
]);
const TOP = 2.2;
const BOTTOM = 2.5;

/** z: half width, top, bottom, height of the widest line. */
function section(z: number): [number, number, number, number] {
  const front = z < WIDEST;
  const u = Math.min(
    1,
    front ? (WIDEST - z) / (WIDEST - NOSE) : Math.max(0, z - WIDEST) / (END - WIDEST),
  );
  const k = front ? (1 - u ** 2.1) ** (1 / 1.9) : (1 - u ** 2.6) ** (1 / 1.7);
  const [mid, above, below] = LINES(z) as [number, number, number];
  return [HALF_WIDTH * k, mid + above * k, mid - below * k, mid];
}

const power = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;

/**
 * The cabin: `z` NOSE..END, and `t` 0..1 around it: 0 keel, 0.25 left side, 0.5 top, 0.75 right. Its front,
 * cross(d/dz, d/dt), is outside. Symmetrical: t and 1 - t mirror each other.
 */
export const cabin: Surface = (z, t) => {
  const [w, top, bottom, mid] = section(z);
  const a = t * Math.PI * 2;
  const up = -Math.cos(a);
  const n = up > 0 ? TOP : BOTTOM;
  return [
    -w * power(Math.sin(a), 2 / n),
    mid + power(up, 2 / n) * (up > 0 ? top - mid : mid - bottom),
    z,
  ];
};
/** Half width of the cabin at a height; 0 above and below it. */
export const sideAt = (z: number, y: number): number => {
  const [w, top, bottom, mid] = section(z);
  const n = y > mid ? TOP : BOTTOM;
  const h = y > mid ? (y - mid) / (top - mid || 1) : (mid - y) / (mid - bottom || 1);
  return w * Math.max(0, 1 - h ** n) ** (1 / n);
};
export const roofAt = (z: number): number => section(z)[1];
export const bellyAt = (z: number): number => section(z)[2];

// ---- glass: negative inside the opening ----

/** The bubble, in the side view: everything ahead of this line. */
const bubble = polygon(
  [
    [-3, -0.17],
    [-1.3, -0.17],
    [-1.3, 0.08],
    [-0.98, 0.73],
    [-0.66, 0.87],
    [-0.5, 1.4],
    [-3, 1.4],
  ],
  0.07,
);
/** Under the feet, seen from below: x from the middle, z. */
const chin = polygon(
  [
    [0.1, -1.88],
    [0.42, -1.74],
    [0.53, -1.38],
    [0.49, -1.05],
    [0.1, -1.05],
  ],
  0.07,
);
const frontDoorGlass = polygon(
  [
    [-1.22, -0.16],
    [-1.22, 0.05],
    [-0.92, 0.66],
    [-0.66, 0.76],
    [-0.3, 0.76],
    [-0.3, -0.17],
  ],
  0.07,
);
const rearDoorGlass = polygon(
  [
    [-0.1, -0.06],
    [-0.1, 0.72],
    [0.34, 0.72],
    [0.71, 0.5],
    [0.71, -0.02],
  ],
  0.09,
);
/** Half the width of the bubble's middle frame. */
export const POST = 0.022;

/** Openings in the cabin, both sides. `screen` and `chin` are one pane of glass, the doors' the other. */
export const WINDOWS: Readonly<Record<"screen" | "chin" | "front" | "rear", Cut>> = {
  screen: ([x, y, z]) => Math.max(bubble(z, y), POST - Math.abs(x)),
  chin: ([x, y, z]) => (z > -0.95 ? 1 : Math.max(chin(Math.abs(x), z), y + 0.27)),
  front: ([, y, z]) => frontDoorGlass(z, y),
  rear: ([, y, z]) => rearDoorGlass(z, y),
};
export const noWindows: readonly Cut[] = Object.values(WINDOWS);

/** The doors' outlines on both sides, negative inside: draw a gap along their zero lines. */
const frontDoor = polygon(
  [
    [-1.25, -0.54],
    [-1.265, 0.06],
    [-0.945, 0.71],
    [-0.64, 0.82],
    [-0.22, 0.82],
    [-0.22, -0.54],
  ],
  0.07,
);
const rearDoor = polygon(
  [
    [-0.17, -0.54],
    [-0.17, 0.8],
    [0.38, 0.8],
    [0.8, 0.55],
    [0.8, -0.3],
    [0.55, -0.54],
  ],
  0.09,
);
export const DOORS: readonly Cut[] = [([, y, z]) => frontDoor(z, y), ([, y, z]) => rearDoor(z, y)];

/** Where the pilot's eye is at rest: the right seat. */
export const EYE: V3 = [0.33, 0.35, -0.75];
/** Eyes of the other three, for seats and passengers. */
export const SEATS: readonly V3[] = [
  EYE,
  [-0.33, 0.35, -0.75],
  [0.33, 0.35, 0.2],
  [-0.33, 0.35, 0.2],
];
/**
 * The small panel on its pedestal in the middle: its face, seen from the seats, spans these (y, z); it leans away. The
 * glare shield's top and its two ends in z.
 */
export const PANEL = {
  bottom: [-0.1, -1.34] as readonly [number, number],
  top: [0.16, -1.41] as readonly [number, number],
  half: 0.25,
  shield: { y: 0.19, front: -1.5, back: -1.36 },
};

// ---- rotors and tail ----

export const MAST: V3 = [0, 1.9, 0];
export const RADIUS = 5;
export const TAIL_HUB: V3 = [-0.21, 0.7, 5.56];
export const TAIL_RADIUS = 0.47;
/** The tail boom: from, to, and z: height of its middle, radius. */
export const BOOM = { from: 1.2, to: 5.72 };
export const boomAt = curve([
  [1.2, 0.56, 0.21],
  [1.8, 0.6, 0.165],
  [3.6, 0.65, 0.12],
  [5.72, 0.71, 0.072],
]) as (z: number) => [number, number];
/** The skids: their middle line at this height and x, from the curved toe to the heel. */
export const SKID = { x: 1, y: -1.31, radius: 0.04, front: -1.6, back: 1.6 };
