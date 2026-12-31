/** Bones of everybody on two legs, and how hands, feet and trunk find their places. Facing +z, the left at +x. */
import type { V3 } from "@vektor/shell";

const NAMES = ["hips", "spine", "chest", "head", "armL", "foreL", "handL", "armR", "foreR", "handR", "legL", "shinL", "footL", "legR", "shinR", "footR", "braid", "braidMid", "braidEnd", "skirt"] as const; // prettier-ignore
export type Bone = (typeof NAMES)[number];
export const BONES = NAMES.length;
export const B = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<Bone, number>;

/** How somebody is built, metres. */
export interface Frame {
  hip: number;
  waist: number;
  chest: number;
  neck: number;
  /** Half between the shoulders, their height, and lengths of arm and leg. */
  shoulder: number;
  shoulderY: number;
  arm: readonly [number, number];
  legX: number;
  leg: readonly [number, number];
}
export const SLIM: Frame = { hip: 0.9, waist: 1.03, chest: 1.19, neck: 1.42, shoulder: 0.165, shoulderY: 1.355, arm: [0.27, 0.25], legX: 0.085, leg: [0.42, 0.41] }; // prettier-ignore

/** Where joints are at rest: arms stretched down and out a little. */
export function restOf(f: Frame): V3[] {
  const out: V3[] = [];
  const set = (b: Bone, p: V3): void => {
    out[B[b]] = p;
  };
  set("hips", [0, f.hip, 0]);
  set("spine", [0, f.waist, 0]);
  set("chest", [0, f.chest, 0]);
  set("head", [0, f.neck, 0]);
  for (const [k, a, b, c, l, s, t] of [
    [1, "armL", "foreL", "handL", "legL", "shinL", "footL"],
    [-1, "armR", "foreR", "handR", "legR", "shinR", "footR"],
  ] as const) {
    const [ux, uy] = [0.42, -0.9075];
    set(a, [k * f.shoulder, f.shoulderY, 0]);
    set(b, [k * (f.shoulder + ux * f.arm[0]), f.shoulderY + uy * f.arm[0], 0]);
    set(c, [k * (f.shoulder + ux * (f.arm[0] + f.arm[1])), f.shoulderY + uy * (f.arm[0] + f.arm[1]), 0]); // prettier-ignore
    set(l, [k * f.legX, f.hip - 0.02, 0]);
    set(s, [k * f.legX, f.hip - 0.02 - f.leg[0], 0]);
    set(t, [k * f.legX, f.hip - 0.02 - f.leg[0] - f.leg[1], 0]);
  }
  set("braid", [0, f.neck + 0.1, -0.105]);
  set("braidMid", [0, f.neck - 0.08, -0.135]);
  set("braidEnd", [0, f.neck - 0.26, -0.14]);
  set("skirt", [0, f.waist - 0.04, 0]);
  return out;
}

/** Everything that an attitude consists of. Metres and radians, in the space of whoever stands there. */
export const FIELDS = [
  "hipX", "hipY", "hipZ", "hipPitch", "hipYaw", "hipRoll",
  "pitch", "yaw", "roll", // of the chest against the hips; the spine takes half of it
  "headPitch", "headYaw", "headRoll",
  // Hands, from between the shoulders, in the chest's space; with `hold` 1 from the feet instead, whatever the trunk does.
  "handLX", "handLY", "handLZ", "handRX", "handRY", "handRZ", "hold",
  // How far the elbows point out, down is 0; and how far back they point.
  "elbowL", "elbowR",
  // Which way the blade points, in the chest's space.
  "aimX", "aimY", "aimZ",
  // Feet, from where they stand at rest, and the way the knees fall apart.
  "footLX", "footLY", "footLZ", "footLP", "footRX", "footRY", "footRZ", "footRP", "knee",
  "skirtPitch",
] as const; // prettier-ignore
export type Field = (typeof FIELDS)[number];
export const P = Object.fromEntries(FIELDS.map((n, i) => [n, i])) as Record<Field, number>;
export type Pose = Float32Array<ArrayBuffer>;
export type Some = Partial<Record<Field, number>>;
/** At ease: weight on one leg, the lantern low before her. */
const EASE: Some = { handLX: 0.2, handLY: -0.4, handLZ: 0.2, handRX: -0.24, handRY: -0.5, handRZ: 0.02, aimX: -0.15, aimY: -0.8, aimZ: -0.5, elbowL: 0.35, elbowR: 0.3, footLX: 0.02, footLZ: 0.06, footRX: -0.02, footRZ: -0.09, hipY: -0.012 }; // prettier-ignore
export const pose = (more: Some = {}, from?: Pose): Pose => {
  const out = new Float32Array(FIELDS.length);
  if (from) out.set(from);
  else for (const [k, v] of Object.entries(EASE)) out[P[k as Field]] = v;
  for (const [k, v] of Object.entries(more)) out[P[k as Field]] = v;
  return out;
};
export function mixPose(out: Pose, to: Pose, k: number): void {
  for (let i = 0; i < out.length; i++) out[i] = out[i]! + (to[i]! - out[i]!) * k;
}

