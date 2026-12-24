/**
 * Down on the grass and up again: slides, falls, stumbles. A slide or fall is a list of moments, each a whole body in model
 * space, written for the right foot reaching (or, sideways, for a fall to the left) and mirrored for the other side. `lay`
 * passes through them smoothly; hips and feet are places in model space also while the trunk is rolled.
 */
import { Part } from "@vektor/football-wasm";
import { clamp, FOOT, Foot, HAND, Hand, mix, noise, P } from "@vektor/people";
import { handOut, hermite, window } from "./limbs";
import type { Mover } from "./mover";

/**
 * One moment: seconds, then
 * hips x y z · trunk pitch yaw roll · chest pitch yaw roll · head pitch yaw roll ·
 * right foot x y z pitch yaw knee · left foot the same ·
 * right wrist x y z · left wrist x y z · where right and left elbow point ·
 * how surely right and left wrist are at that place in model space (else they go with the trunk) ·
 * the whole body rolled over its long axis: lying along the way (`roll`), lying across it (`over`).
 */
type Moment = readonly number[];
const N = 40;
const HIPS = 0;
const TILT = 3;
const SPINE = 6;
const HEAD = 9;
const FEET = 12;
const HANDS = 24;
const ELBOWS = 30;
const SURE = 36;
const ROLL = 38;
const OVER = 39;
/** Height of the long axis of somebody who lies. */
const AXIS = 0.19;

// Elbows, against the trunk: out and back.
const EL = [0.6, -0.2, 1, -0.6, -0.2, 1] as const;

// prettier-ignore
const SLIDE: readonly Moment[] = [
  // Last stride.
  [0, 0, 0.84, 0, -0.1, 0, 0.05, -0.1, 0, 0, -0.15, 0, 0,
    0.1, 0.24, -0.42, 0.2, -0.1, 0.1, -0.11, 0.22, 0.34, -0.7, 0.1, 0.2,
    0.38, 0.98, 0.12, -0.34, 1.12, -0.28, ...EL, 0, 0, 0, 0],
  // Drops: the reaching leg shoots out, the other folds.
  [0.09, -0.05, 0.45, 0.04, 0.42, -0.1, 0.3, -0.1, -0.05, 0, -0.2, 0, 0.05,
    0.1, 0.16, -0.72, 0.45, -0.4, 0.05, -0.02, 0.2, 0.3, -0.9, 0.3, -0.1,
    0.6, 1.02, -0.22, -0.56, 0.42, 0.4, ...EL, 0.6, 0.7, 0, 0],
  // Ball.
  [0.167, -0.07, 0.17, -0.12, 0.72, -0.15, 0.48, -0.2, -0.1, -0.05, -0.2, -0.05, 0.1,
    0.1, 0.12, -0.87, 0.5, -0.65, 0.05, 0.17, 0.085, -0.2, -0.5, -0.9, 0.95,
    0.58, 0.82, -0.3, -0.6, 0.055, 0.34, ...EL, 1, 1, 0, 0],
  [0.34, -0.08, 0.16, -0.1, 0.82, -0.12, 0.46, -0.22, -0.08, -0.05, -0.15, -0.05, 0.1,
    0.1, 0.14, -0.86, 0.4, -0.5, 0.05, 0.18, 0.085, -0.2, -0.5, -0.9, 0.95,
    0.55, 0.68, -0.08, -0.62, 0.055, 0.38, ...EL, 1, 1, 0, 0],
  // Still sliding, begins to come up.
  [0.54, -0.09, 0.19, -0.06, 0.6, -0.1, 0.44, -0.3, -0.05, -0.05, -0.2, 0, 0.1,
    0.14, 0.11, -0.74, 0.2, -0.35, 0.1, 0.12, 0.085, -0.05, -0.6, -0.6, 0.2,
    0.46, 0.6, -0.3, -0.58, 0.055, 0.24, ...EL, 1, 1, 0, 0],
  // Up over the bent knee and the hand.
  [0.7, -0.1, 0.5, 0.04, -0.2, -0.05, 0.22, -0.2, 0, 0, -0.2, 0, 0.05,
    0.16, 0.105, -0.36, 0, -0.15, 0.15, -0.14, 0.11, 0.44, -0.9, 0.1, 1.4,
    0.3, 0.55, -0.36, -0.48, 0.07, -0.08, ...EL, 0.8, 1, 0, 0],
  [0.84, -0.04, 0.66, 0, -0.45, 0, 0.08, -0.15, 0, 0, -0.15, 0, 0,
    0.13, 0.105, -0.18, 0, -0.15, 0.15, -0.13, 0.16, 0.24, -0.6, 0.12, 0.15,
    0.32, 0.74, -0.34, -0.38, 0.68, -0.14, ...EL, 0.6, 0.3, 0, 0],
  [1.01, 0, 0.9, 0, -0.06, 0, 0, -0.03, 0, 0, -0.1, 0, 0,
    0.11, 0.105, -0.04, 0, -0.16, 0.16, -0.11, 0.105, 0.05, 0, 0.16, 0.16,
    0.25, 0.83, -0.06, -0.25, 0.83, -0.06, ...EL, 0, 0, 0, 0],
];

