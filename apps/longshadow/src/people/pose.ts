/**
 * A pose as a short list of numbers: where hips, hands and feet are and how the trunk bends. Moves write such lists,
 * lists blend by plain mixing, and `apply` turns one into bones. Model space: feet at the origin, looking along -Z, +X
 * to the right, metres and radians. Positive pitch looks up, positive yaw turns left, positive roll tips to the left.
 */
import { clamp } from "./mould";
import { ARM, bone, FINGERS, multiply, type Rig, rotate, solve } from "./skeleton";

/** Offsets. `hand` and `foot` hold two sets, the left one first. */
export const P = {
  /** Middle of the hips, xyz. */
  hips: 0,
  /** Pitch, yaw, roll. */
  tilt: 3,
  /** Of the chest against the hips. */
  spine: 6,
  /** Of the head against the way the person faces. */
  head: 9,
  jaw: 12,
  /** 1 shut. */
  lids: 13,
  /** Of the eyes against the head: yaw, pitch. */
  eyes: 14,
  hand: 16,
  foot: 42,
} as const;
export const HAND = 13;
export const FOOT = 8;
/** Within a hand: wrist xyz; where the elbow points xyz; bend to the palm, twist, bend to the thumb; curl of fingers, thumb. */
export const Hand = {
  at: 0,
  elbow: 3,
  flex: 6,
  twist: 7,
  side: 8,
  curl: 9,
  thumb: 10,
  spread: 11,
  grip: 12,
} as const;
/** Within a foot: ankle xyz, pitch, yaw, roll, bend of the toes, how far the knee points outwards. */
export const Foot = { at: 0, pitch: 3, yaw: 4, roll: 5, toe: 6, knee: 7 } as const;
export const POSE = P.foot + 2 * FOOT;
export type Pose = Float32Array;

const SIDE = [-1, 1] as const;
const ids = (name: string): readonly [number, number] => [bone(`${name}L`), bone(`${name}R`)];
const HIPS = bone("hips");
const [SPINE, CHEST, NECK, HEAD, JAW] = ["spine", "chest", "neck", "head", "jaw"].map(bone) as [
  number,
  number,
  number,
  number,
  number,
];
const EYE = ids("eye");
const LID = ids("lid");
const CLAV = ids("clav");
const ARMS = ids("arm");
const FORE = ids("fore");
const TWIST = ids("twist");
const HANDS = ids("hand");
const THIGH = ids("thigh");
const SHIN = ids("shin");
const FEET = ids("foot");
const TOE = ids("toe");
const CLOTH = bone("hem0_0");
const FINGER = FINGERS.map((f) => [ids(`${f}1`), ids(`${f}2`)] as const);

/** Standing still, arms hanging. */
export function standing(rig: Rig): Pose {
  const pose = new Float32Array(POSE);
  const { rest } = rig;
  pose.set(rest.subarray(HIPS * 3, HIPS * 3 + 3), P.hips);
  pose[P.hips + 1]! -= 0.012;
  for (const s of [0, 1]) {
    const hand = P.hand + s * HAND;
    const wrist = HANDS[s]! * 3;
    pose[hand] = rest[ARMS[s]! * 3]! + SIDE[s]! * 0.055;
    pose[hand + 1] = rest[wrist + 1]! - 0.02;
    pose[hand + 2] = -0.055;
    pose.set([SIDE[s]! * 0.35, 0, 1], hand + Hand.elbow);
    pose[hand + Hand.twist] = 0.35;
    pose[hand + Hand.curl] = 0.42;
    pose[hand + Hand.thumb] = 0.25;
    const foot = P.foot + s * FOOT;
    pose.set(rest.subarray(FEET[s]! * 3, FEET[s]! * 3 + 3), foot);
    pose[foot] = SIDE[s]! * (Math.abs(pose[foot]!) + 0.012);
    pose[foot + Foot.yaw] = -SIDE[s]! * 0.16;
    pose[foot + Foot.knee] = 0.16;
  }
  return pose;
}

/** Rotation from pitch, yaw, roll into `out`. */
export function euler(
  out: Float32Array,
  o: number,
  pitch: number,
  yaw: number,
  roll: number,
): void {
  const [sx, cx] = [Math.sin(pitch / 2), Math.cos(pitch / 2)];
  const [sy, cy] = [Math.sin(yaw / 2), Math.cos(yaw / 2)];
  const [sz, cz] = [Math.sin(roll / 2), Math.cos(roll / 2)];
  // yaw * pitch * roll
  out[o] = cy * sx * cz + sy * cx * sz;
  out[o + 1] = sy * cx * cz - cy * sx * sz;
  out[o + 2] = cy * cx * sz - sy * sx * cz;
  out[o + 3] = cy * cx * cz + sy * sx * sz;
}