const { sin, cos, sqrt, max } = Math;
type M3 = Float32Array;
/** Yaw, then pitch, then roll. Column by column. */
function turn(m: M3, pitch: number, yaw: number, roll: number): void {
  const [sx, cx, sy, cy, sz, cz] = [
    sin(pitch),
    cos(pitch),
    sin(yaw),
    cos(yaw),
    sin(roll),
    cos(roll),
  ];
  m[0] = cy * cz + sy * sx * sz;
  m[1] = cx * sz;
  m[2] = -sy * cz + cy * sx * sz;
  m[3] = -cy * sz + sy * sx * cz;
  m[4] = cx * cz;
  m[5] = sy * sz + cy * sx * cz;
  m[6] = sy * cx;
  m[7] = -sx;
  m[8] = cy * cx;
}
function times(o: M3, a: M3, b: M3): void {
  for (let c = 0; c < 3; c++) {
    const [x, y, z] = [b[c * 3]!, b[c * 3 + 1]!, b[c * 3 + 2]!];
    o[c * 3] = a[0]! * x + a[3]! * y + a[6]! * z;
    o[c * 3 + 1] = a[1]! * x + a[4]! * y + a[7]! * z;
    o[c * 3 + 2] = a[2]! * x + a[5]! * y + a[8]! * z;
  }
}
/** o = m * v + t */
function put(o: Float32Array, m: M3, x: number, y: number, z: number, t: Float32Array): void {
  const a = m[0]! * x + m[3]! * y + m[6]! * z + t[0]!;
  const b = m[1]! * x + m[4]! * y + m[7]! * z + t[1]!;
  const c = m[2]! * x + m[5]! * y + m[8]! * z + t[2]!;
  o[0] = a;
  o[1] = b;
  o[2] = c;
}
/** Axes with y along (dx, dy, dz) and z as near as can be to (hx, hy, hz). */
function axes(m: M3, dx: number, dy: number, dz: number, hx: number, hy: number, hz: number): void {
  const l = 1 / (sqrt(dx * dx + dy * dy + dz * dz) || 1);
  dx *= l;
  dy *= l;
  dz *= l;
  let [ax, ay, az] = [dy * hz - dz * hy, dz * hx - dx * hz, dx * hy - dy * hx];
  const k = 1 / (sqrt(ax * ax + ay * ay + az * az) || 1);
  ax *= k;
  ay *= k;
  az *= k;
  m[0] = ax;
  m[1] = ay;
  m[2] = az;
  m[3] = dx;
  m[4] = dy;
  m[5] = dz;
  m[6] = ay * dz - az * dy;
  m[7] = az * dx - ax * dz;
  m[8] = ax * dy - ay * dx;
}
function transposed(o: M3, a: M3): void {
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a[k * 3 + i]!;
}