/** Down on the face, a skid, over onto the side. */
// prettier-ignore
const AHEAD: readonly Moment[] = [
  [0, 0, 0.88, 0, -0.15, 0, 0, -0.05, 0, 0, -0.1, 0, 0,
    0.1, 0.22, 0.3, -0.6, -0.1, 0.15, -0.1, 0.18, -0.3, 0.1, 0.1, 0.15,
    0.35, 1.05, -0.2, -0.35, 1, 0.15, ...EL, 0, 0, 0, 0],
  // The legs are gone.
  [0.13, 0, 0.8, -0.12, -0.55, 0.05, -0.04, 0.05, 0, 0, -0.1, 0, 0,
    0.17, 0.3, 0.45, -1, -0.15, 0.2, -0.1, 0.2, 0.34, -0.7, 0.1, 0.1,
    0.34, 1.2, -0.62, -0.42, 1.05, -0.55, ...EL, 0.7, 0.7, 0, 0],
  [0.27, 0, 0.52, -0.16, -1.05, 0.05, -0.08, 0.15, 0, 0, -0.35, 0, 0,
    0.18, 0.5, 0.5, -1.4, -0.15, 0.2, -0.13, 0.34, 0.55, -1.2, 0.1, 0.15,
    0.26, 0.45, -0.98, -0.3, 0.52, -0.94, ...EL, 1, 1, 0, 0],
  // Hands, then chest.
  [0.4, 0, 0.22, -0.2, -1.36, 0, -0.04, 0.28, 0, 0, -0.55, 0, 0,
    0.16, 0.36, 0.52, -1.5, -0.2, 0.2, -0.13, 0.18, 0.55, -1.5, 0.15, 0.3,
    0.3, 0.06, -0.86, -0.34, 0.06, -0.78, 1, 0.3, 0.3, -1, 0.3, 0.3, 1, 1, 0, 0],
  [0.6, 0, 0.16, -0.2, -1.46, 0, 0, 0.14, 0, 0, -0.75, -0.15, 0.1,
    0.14, 0.11, 0.56, -1.4, -0.2, 0.3, -0.14, 0.13, 0.55, -1.4, 0.2, 0.3,
    0.36, 0.06, -0.72, -0.4, 0.06, -0.58, 1, 0.4, 0, -1, 0.4, 0, 1, 1, 0.1, 0],
  // On the side, the knee drawn up, a hand to the shin.
  [0.86, 0, 0.2, -0.16, -1.25, 0, 0, -0.3, 0, 0, -0.9, 0, 0.3,
    0.12, 0.19, 0.04, -0.4, -0.3, 1.55, -0.06, 0.09, 0.52, -0.9, 0.2, -0.9,
    0.29, 0.27, -0.09, -0.22, 0.06, -0.72, 0.6, -0.2, 1, 0.2, -0.3, 1, 1, 1, 1.3, 0],
  [1.1, 0, 0.21, -0.14, -1.15, 0, 0, -0.42, 0, 0, -0.75, 0.1, 0.3,
    0.12, 0.18, 0, -0.3, -0.3, 1.55, -0.06, 0.09, 0.5, -0.9, 0.2, -0.9,
    0.31, 0.26, -0.12, -0.24, 0.06, -0.7, 0.6, -0.2, 1, 0.2, -0.3, 1, 1, 1, 1.18, 0],
  // Onto both hands and a knee.
  [1.36, 0, 0.45, -0.05, -1, 0, 0, -0.05, 0, 0, -0.3, 0, 0,
    0.15, 0.11, -0.2, 0, -0.15, 0.3, -0.13, 0.1, 0.45, -1.1, 0.1, 0.1,
    0.24, 0.28, -0.52, -0.26, 0.06, -0.55, ...EL, 0.6, 1, 0.15, 0],
  [1.58, 0, 0.64, 0, -0.55, 0, 0, -0.12, 0, 0, -0.1, 0, 0,
    0.13, 0.105, -0.14, 0, -0.15, 0.2, -0.13, 0.13, 0.3, -0.7, 0.12, 0.15,
    0.24, 0.62, -0.32, -0.34, 0.7, -0.1, ...EL, 0.8, 0.2, 0, 0],
  [1.82, 0, 0.9, 0, -0.06, 0, 0, -0.03, 0, 0, -0.1, 0, 0,
    0.11, 0.105, -0.03, 0, -0.16, 0.16, -0.11, 0.105, 0.04, 0, 0.16, 0.16,
    0.25, 0.83, -0.06, -0.25, 0.83, -0.06, ...EL, 0, 0, 0, 0],
];