/** The rotation whose -Y runs along d and whose -Z leans towards p, both any length. */
export function frame(
  out: Float32Array,
  o: number,
  dx: number,
  dy: number,
  dz: number,
  px: number,
  py: number,
  pz: number,
): void {
  const l = Math.hypot(dx, dy, dz) || 1;
  const [yx, yy, yz] = [-dx / l, -dy / l, -dz / l];
  // x = y cross z with z = -p.
  let [xx, xy, xz] = [-(yy * pz - yz * py), -(yz * px - yx * pz), -(yx * py - yy * px)];
  const n = Math.hypot(xx, xy, xz);
  if (n < 1e-6) {
    xx = 1;
    xy = xz = 0;
  } else {
    xx /= n;
    xy /= n;
    xz /= n;
  }
  const [zx, zy, zz] = [xy * yz - xz * yy, xz * yx - xx * yz, xx * yy - xy * yx];
  const trace = xx + yy + zz;
  if (trace > 0) {
    const s = 2 * Math.sqrt(trace + 1);
    out[o] = (yz - zy) / s;
    out[o + 1] = (zx - xz) / s;
    out[o + 2] = (xy - yx) / s;
    out[o + 3] = s / 4;
  } else if (xx > yy && xx > zz) {
    const s = 2 * Math.sqrt(Math.max(1 + xx - yy - zz, 1e-12));
    out[o] = s / 4;
    out[o + 1] = (yx + xy) / s;
    out[o + 2] = (zx + xz) / s;
    out[o + 3] = (yz - zy) / s;
  } else if (yy > zz) {
    const s = 2 * Math.sqrt(Math.max(1 + yy - xx - zz, 1e-12));
    out[o] = (yx + xy) / s;
    out[o + 1] = s / 4;
    out[o + 2] = (zy + yz) / s;
    out[o + 3] = (zx - xz) / s;
  } else {
    const s = 2 * Math.sqrt(Math.max(1 + zz - xx - yy, 1e-12));
    out[o] = (zx + xz) / s;
    out[o + 1] = (zy + yz) / s;
    out[o + 2] = s / 4;
    out[o + 3] = (xy - yx) / s;
  }
}

const q = new Float32Array(4);
const r = new Float32Array(4);
const v = new Float32Array(3);
const w = new Float32Array(3);

/** Gives a bone, whose parent is solved, this rotation in the world. */
export function turnTo(rig: Rig, i: number, parent: number, want: Float32Array, at = 0): void {
  const { world, turn } = rig;
  const p = parent * 4;
  r[0] = -world[p]!;
  r[1] = -world[p + 1]!;
  r[2] = -world[p + 2]!;
  r[3] = world[p + 3]!;
  multiply(turn, i * 4, r, 0, want, at);
}

/** Undoes the rest direction of a bone: rotates it to hang along -Y, bending towards -Z (or +Z for elbows). */
const RESTS = new WeakMap<Float32Array, Float32Array>();
const PAIRS = [
  ...THIGH.map((t, s) => [t, SHIN[s]!, FEET[s]!, -1]),
  ...ARMS.map((a, s) => [a, FORE[s]!, HANDS[s]!, 1]),
];
function rests(rest: Float32Array): Float32Array {
  let known = RESTS.get(rest);
  if (known) return known;
  known = new Float32Array(PAIRS.length * 8);
  PAIRS.forEach(([a, b, c, to], i) => {
    for (const [k, from, end] of [
      [0, a!, b!],
      [1, b!, c!],
    ] as const) {
      const d = [0, 1, 2].map((o) => rest[end * 3 + o]! - rest[from * 3 + o]!) as [
        number,
        number,
        number,
      ];
      const o = i * 8 + k * 4;
      frame(known!, o, ...d, 0, 0, to!);
      for (let n = 0; n < 3; n++) known![o + n]! *= -1;
    }
  });
  RESTS.set(rest, known);
  return known;
}

/**
 * Bends a limb of two bones so that its end comes to the target (world), with knee or elbow towards the pole. Too far
 * away: it stretches out towards it. `pair`: 0, 1 legs, 2, 3 arms.
 */
