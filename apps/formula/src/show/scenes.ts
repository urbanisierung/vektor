/** The scenes: along the grid before a race, and the podium after it. Where the camera is at a time; what stands there is podium.ts. */
import type { Road } from "@vektor/formula-wasm";
import { outOf, type Spot, wrap } from "../venue/plan";
import type { Shot } from "./types";

export const FLIGHT = 9.5;
export const CEREMONY = 13.5;

const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (6 * x - 15) + 10);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** As the chase camera of feel/ stands behind a car at rest: the flight ends in its picture. */
const CHASE = { back: 5.2, up: 1.55, ahead: 6, over: 0.55, fov: (50 * Math.PI) / 180 } as const;

/**
 * Low between the two rows from before the first car to behind the player's. `at` and `rot` are those of the player's car, s and d
 * where it stands on the road.
 */
export function flightShot(
  road: Road,
  t: number,
  car: { s: number; d: number; at: ArrayLike<number>; rot: ArrayLike<number> },
  shot: Shot,
): void {
  const { length } = road;
  const own = car.s > length / 2 ? car.s - length : car.s;
  const from = Math.min(26, own + 100);
  // Fast over the heads of the first ones, slowly past the own car.
  const u = Math.min(1, t / FLIGHT);
  const go = smooth(Math.min(1, u * 1.04)) * 0.7 + 0.3 * (1 - (1 - u) ** 2);
  const s = mix(from, own - CHASE.back, go);
  // Between the rows, then in behind the car.
  const behind = smooth((u - 0.78) / 0.22);
  const d = mix(mix(-1.6, 0, smooth(u * 3)), car.d, behind);
  const up = mix(4.2, 1.25, smooth(u * 1.7));
  const ahead = Math.min(length, s - mix(16, 9, u));
  const found = road.at([wrap(s, length), d, wrap(ahead, length), 0]);
  const eye = [found[0]!, found[1]! + up, found[2]!] as const;
  const look = [found[8]!, found[9]! + 0.7, found[10]!] as const;

  // Its nose, out of the rotation.
  const [x, y, z, w] = [car.rot[0]!, car.rot[1]!, car.rot[2]!, car.rot[3]!];
  const nose = [-2 * (x * z + w * y), 2 * (w * x - y * z), -1 + 2 * (x * x + y * y)] as const;
  const flat = Math.hypot(nose[0], nose[2]) || 1;
  const [nx, nz] = [nose[0] / flat, nose[2] / flat];
  const slope = Math.max(-0.3, Math.min(0.3, nose[1]));
  const end = [
    car.at[0]! - nx * CHASE.back,
    car.at[1]! + CHASE.up - slope * CHASE.back * 0.8,
    car.at[2]! - nz * CHASE.back,
  ] as const;
  // Past the car the eyes stay on it, then they go to the first bend.
  const own1 = smooth((u - 0.5) / 0.22);
  const own2 = smooth((u - 0.8) / 0.2);
  const last = smooth((u - 0.86) / 0.14);
  const goal = [
    car.at[0]! + nx * CHASE.ahead,
    car.at[1]! + CHASE.over + slope * CHASE.ahead,
    car.at[2]! + nz * CHASE.ahead,
  ] as const;
  for (let k = 0; k < 3; k++) {
    shot.eye[k] = mix(eye[k]!, end[k]!, last);
    const near = mix(look[k]!, car.at[k]! + (k === 1 ? 0.2 : 0), own1);
    shot.at[k] = mix(near, goal[k]!, own2);
  }
  shot.fov = mix((58 * Math.PI) / 180, CHASE.fov, own1);
  shot.roll = 0;
  shot.focus = 0;
  shot.aperture = 0;
}

/** Eye and target in the winner's axes: right, up, back (negative: towards the road). From when, seconds. */
interface Cut {
  from: number;
  eye: readonly [number, number, number];
  to: readonly [number, number, number];
  at: readonly [number, number, number];
  fov: number;
}
const CUTS: readonly Cut[] = [
  // All three from the crane, coming closer.
  { from: 0, eye: [-4, 2.2, -14], to: [-2, 1.7, -10.5], at: [0, 1, 0], fov: 34 },
  // The winner lifts it.
  { from: 3.1, eye: [2.1, 0.7, -4.4], to: [1.2, 0.75, -4], at: [0, 1.55, 0], fov: 36 },
  // Second and third, over the shoulder of the crowd.
  { from: 6.4, eye: [-5.6, 1.2, -5.2], to: [-4.6, 1.3, -5.6], at: [0.4, 1, 0], fov: 40 },
  // Out to flags and paper.
  { from: 9.2, eye: [5, 2.6, -12], to: [8, 6, -21], at: [0, 1.7, 0], fov: 40 },
];

/** True in the first frame of another picture is up to the caller: this returns which one it is. */
export function podiumShot(stand: Spot, t: number, shot: Shot): number {
  let n = 0;
  while (n + 1 < CUTS.length && CUTS[n + 1]!.from <= t) n++;
  const cut = CUTS[n]!;
  const until = CUTS[n + 1]?.from ?? CEREMONY;
  const x = Math.max(0, Math.min(1, (t - cut.from) / (until - cut.from)));
  const u = x * x * (3 - 2 * x);
  const [ex, ey, ez] = [0, 1, 2].map((k) => mix(cut.eye[k]!, cut.to[k]!, u)) as [
    number,
    number,
    number,
  ];
  const [px, pz] = outOf(stand, ex, ez);
  const [ax, az] = outOf(stand, cut.at[0], cut.at[2]);
  shot.eye[0] = px;
  shot.eye[1] = stand.y + ey;
  shot.eye[2] = pz;
  shot.at[0] = ax;
  shot.at[1] = stand.y + cut.at[1];
  shot.at[2] = az;
  shot.fov = (cut.fov * Math.PI) / 180;
  shot.roll = 0;
  shot.focus = Math.hypot(px - ax, stand.y + ey - shot.at[1], pz - az);
  shot.aperture = 0.03;
  return n;
}