/** To the left: hip, side, one roll over the shoulder across the way of the run. */
// prettier-ignore
const ASIDE: readonly Moment[] = [
  [0, 0, 0.88, 0, -0.15, 0, 0, -0.05, 0, 0, -0.1, 0, 0,
    0.1, 0.18, -0.3, 0.1, -0.1, 0.15, -0.1, 0.22, 0.3, -0.6, 0.1, 0.15,
    0.35, 1, 0.15, -0.35, 1.05, -0.2, ...EL, 0, 0, 0, 0],
  // Both feet are swept to the right.
  [0.14, -0.06, 0.76, -0.02, -0.2, 0.1, 0.45, 0, 0, 0.2, -0.15, 0, 0.2,
    0.4, 0.3, 0.12, -0.5, -0.3, 0.2, 0.18, 0.16, -0.1, -0.2, 0, 0.2,
    0.55, 1.35, -0.2, -0.64, 0.8, -0.3, ...EL, 0.3, 0.8, 0, 0],
  [0.27, -0.1, 0.48, 0, -0.15, 0.1, 1.0, 0, 0, 0.2, -0.1, 0, 0.45,
    0.56, 0.42, -0.04, -0.3, -0.2, 0.4, 0.4, 0.14, 0.12, -0.3, 0.1, 0.3,
    0.3, 1.1, -0.45, -0.82, 0.14, -0.22, 0.6, -0.2, 1, 0.1, -0.2, -1, 0.3, 1, 0, 0],
  // Hip and shoulder.
  [0.42, 0, 0.19, 0, -0.1, 0, 1.45, -0.1, 0, 0.05, -0.1, 0, 1.0,
    0.74, 0.3, -0.12, -0.2, -0.2, 0.3, 0.7, 0.12, 0.1, -0.3, 0.2, 0.3,
    -0.18, 0.34, -0.36, -0.5, 0.07, -0.42, 0.6, -0.2, 1, 0.1, -0.2, -1, 1, 1, 0, 0],
  // Rolling: tucked.
  [0.62, 0, 0.21, 0, -0.1, 0, 1.45, -0.45, 0, 0, -0.4, 0, 1.1,
    0.73, 0.25, -0.09, -0.3, -0.2, 0.3, 0.74, 0.16, 0.1, -0.4, 0.2, 0.3,
    0.18, 1.34, -0.18, -0.18, 1.4, -0.16, 0.2, -1, -0.3, -0.2, -1, -0.3, 0, 0, 0, -3],
  [0.86, 0, 0.19, 0, -0.1, 0, 1.45, -0.3, 0, 0, -0.2, 0, 1.0,
    0.73, 0.23, -0.08, -0.3, -0.2, 0.3, 0.75, 0.12, 0.08, -0.4, 0.2, 0.3,
    0.18, 1.3, -0.2, -0.18, 1.34, -0.2, 0.2, -1, -0.3, -0.2, -1, -0.3, 0, 0, 0, -6.2832],
  // Lies and holds the shin of the leg that is on top.
  [1.12, -0.04, 0.2, 0.02, -0.2, -0.1, 1.18, -0.65, -0.1, 0, -0.3, -0.1, 0.8,
    0.3, 0.22, 0.02, -0.3, -0.2, 0.2, 0.62, 0.09, 0.12, -0.5, 0.2, 0.2,
    0.08, 0.32, -0.3, -0.5, 0.07, -0.4, 0.6, -0.2, 1, 0.1, -0.2, -1, 1, 1, 0, -6.2832],
  // Props himself on the lower hand, a knee under him.
  [1.36, -0.12, 0.46, 0, -0.5, -0.1, 0.6, -0.15, 0, 0, -0.2, 0, 0.2,
    0.18, 0.105, -0.28, 0, -0.1, 0.3, 0.16, 0.1, 0.34, -1, 0.3, 0.1,
    0.18, 0.55, -0.35, -0.62, 0.07, -0.26, ...EL, 0.6, 1, 0, -6.2832],
  [1.58, -0.05, 0.66, 0, -0.45, 0, 0.15, -0.12, 0, 0, -0.1, 0, 0,
    0.14, 0.105, -0.16, 0, -0.15, 0.2, -0.06, 0.14, 0.3, -0.7, 0.12, 0.15,
    0.26, 0.64, -0.32, -0.4, 0.66, -0.1, ...EL, 0.8, 0.2, 0, -6.2832],
  [1.82, 0, 0.9, 0, -0.06, 0, 0, -0.03, 0, 0, -0.1, 0, 0,
    0.11, 0.105, -0.03, 0, -0.16, 0.16, -0.11, 0.105, 0.04, 0, 0.16, 0.16,
    0.25, 0.83, -0.06, -0.25, 0.83, -0.06, ...EL, 0, 0, 0, -6.2832],
];