/** Turns an attitude into matrices. One for each kind of body; it keeps nothing between two calls. */
export class Rig {
  readonly rest: V3[];
  /** Turned of each bone, and where its joint is, in the space of whoever it is. */
  private readonly r: M3[] = NAMES.map(() => new Float32Array(9));
  private readonly j: Float32Array[] = NAMES.map(() => new Float32Array(3));
  private readonly restArm: M3[] = [];
  private readonly restLeg = new Float32Array(9);
  private readonly a = new Float32Array(9);
  private readonly b = new Float32Array(9);
  private readonly v = new Float32Array(3);
  /** What the right hand holds, and what hangs from the left, as matrices into the world. */
  readonly tool = new Float32Array(16);
  readonly lantern = new Float32Array(16);
  /** The blade hangs at the belt. */
  sheathed = false;
  swayP = 0;
  swayR = 0;
  private readonly belt = new Float32Array(3);

  constructor(readonly frame: Frame) {
    this.rest = restOf(frame);
    for (const k of [1, -1]) {
      const m = new Float32Array(9);
      const t = new Float32Array(9);
      axes(m, k * 0.42, -0.9075, 0, 0, 0, 1);
      transposed(t, m);
      this.restArm.push(t);
    }
    const m = new Float32Array(9);
    axes(m, 0, -1, 0, 0, 0, 1);
    transposed(this.restLeg, m);
  }
  private chain(bone: number, parent: number): void {
    const [c, q] = [this.rest[bone]!, this.rest[parent]!];
    put(this.j[bone]!, this.r[parent]!, c[0] - q[0], c[1] - q[1], c[2] - q[2], this.j[parent]!);
  }

