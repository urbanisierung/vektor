/** Where the pneumatic tubes run: a tree of straight pieces from the desk in the lobby to every machine. */
import type { V3 } from "@vektor/shell";
import { AREAS, GLASS_ROOMS } from "../building/plan";
import { homeOf } from "./places";
import type { Pose } from "./stage";

/** Height of the tubes above the floor. */
export const LINE = 3.25;
const UP = 4;
/** Where a drop ends: on top of a cabinet or a switchboard. */
export const FOOT = 2.04;
/** Middle of the belt on the desk. */
export const BELT = { y: 1.24, z: 11.77 } as const;
/** Parcels leave the desk here and come back here. */
export const ROOT: V3 = [1, LINE, BELT.z];

type Corner = readonly [x: number, z: number, y?: number];
const HALL: readonly Corner[] = [[1, 7]];
const SPINE: readonly Corner[] = [...HALL, [1, 0]];
const UPSTAIRS: readonly Corner[] = [
  ...SPINE,
  [-7.4, 0],
  [-7.4, 1.7],
  [-7.4, 1.7, UP],
  [-7.4, 0, UP],
];
/** By place: to the line that all rows of the place branch off from. */
const TRUNKS: Readonly<Record<string, readonly Corner[]>> = {
  lobby: HALL,
  console: [...HALL, [12, 7]],
  customers: [...HALL, [-10.2, 7]],
  platform: SPINE,
  operator: [...SPINE, [14, 0]],
  controlplane: [...SPINE, [26, 0]],
  legacy: [...SPINE, [21.3, 0], [21.3, -20]],
  noc: [...UPSTAIRS, [-14, 0, UP]],
  security: [...UPSTAIRS, [14, 0, UP]],
};
const trunkOf = (namespace: string): readonly Corner[] => {
  if (namespace in GLASS_ROOMS) {
    const [from, to] = GLASS_ROOMS[namespace as keyof typeof GLASS_ROOMS];
    return [...HALL, [(from + to) / 2, 7]];
  }
  return TRUNKS[homeOf(namespace).place] ?? HALL;
};

const same = (a: V3, b: V3): boolean =>
  Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;

/** The way from the desk to a machine; the last piece is the drop. `trunk` points belong to everybody. */
export function wayTo(namespace: string, pose: Pose): { points: V3[]; trunk: number } {
  const corners = trunkOf(namespace);
  const points: V3[] = [ROOT];
  const add = (p: V3): void => {
    if (!same(points.at(-1)!, p)) points.push(p);
  };
  for (const [x, z, y = 0] of corners) add([x, y + LINE, z]);
  const [hx, hy, hz] = points.at(-1)!;
  add(Math.abs(pose.cos) > 0.5 ? [hx, hy, pose.z] : [pose.x, hy, hz]);
  const trunk = points.length;
  add([pose.x, hy, pose.z]);
  add([pose.x, pose.y + FOOT, pose.z]);
  return { points, trunk };
}

const toward = (from: V3, to: V3): V3 => {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const;
  const length = Math.hypot(...d) || 1;
  return [d[0] / length, d[1] / length, d[2] / length];
};
const distance = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** From one machine to another, without going back to a place it has already passed. Both as of `wayTo`. */
export function route(a: readonly V3[], b: readonly V3[]): V3[] {
  let i = 0;
  while (i + 1 < a.length && i + 1 < b.length && same(a[i + 1]!, b[i + 1]!)) i++;
  let fork = a[i]!;
  // Both may still follow the same line for a while.
  let nextA = i + 1;
  let nextB = i + 1;
  while (nextA < a.length && nextB < b.length) {
    const [p, q] = [a[nextA]!, b[nextB]!];
    if (!same(toward(fork, p), toward(fork, q))) break;
    const [dp, dq] = [distance(fork, p), distance(fork, q)];
    fork = dp < dq ? p : q;
    if (dp <= dq + 1e-6) nextA++;
    if (dq <= dp + 1e-6) nextB++;
  }
  const out: V3[] = [];
  for (const p of [...a.slice(nextA).toReversed(), fork, ...b.slice(nextB)])
    if (out.length === 0 || !same(out.at(-1)!, p)) out.push(p);
  return out;
}

export interface Stretch {
  a: V3;
  b: V3;
  room: number;
}
/** Cuts a straight piece where it goes through walls; what is inside a wall or a floor is left out. */
export function stretches(a: V3, b: V3): Stretch[] {
  const axis = [0, 1, 2].find((k) => Math.abs(a[k]! - b[k]!) > 1e-6);
  if (axis === undefined) return [];
  const lo = Math.min(a[axis]!, b[axis]!);
  const hi = Math.max(a[axis]!, b[axis]!);
  const cuts = [lo, hi];
  for (const { min, max } of AREAS)
    for (const at of [min[axis]!, max[axis]!]) if (at > lo && at < hi) cuts.push(at);
  cuts.sort((p, q) => p - q);
  const out: Stretch[] = [];
  const point = (at: number): V3 => a.map((v, k) => (k === axis ? at : v)) as unknown as V3;
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [from, to] = [cuts[i]!, cuts[i + 1]!];
    if (to - from < 1e-6) continue;
    const middle = point((from + to) / 2);
    const room = AREAS.findIndex(({ min, max }) =>
      middle.every((v, k) => v >= min[k]! && v <= max[k]!),
    );
    const last = out.at(-1);
    if (room < 0) continue;
    if (last?.room === room && last.b[axis] === from) last.b = point(to);
    else out.push({ a: point(from), b: point(to), room });
  }
  return out;
}

/** Knows which parts of which lines are already there, so that neighbours share a tube. */
export class Lines {
  private readonly known = new Map<string, [lo: number, hi: number]>();
  /** What is missing of a straight piece. `zone` keeps lines apart that only happen to be in a row. */
  add(zone: string, a: V3, b: V3): [V3, V3][] {
    const axis = [0, 1, 2].find((k) => Math.abs(a[k]! - b[k]!) > 1e-6);
    if (axis === undefined) return [];
    const lo = Math.min(a[axis]!, b[axis]!);
    const hi = Math.max(a[axis]!, b[axis]!);
    const point = (at: number): V3 => a.map((v, k) => (k === axis ? at : v)) as unknown as V3;
    const key = `${zone} ${a.map((v, k) => (k === axis ? "*" : v.toFixed(3))).join()}`;
    const old = this.known.get(key);
    if (!old) {
      this.known.set(key, [lo, hi]);
      return [[point(lo), point(hi)]];
    }
    const out: [V3, V3][] = [];
    if (lo < old[0] - 1e-6) out.push([point(lo), point(old[0])]);
    if (hi > old[1] + 1e-6) out.push([point(old[1]), point(hi)]);
    old[0] = Math.min(old[0], lo);
    old[1] = Math.max(old[1], hi);
    return out;
  }
}