/** Backwards: the feet fly, the seat, the back; sits up to the shin and rocks forward onto a knee. */
// prettier-ignore
const BEHIND: readonly Moment[] = [
  [0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, -0.1, 0, 0,
    0.1, 0.18, -0.35, 0.2, -0.1, 0.15, -0.1, 0.16, 0.25, -0.5, 0.1, 0.15,
    0.35, 1.05, -0.2, -0.35, 1, 0.15, ...EL, 0, 0, 0, 0],
  [0.14, 0, 0.78, 0.08, 0.45, -0.05, 0.05, -0.15, 0, 0, -0.35, 0, 0,
    0.14, 0.5, -0.58, 0.7, -0.15, 0.1, -0.12, 0.2, -0.3, 0.3, 0.15, 0.15,
    0.55, 1.45, -0.15, -0.6, 1.3, -0.25, ...EL, 0.6, 0.6, 0, 0],
  [0.27, 0, 0.47, 0.14, 0.75, -0.05, 0.12, -0.3, 0, 0, -0.4, 0, 0,
    0.16, 0.62, -0.56, 0.9, -0.15, 0.1, -0.14, 0.34, -0.44, 0.7, 0.15, 0.15,
    0.48, 0.5, 0.45, -0.46, 0.45, 0.5, ...EL, 0.9, 0.9, 0, 0],
  [0.4, 0, 0.18, 0.16, 1.02, 0, 0.1, -0.3, 0, 0, -0.35, 0, 0,
    0.17, 0.4, -0.55, 0.7, -0.2, 0.15, -0.13, 0.22, -0.54, 0.6, 0.2, 0.2,
    0.38, 0.06, 0.62, -0.42, 0.06, 0.56, 1, 0.5, 0.2, -1, 0.5, 0.2, 1, 1, 0, 0],
  // Flat on the back.
  [0.62, 0, 0.15, 0.1, 1.48, 0, 0, 0.02, 0, 0, 0.75, -0.2, 0.15,
    0.18, 0.1, -0.52, 0.7, -0.35, 0.25, -0.14, 0.12, -0.34, 0.2, 0.25, 0.25,
    0.58, 0.07, 0.3, -0.6, 0.07, 0.24, ...EL, 1, 1, 0, 0],
  // Curls up to the shin.
  [0.92, 0, 0.16, 0.1, 0.95, 0.1, -0.1, -0.55, 0, 0, -0.25, -0.1, 0,
    0.11, 0.09, -0.3, 0.1, -0.1, 0.1, -0.22, 0.09, -0.3, 0.05, 0.35, 0.5,
    0.17, 0.33, -0.3, -0.52, 0.06, 0.36, ...EL, 1, 1, 0, 0],
  [1.12, 0, 0.16, 0.1, 0.85, 0.12, -0.08, -0.6, 0, 0, -0.3, 0.1, 0,
    0.11, 0.085, -0.32, 0.1, -0.1, 0.1, -0.24, 0.085, -0.24, 0, 0.45, 0.8,
    0.16, 0.32, -0.3, -0.48, 0.06, 0.34, ...EL, 1, 1, 0, 0],
  [1.36, -0.05, 0.4, -0.08, -0.15, 0.05, 0.12, -0.45, 0, 0, -0.25, 0, 0,
    0.16, 0.105, -0.42, 0, -0.15, 0.3, -0.14, 0.1, 0.18, -1, 0.3, 0.1,
    0.22, 0.45, -0.48, -0.46, 0.07, -0.06, ...EL, 0.8, 1, 0, 0],
  [1.57, -0.02, 0.63, -0.06, -0.5, 0, 0.03, -0.15, 0, 0, -0.1, 0, 0,
    0.13, 0.105, -0.24, 0, -0.15, 0.2, -0.13, 0.14, 0.2, -0.6, 0.12, 0.15,
    0.24, 0.62, -0.38, -0.34, 0.68, -0.16, ...EL, 0.8, 0.3, 0, 0],
  [1.82, 0, 0.9, 0, -0.06, 0, 0, -0.03, 0, 0, -0.1, 0, 0,
    0.11, 0.105, -0.04, 0, -0.16, 0.16, -0.11, 0.105, 0.04, 0, 0.16, 0.16,
    0.25, 0.83, -0.06, -0.25, 0.83, -0.06, ...EL, 0, 0, 0, 0],
];

