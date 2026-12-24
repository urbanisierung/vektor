/** Walls as rectangles to hang things on, and the holes in them. */
import type { V3 } from "@vektor/shell";
import { type Area, FACADE, OPENINGS, type Side } from "../building/plan";
import { facadeHole, hole } from "../building/solids";
import { FRAMES, frameAt } from "../machines/diplomas";
import { type Frame, frame } from "./geometry";

/** From, to along the wall; from, to above the floor. */
type Rect = readonly [from: number, low: number, to: number, high: number];

export interface Wall {
  side: Side;
  /** At x or z `at` and height `y` above the floor of the area. */
  frame(at: number, y: number): Frame;
  whole: Rect;
  holes: readonly Rect[];
}
/** Casings, and room for a light switch beside a door. */
const CASING = 0.13;
/** Windows to the street have no casing, but a sill. */
const SILL = 0.05;
export const PARAPET = 1.1;
/** Middle and half size of the running man beside a door, see building.ts. */
const EXIT = { aside: 0.35, y: 2.45, half: [0.2, 0.12] } as const;

const LOOKS: Readonly<Record<Side, { u: V3; axis: 0 | 2 }>> = {
  north: { u: [1, 0, 0], axis: 0 },
  south: { u: [-1, 0, 0], axis: 0 },
  west: { u: [0, 0, -1], axis: 2 },
  east: { u: [0, 0, 1], axis: 2 },
};

export function wallOf(area: Area, side: Side): Wall {
  const { u, axis } = LOOKS[side];
  const across = axis === 0 ? 2 : 0;
  const outward = side === "south" || side === "east";
  const face = outward ? area.max[across] : area.min[across];
  const base = area.min[1];
  const holes: Rect[] = [];
  let doors = 0;
  const add = (min: V3, max: V3, margin: number): void => {
    if (min[across] > face + 0.01 || max[across] < face - 0.01) return;
    if (max[axis] < area.min[axis] || min[axis] > area.max[axis]) return;
    holes.push([
      min[axis] - margin,
      min[1] - base - margin,
      max[axis] + margin,
      max[1] - base + margin,
    ]);
  };
  for (const o of OPENINGS) {
    if (!o.between.includes(area.id)) continue;
    const { min, max } = hole(o);
    const before = holes.length;
    add(min, max, CASING);
    if (holes.length === before) continue;
    doors++;
    const [x, y] = [o.at[axis] + o.width / 2 + EXIT.aside, o.at[1] - base + EXIT.y];
    if (!o.glass)
      holes.push([x - EXIT.half[0], y - EXIT.half[1], x + EXIT.half[0], y + EXIT.half[1]]);
  }
  for (const g of FACADE) {
    if (g.area !== area.id) continue;
    const { min, max } = facadeHole(g);
    add(min, max, SILL);
  }
  if (area.id === "security" && side === "north")
    for (let i = 0; i < FRAMES; i++) {
      const [x, y] = frameAt(i);
      holes.push([x - 0.33, y - 0.21, x + 0.33, y + 0.21]);
    }
  const high = area.open && doors === 0 ? PARAPET : area.max[1] - base;
  return {
    side,
    whole: [area.min[axis], 0, area.max[axis], high],
    holes,
    frame: (at, y) => frame(axis === 0 ? [at, base + y, face] : [face, base + y, at], u, [0, 1, 0]),
  };
}

/** Whether a rectangle of half size `w`, `h` around `at`, `y` lies on bare wall. */
export function bare({ whole, holes }: Wall, at: number, y: number, w: number, h: number): boolean {
  if (at - w < whole[0] || at + w > whole[2] || y - h < whole[1] || y + h > whole[3]) return false;
  return !holes.some(
    ([a, low, b, high]) => at + w > a && at - w < b && y + h > low && y - h < high,
  );
}

/**
 * The panes of the customers' suites in the order of the plan: fronts left and right of a door,
 * then sides.
 */
const PANES = [
  "grandma front",
  "grandma front 2",
  "megacorp front",
  "megacorp front 2",
  "orbit front",
  "orbit front 2",
  "grandma side",
  "orbit side",
] as const;

/** Glass that paper can be taped to, by name: "window", "window 2" are those to the street. */
export function glassOf(area: Area): { name: string; min: V3; max: V3 }[] {
  const panes = (area.furniture ?? []).filter((f) => f.kind === "glass");
  return [
    ...panes.map(({ min, max }, i) => ({ name: PANES[i] ?? `pane ${i + 1}`, min, max })),
    ...FACADE.filter((g) => g.area === area.id).map((g, i) => {
      const { axis, min, max } = facadeHole(g);
      const across = 2 - axis;
      const v = (min[across]! + max[across]!) / 2;
      const thin = (p: V3, d: number): V3 =>
        axis === 0 ? [p[0], p[1], v + d] : [v + d, p[1], p[2]];
      return {
        name: i === 0 ? "window" : `window ${i + 1}`,
        min: thin(min, -0.02),
        max: thin(max, 0.02),
      };
    }),
  ];
}