function reachFor(
  rig: Rig,
  pair: number,
  parent: number,
  tx: number,
  ty: number,
  tz: number,
  px: number,
  py: number,
  pz: number,
): void {
  const [a, b, c] = PAIRS[pair]! as [number, number, number, number];
  const { rest, at } = rig;
  solve(rig, a, a + 1);
  const length = (i: number, j: number): number =>
    Math.hypot(
      rest[i * 3]! - rest[j * 3]!,
      rest[i * 3 + 1]! - rest[j * 3 + 1]!,
      rest[i * 3 + 2]! - rest[j * 3 + 2]!,
    );
  const l1 = length(a, b);
  const l2 = length(b, c);
  let dx = tx - at[a * 3]!;
  let dy = ty - at[a * 3 + 1]!;
  let dz = tz - at[a * 3 + 2]!;
  const far = Math.hypot(dx, dy, dz) || 1e-6;
  dx /= far;
  dy /= far;
  dz /= far;
  const d = clamp(far, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.9985);
  // The pole square to the way there.
  const along = px * dx + py * dy + pz * dz;
  let ox = px - along * dx;
  let oy = py - along * dy;
  let oz = pz - along * dz;
  const o = Math.hypot(ox, oy, oz) || 1;
  ox /= o;
  oy /= o;
  oz /= o;
  const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sin = Math.sqrt(1 - cos * cos);
  const [ux, uy, uz] = [dx * cos + ox * sin, dy * cos + oy * sin, dz * cos + oz * sin];
  const known = rests(rest);
  frame(q, 0, ux, uy, uz, ox, oy, oz);
  multiply(q, 0, q, 0, known, pair * 8);
  turnTo(rig, a, parent, q);
  solve(rig, a, a + 1);
  const [ex, ey, ez] = [at[a * 3]! + ux * l1, at[a * 3 + 1]! + uy * l1, at[a * 3 + 2]! + uz * l1];
  frame(
    q,
    0,
    at[a * 3]! + dx * d - ex,
    at[a * 3 + 1]! + dy * d - ey,
    at[a * 3 + 2]! + dz * d - ez,
    ox,
    oy,
    oz,
  );
  multiply(q, 0, q, 0, known, pair * 8 + 4);
  turnTo(rig, b, a, q);
  solve(rig, b, b + 1);
}

/**
 * Bends the bones to the pose of somebody who stands at `root` and faces `yaw`. Hems, scarves and plaits are left
 * to cloth.ts.
 */