const S = new Float32Array(N);

/** The moment at `t`, through the list without a jolt, into `S`. */
function read(list: readonly Moment[], t: number): void {
  const last = list.length - 1;
  let n = 0;
  while (n < last - 1 && t > list[n + 1]![0]!) n++;
  const a = list[n]!;
  const b = list[n + 1]!;
  const before = list[Math.max(n - 1, 0)]!;
  const after = list[Math.min(n + 2, last)]!;
  const span = b[0]! - a[0]!;
  const e = clamp((t - a[0]!) / span);
  for (let c = 1; c <= N; c++) {
    const from = a[c]!;
    const to = b[c]!;
    const way = to - from;
    // Speeds at both ends: none where the value turns or rests, so nothing sinks under the grass.
    let va =
      n > 0 && (from - before[c]!) * way > 0
        ? ((to - before[c]!) / (b[0]! - before[0]!)) * span
        : 0;
    let vb =
      n < last - 1 && (after[c]! - to) * way > 0
        ? ((after[c]! - from) / (after[0]! - a[0]!)) * span
        : 0;
    va = clamp(va, -3 * Math.abs(way), 3 * Math.abs(way));
    vb = clamp(vb, -3 * Math.abs(way), 3 * Math.abs(way));
    S[c - 1] = hermite(from, va, to, vb, e);
  }
}