  private limb(
    upper: number,
    lower: number,
    end: number,
    tx: number,
    ty: number,
    tz: number,
    l1: number,
    l2: number,
    hx: number,
    hy: number,
    hz: number,
    rest: M3,
  ): void {
    // prettier-ignore
    const from = this.j[upper]!;
    let [dx, dy, dz] = [tx - from[0]!, ty - from[1]!, tz - from[2]!];
    let far = sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
    const most = (l1 + l2) * 0.998;
    if (far > most) {
      const k = most / far;
      dx *= k;
      dy *= k;
      dz *= k;
      far = most;
    }
    const least = Math.abs(l1 - l2) + 0.02;
    far = max(least, far);
    const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far);
    const out = sqrt(max(0, l1 * l1 - along * along));
    const k = 1 / (sqrt(dx * dx + dy * dy + dz * dz) || 1);
    const [ux, uy, uz] = [dx * k, dy * k, dz * k];
    // The bend goes where the hint points, square to the line.
    const q = hx * ux + hy * uy + hz * uz;
    let [px, py, pz] = [hx - q * ux, hy - q * uy, hz - q * uz];
    const p = 1 / (sqrt(px * px + py * py + pz * pz) || 1);
    px *= p;
    py *= p;
    pz *= p;
    const mid = this.j[lower]!;
    mid[0] = from[0]! + ux * along + px * out;
    mid[1] = from[1]! + uy * along + py * out;
    mid[2] = from[2]! + uz * along + pz * out;
    const last = this.j[end]!;
    last[0] = from[0]! + dx;
    last[1] = from[1]! + dy;
    last[2] = from[2]! + dz;
    // Front of a leg is where its knee points; the back of an elbow is the other way.
    const s = lower === B.shinL || lower === B.shinR ? 1 : -1;
    axes(
      this.a,
      mid[0]! - from[0]!,
      mid[1]! - from[1]!,
      mid[2]! - from[2]!,
      px * s,
      py * s,
      pz * s,
    );
    times(this.r[upper]!, this.a, rest);
    axes(
      this.a,
      last[0]! - mid[0]!,
      last[1]! - mid[1]!,
      last[2]! - mid[2]!,
      px * s,
      py * s,
      pz * s,
    );
    times(this.r[lower]!, this.a, rest);
  }

  /**
   * `out`: matrices from rest into the world. `tail`: pitch and roll of the three pieces of the braid, against the head.
   */
  solve(
    out: Float32Array,
    p: Pose,
    x: number,
    y: number,
    z: number,
    yaw: number,
    size: number,
    tail: ArrayLike<number>,
  ): void {
    // prettier-ignore
    const { r, j, rest, frame, a, b, v } = this;
    const hips = j[0]!;
    hips[0] = p[P.hipX]!;
    hips[1] = frame.hip + p[P.hipY]!;
    hips[2] = p[P.hipZ]!;
    turn(r[0]!, p[P.hipPitch]!, p[P.hipYaw]!, p[P.hipRoll]!);
    // Spine and chest take half each.
    turn(a, p[P.pitch]! / 2, p[P.yaw]! / 2, p[P.roll]! / 2);
    this.chain(B.spine, B.hips);
    times(r[B.spine]!, r[B.hips]!, a);
    this.chain(B.chest, B.spine);
    times(r[B.chest]!, r[B.spine]!, a);
    this.chain(B.head, B.chest);
    turn(b, p[P.headPitch]!, p[P.headYaw]!, p[P.headRoll]!);
    times(r[B.head]!, r[B.chest]!, b);
    this.chain(B.braid, B.head);
    turn(b, tail[0]!, 0, tail[1]!);
    times(r[B.braid]!, r[B.head]!, b);
    this.chain(B.braidMid, B.braid);
    turn(b, tail[2]!, 0, tail[3]!);
    times(r[B.braidMid]!, r[B.braid]!, b);
    this.chain(B.braidEnd, B.braidMid);
    turn(b, tail[4]!, 0, tail[5]!);
    times(r[B.braidEnd]!, r[B.braidMid]!, b);
    this.chain(B.skirt, B.spine);
    turn(b, p[P.skirtPitch]!, 0, 0);
    times(r[B.skirt]!, r[B.hips]!, b);
    this.chain(B.armL, B.chest);
    this.chain(B.armR, B.chest);
    const chest = r[B.chest]!;
    const heart = j[B.chest]!;
    const lift = frame.shoulderY - frame.chest;
    const hold = p[P.hold]!;
    const [l1, l2] = frame.arm;
    for (const k of [0, 1]) {
      const o = k ? P.handRX : P.handLX;
      const [hx, hy, hz] = [p[o]!, p[o + 1]!, p[o + 2]!];
      put(v, chest, hx, hy + lift, hz, heart);
      const tx = v[0]! + (hx - v[0]!) * hold;
      const ty = v[1]! + (hy - v[1]!) * hold;
      const tz = v[2]! + (hz - v[2]!) * hold;
      const e = p[k ? P.elbowR : P.elbowL]!;
      put(v, chest, (k ? -1 : 1) * (0.15 + e), -0.55, -0.8, ZERO);
      if (k) this.limb(B.armR, B.foreR, B.handR, tx, ty, tz, l1, l2, v[0]!, v[1]!, v[2]!, this.restArm[1]!); // prettier-ignore
      else this.limb(B.armL, B.foreL, B.handL, tx, ty, tz, l1, l2, v[0]!, v[1]!, v[2]!, this.restArm[0]!); // prettier-ignore
    }
    r[B.handL]!.set(r[B.foreL]!);
    r[B.handR]!.set(r[B.foreR]!);
    // Legs: the feet are where they are, whatever the trunk does.
    this.chain(B.legL, B.hips);
    this.chain(B.legR, B.hips);
    const foot = frame.hip - 0.02 - frame.leg[0] - frame.leg[1];
    const [t1, t2] = frame.leg;
    const hip = r[0]!;
    const [fx, fz] = [hip[6]!, hip[8]!];
    const out1 = 0.1 + p[P.knee]!;
    this.limb(B.legL, B.shinL, B.footL, frame.legX + p[P.footLX]!, foot + p[P.footLY]!, p[P.footLZ]!, t1, t2, fx + out1, 0.25, fz, this.restLeg); // prettier-ignore
    this.limb(B.legR, B.shinR, B.footR, -frame.legX + p[P.footRX]!, foot + p[P.footRY]!, p[P.footRZ]!, t1, t2, fx - out1, 0.25, fz, this.restLeg); // prettier-ignore
    turn(r[B.footL]!, p[P.footLP]!, 0.16, 0);
    turn(r[B.footR]!, p[P.footRP]!, -0.16, 0);

    // Into the world.
    const [s, c] = [sin(yaw), cos(yaw)];
    for (let i = 0; i < BONES; i++) {
      const [m, q, home, o] = [r[i]!, j[i]!, rest[i]!, i * 16];
      for (let k = 0; k < 3; k++) {
        const [vx, vy, vz] = [m[k * 3]!, m[k * 3 + 1]!, m[k * 3 + 2]!];
        out[o + k * 4] = (c * vx + s * vz) * size;
        out[o + k * 4 + 1] = vy * size;
        out[o + k * 4 + 2] = (c * vz - s * vx) * size;
        out[o + k * 4 + 3] = 0;
      }
      const wx = (c * q[0]! + s * q[2]!) * size + x;
      const wy = q[1]! * size + y;
      const wz = (c * q[2]! - s * q[0]!) * size + z;
      out[o + 12] = wx - out[o]! * home[0] - out[o + 4]! * home[1] - out[o + 8]! * home[2];
      out[o + 13] = wy - out[o + 1]! * home[0] - out[o + 5]! * home[1] - out[o + 9]! * home[2];
      out[o + 14] = wz - out[o + 2]! * home[0] - out[o + 6]! * home[1] - out[o + 10]! * home[2];
      out[o + 15] = 1;
    }
    // The blade's own y runs along it, from the right hand; its edge looks down and forward.
    put(v, chest, p[P.aimX]!, p[P.aimY]!, p[P.aimZ]!, ZERO);
    const [dx, dy, dz] = [v[0]!, v[1]!, v[2]!];
    put(v, chest, 0.25, -1, 0.3, ZERO);
    axes(a, dx, dy, dz, v[0]!, v[1]!, v[2]!);
    this.pin(this.tool, a, j[B.handR]!, s, c, size, x, y, z);
    if (this.sheathed) {
      // At the left hip, its point down and back.
      put(this.belt, hip, 0.155, 0.1, 0.03, hips);
      put(v, hip, 0.12, -0.8, -0.58, ZERO);
      const [ex, ey, ez] = [v[0]!, v[1]!, v[2]!];
      put(v, hip, 0.1, 0.5, -0.7, ZERO);
      axes(a, ex, ey, ez, v[0]!, v[1]!, v[2]!);
      this.pin(this.tool, a, this.belt, s, c, size, x, y, z);
    }
    // What hangs from the left hand hangs straight down, but for its swing.
    turn(a, this.swayP, 0, this.swayR);
    this.pin(this.lantern, a, j[B.handL]!, s, c, size, x, y, z);
  }
  private pin(
    tool: Float32Array,
    a: M3,
    h: Float32Array,
    s: number,
    c: number,
    size: number,
    x: number,
    y: number,
    z: number,
  ): void {
    // prettier-ignore
    for (let k = 0; k < 3; k++) {
      const [vx, vy, vz] = [a[k * 3]!, a[k * 3 + 1]!, a[k * 3 + 2]!];
      tool[k * 4] = (c * vx + s * vz) * size;
      tool[k * 4 + 1] = vy * size;
      tool[k * 4 + 2] = (c * vz - s * vx) * size;
      tool[k * 4 + 3] = 0;
    }
    tool[12] = (c * h[0]! + s * h[2]!) * size + x;
    tool[13] = h[1]! * size + y;
    tool[14] = (c * h[2]! - s * h[0]!) * size + z;
    tool[15] = 1;
  }
}
const ZERO = new Float32Array(3);
/** The two halves of a pair that dances. */
export const LEADS = pose({ hipY: -0.03, pitch: -0.04, headYaw: 0.3, headPitch: -0.05, handLX: 0.5, handLY: 0.06, handLZ: 0.26, elbowL: 0.8, handRX: -0.1, handRY: -0.12, handRZ: 0.42, elbowR: 0.9, footLZ: 0.2, footRZ: -0.16, footRY: 0.03, footRP: 0.3 }); // prettier-ignore
export const FOLLOWS = pose({ hipY: -0.02, hipPitch: -0.06, pitch: -0.16, headYaw: -0.4, headPitch: -0.12, handRX: -0.5, handRY: 0.06, handRZ: 0.26, elbowR: 0.8, handLX: 0.16, handLY: 0.06, handLZ: 0.4, elbowL: 0.9, footLZ: 0.1, footRZ: -0.24, footRP: 0.5, footRY: 0.05 }); // prettier-ignore