export function apply(rig: Rig, pose: Pose, root: ArrayLike<number>, yaw: number): void {
  const { rest, turn } = rig;
  const k = rest[HEAD * 3 + 1]! / 1.525;
  euler(q, 0, 0, yaw, 0);
  const facing = [q[0]!, q[1]!, q[2]!, q[3]!] as const;
  const back = (): void => q.set(facing);
  rotate(rig.root, 0, q, 0, pose[P.hips]!, pose[P.hips + 1]!, pose[P.hips + 2]!);
  for (let c = 0; c < 3; c++) rig.root[c]! += root[c]!;
  euler(r, 0, pose[P.tilt]!, pose[P.tilt + 1]!, pose[P.tilt + 2]!);
  multiply(turn, HIPS * 4, q, 0, r, 0);
  const s = P.spine;
  euler(turn, SPINE * 4, pose[s]! * 0.5, pose[s + 1]! * 0.45, pose[s + 2]! * 0.5);
  euler(turn, CHEST * 4, pose[s]! * 0.5, pose[s + 1]! * 0.55, pose[s + 2]! * 0.5);
  solve(rig, HIPS, CHEST + 1);
  // The head looks where it wants; the neck goes half of the way.
  euler(r, 0, pose[P.head]!, pose[P.head + 1]!, pose[P.head + 2]!);
  multiply(q, 0, q, 0, r, 0);
  const c4 = CHEST * 4;
  const { world } = rig;
  let dot = 0;
  for (let c = 0; c < 4; c++) dot += q[c]! * world[c4 + c]!;
  let sum = 0;
  for (let c = 0; c < 4; c++) {
    w4[c] = q[c]! * (dot < 0 ? -1 : 1) + world[c4 + c]!;
    sum += w4[c]! * w4[c]!;
  }
  sum = Math.sqrt(sum) || 1;
  for (let c = 0; c < 4; c++) w4[c]! /= sum;
  const headWorld = [q[0]!, q[1]!, q[2]!, q[3]!] as const;
  turnTo(rig, NECK, CHEST, w4);
  solve(rig, NECK, NECK + 1);
  q.set(headWorld);
  turnTo(rig, HEAD, NECK, q);
  euler(turn, JAW * 4, -pose[P.jaw]!, 0, 0);
  solve(rig, HEAD, JAW + 1);

  for (let i = 0; i < 2; i++) {
    const side = SIDE[i]!;
    euler(turn, EYE[i]! * 4, pose[P.eyes + 1]!, pose[P.eyes]!, 0);
    // The upper lid follows the eye down.
    euler(turn, LID[i]! * 4, pose[P.eyes + 1]! * 0.6 - pose[P.lids]! * 0.62, 0, 0);
    solve(rig, EYE[i]!, LID[i]! + 1);

    const h = P.hand + i * HAND;
    back();
    rotate(v, 0, q, 0, pose[h]!, pose[h + 1]!, pose[h + 2]!);
    rotate(w, 0, q, 0, pose[h + 3]!, pose[h + 4]!, pose[h + 5]!);
    for (let c = 0; c < 3; c++) v[c]! += root[c]!;
    // Shoulders rise with the hand and go forward with it.
    const up = clamp((pose[h + 1]! - rest[ARMS[i]! * 3 + 1]!) / (0.5 * k), 0, 1);
    const ahead = clamp((-pose[h + 2]! - 0.1) / (0.5 * k), -0.4, 1);
    euler(turn, CLAV[i]! * 4, 0, side * 0.24 * ahead, side * 0.42 * up);
    solve(rig, CLAV[i]!, CLAV[i]! + 1);
    reachFor(rig, 2 + i, CLAV[i]!, v[0]!, v[1]!, v[2]!, w[0]!, w[1]!, w[2]!);
    const twist = side * pose[h + Hand.twist]!;
    const o = TWIST[i]! * 4;
    axis(turn, o, side, twist * 0.5);
    axis(r, 0, side, twist);
    euler(q, 0, pose[h + Hand.side]!, 0, -side * pose[h + Hand.flex]!);
    multiply(turn, HANDS[i]! * 4, r, 0, q, 0);
    const curl = pose[h + Hand.curl]!;
    FINGER.forEach(([one, two], f) => {
      const thumb = f === 0;
      const c = thumb ? pose[h + Hand.thumb]! : curl * (0.86 + 0.07 * f);
      const spread = pose[h + Hand.spread]! * (f - 2.2) * -0.12;
      euler(turn, one[i]! * 4, thumb ? -c * 0.35 : spread, 0, -side * c * (thumb ? 0.9 : 0.95));
      euler(turn, two[i]! * 4, 0, 0, -side * c * (thumb ? 0.5 : 1.15));
    });
    solve(rig, TWIST[i]!, FINGER[4]![1][i]! + 1);

    const f = P.foot + i * FOOT;
    back();
    rotate(v, 0, q, 0, pose[f]!, pose[f + 1]!, pose[f + 2]!);
    for (let c = 0; c < 3; c++) v[c]! += root[c]!;
    const out = side * pose[f + Foot.knee]! - pose[f + Foot.yaw]! * 0.7;
    rotate(w, 0, q, 0, Math.sin(out), 0.05, -Math.cos(out));
    reachFor(rig, i, HIPS, v[0]!, v[1]!, v[2]!, w[0]!, w[1]!, w[2]!);
    back();
    euler(r, 0, pose[f + Foot.pitch]!, pose[f + Foot.yaw]!, pose[f + Foot.roll]!);
    multiply(q, 0, q, 0, r, 0);
    turnTo(rig, FEET[i]!, SHIN[i]!, q);
    euler(turn, TOE[i]! * 4, pose[f + Foot.toe]!, 0, 0);
    solve(rig, FEET[i]!, TOE[i]! + 1);
  }
  // Cloth hangs as it hung last; whoever has it near moves it after this.
  solve(rig, CLOTH);
}
const w4 = new Float32Array(4);

/** Rotation about the arm of the rest pose. */
function axis(out: Float32Array, o: number, side: number, angle: number): void {
  const s = Math.sin(angle / 2);
  out[o] = side * ARM[0] * s;
  out[o + 1] = ARM[1] * s;
  out[o + 2] = 0;
  out[o + 3] = Math.cos(angle / 2);
}

/** out = mix(out, to, t), all channels. */
export function blend(out: Pose, to: Pose, t: number): void {
  if (t <= 0) return;
  for (let i = 0; i < POSE; i++) out[i]! += (to[i]! - out[i]!) * t;
}