/** `S` as if seen in a mirror: right and left change places. */
function mirror(): void {
  for (const c of [
    HIPS,
    TILT + 1,
    TILT + 2,
    SPINE + 1,
    SPINE + 2,
    HEAD + 1,
    HEAD + 2,
    ROLL,
  ] as const)
    S[c] = -S[c]!;
  for (let c = 0; c < 6; c++) swap(FEET + c, FEET + 6 + c);
  for (let c = 0; c < 3; c++) {
    swap(HANDS + c, HANDS + 3 + c);
    swap(ELBOWS + c, ELBOWS + 3 + c);
  }
  swap(SURE, SURE + 1);
  for (const c of [
    FEET,
    FEET + 4,
    FEET + 6,
    FEET + 10,
    HANDS,
    HANDS + 3,
    ELBOWS,
    ELBOWS + 3,
  ] as const)
    S[c] = -S[c]!;
}
function swap(a: number, b: number): void {
  const x = S[a]!;
  S[a] = S[b]!;
  S[b] = x;
}

/** Writes `S` into the pose. */
function lay(me: Mover): void {
  const { pose, k, hands, tip } = me;
  me.ownFeet = true;
  const roll = S[ROLL]!;
  const sr = Math.sin(roll);
  const cr = Math.cos(roll);
  tip.roll = roll;
  tip.pitch = S[OVER]!;
  tip.y = AXIS;
  tip.z = S[HIPS + 2]!;
  // Places stay where they are written although the trunk rolls.
  for (let n = 0; n < 3; n++) {
    const o = n === 0 ? P.hips : P.foot + (n - 1) * FOOT;
    // Right foot first in a moment, left foot first in the pose.
    const c = n === 0 ? HIPS : FEET + (2 - n) * 6;
    const x = S[c]!;
    const y = S[c + 1]! - AXIS;
    pose[o] = (x * cr + y * sr) * k;
    pose[o + 1] = (-x * sr + y * cr + AXIS) * k;
    pose[o + 2] = S[c + 2]! * k;
    if (n === 0) continue;
    pose[o + Foot.pitch] = S[c + 3]!;
    pose[o + Foot.yaw] = S[c + 4]!;
    pose[o + Foot.roll] = 0;
    pose[o + Foot.toe] = 0;
    pose[o + Foot.knee] = S[c + 5]!;
  }
  for (let c = 0; c < 3; c++) {
    pose[P.tilt + c] = S[TILT + c]!;
    pose[P.spine + c] = S[SPINE + c]!;
    pose[P.head + c] = S[HEAD + c]!;
  }
  for (let i = 0; i < 2; i++) {
    const o = P.hand + i * HAND;
    const c = HANDS + (1 - i) * 3;
    const sure = clamp(S[SURE + 1 - i]!);
    for (let a = 0; a < 3; a++) {
      pose[o + a] = S[c + a]! * k;
      pose[o + Hand.elbow + a] = S[ELBOWS + (1 - i) * 3 + a]!;
      hands[i * 4 + a] = S[c + a]! * k;
    }
    hands[i * 4 + 3] = sure;
    pose[o + Hand.curl] = mix(0.45, 0.12, sure);
    pose[o + Hand.thumb] = 0.2;
    pose[o + Hand.spread] = 0.5 * sure;
    pose[o + Hand.flex] = 0;
    pose[o + Hand.twist] = 0.35;
  }
}

export function slide(me: Mover): void {
  const t = me.since;
  const left = me.part === Part.leftFoot;
  read(SLIDE, t);
  if (left) mirror();
  const { k } = me;
  // The foot goes exactly to the ball, and the seat with it.
  const w = window(t, 0.03, 0.165, 0.175, 0.4);
  if (w > 0) {
    const s = left ? -1 : 1;
    const c = FEET + (left ? 6 : 0);
    // Behind the ball as of the meeting; afterwards the foot goes on from there.
    const x = clamp(me.meet[0]! / k, -0.45, 0.45);
    const z = clamp(me.meet[2]! / k + 0.13, -1.1, -0.6);
    const dx = (x - s * 0.1) * w;
    const dz = (z + 0.87) * w;
    S[c] = S[c]! + dx;
    S[c + 1] = mix(S[c + 1]!, Math.max(me.meet[1]! / k, 0.11), w);
    S[c + 2] = S[c + 2]! + dz;
    S[HIPS] = S[HIPS]! + dx * 0.5;
    S[HIPS + 2] = S[HIPS + 2]! + dz * 0.8;
  }
  lay(me);
  me.attention = 1 - 0.5 * window(t, 0.05, 0.15, 0.6, 0.9);
  me.mood[0] = Math.max(me.mood[0]!, window(t, 0, 0.1, 0.4, 0.9));
}

export function fall(me: Mover): void {
  const t = me.since;
  const v = me.variant;
  read(v === 0 ? AHEAD : v === 3 ? BEHIND : ASIDE, t);
  if (v === 2) mirror();
  // It hurts: rocking, the head thrown.
  const pain = window(t, 0.4, 0.65, 1.15, 1.5);
  const rock = Math.sin(t * 11 + me.habit[4]! * 6) * pain;
  S[TILT + 2] = S[TILT + 2]! + 0.05 * rock * (v === 0 || v === 3 ? 1 : 0);
  S[SPINE] = S[SPINE]! - 0.07 * Math.abs(rock) - 0.05 * pain * me.habit[5]!;
  S[HEAD] = S[HEAD]! + 0.2 * pain * noise(me.time * 3.1, 5, me.seed);
  S[HEAD + 1] = S[HEAD + 1]! + 0.35 * pain * noise(me.time * 2.3, 9, me.seed);
  lay(me);
  me.attention = 1 - window(t, 0.05, 0.3, 1.25, 1.7);
  me.mood[0] = Math.max(me.mood[0]!, window(t, 0.1, 0.35, 1.3, 1.8));
  me.mood[3] = window(t, 0.35, 0.45, 1.2, 1.8) * (0.6 + 0.4 * me.habit[6]!);
  me.pose[P.jaw] = 0.35 * me.mood[3]!;
  me.pose[P.lids] = 0.6 * pain;
}

export function stumble(me: Mover): void {
  const { pose, k } = me;
  const t = me.since;
  // Thrown at once, caught again more slowly; the chest a little after the hips, the arms last.
  const hips = window(t, 0, 0.12, 0.16, 0.42);
  const chest = window(t, 0.03, 0.18, 0.21, 0.48);
  const arms = window(t, 0.04, 0.17, 0.3, 0.5);
  const swing = Math.sin(clamp(t / 0.5) * Math.PI * 2.4);
  if (me.variant === 0) {
    pose[P.hips + 1]! -= 0.11 * k * hips;
    pose[P.hips + 2]! -= 0.1 * k * hips;
    pose[P.tilt]! -= 0.5 * hips;
    pose[P.spine]! -= 0.3 * chest;
    pose[P.spine + 1]! += 0.18 * swing * chest;
    // The head comes up to see.
    pose[P.head]! -= 0.15 * chest;
    handOut(pose, k, 0, arms, 0.64, 1.46 + 0.2 * swing, -0.2 - 0.14 * swing, 0.8, -0.3, 0.7, 0.2);
    handOut(
      pose,
      k,
      1,
      arms * 0.95,
      0.52,
      1.24 - 0.2 * swing,
      -0.4 + 0.26 * swing,
      0.8,
      -0.2,
      0.8,
      0.2,
    );
  } else {
    // Pushed from the left (1): everything goes to the right.
    const to = me.variant === 1 ? 1 : -1;
    const far = me.variant === 1 ? 0 : 1;
    pose[P.hips]! += to * 0.11 * k * hips;
    pose[P.hips + 1]! -= 0.07 * k * hips;
    pose[P.tilt]! -= 0.12 * hips;
    pose[P.tilt + 1]! += to * 0.16 * chest;
    pose[P.tilt + 2]! -= to * 0.26 * hips;
    pose[P.spine + 2]! -= to * 0.24 * chest;
    pose[P.spine]! -= 0.12 * chest;
    pose[P.head + 2]! += to * 0.14 * chest;
    // The arm on the pushed side flies up, the other one reaches down and out.
    handOut(pose, k, far, arms, 0.62, 1.42 + 0.14 * swing, -0.08, 0.6, -0.8, 0.5, 0.2);
    handOut(
      pose,
      k,
      1 - far,
      arms,
      0.55,
      0.98 - 0.08 * swing,
      -0.25 + 0.12 * swing,
      0.8,
      -0.1,
      1,
      0.2,
    );
  }
  me.mood[0] = Math.max(me.mood[0]!, 0.8 * hips);
}
