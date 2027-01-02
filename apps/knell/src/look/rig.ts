/** Bones of everybody who walks on two legs, and how hands, feet and trunk find their places. Facing +z, the left at +x. */
import type { V3 } from "@vektor/shell";

const NAMES = ["hips", "spine", "chest", "head", "armL", "foreL", "handL", "armR", "foreR", "handR", "legL", "shinL", "footL", "legR", "shinR", "footR", "tail", "tailEnd"] as const; // prettier-ignore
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
export const PERSON: Frame = { hip: 0.94, waist: 1.08, chest: 1.26, neck: 1.5, shoulder: 0.2, shoulderY: 1.43, arm: [0.29, 0.27], legX: 0.1, leg: [0.44, 0.43] }; // prettier-ignore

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
    // prettier-ignore
    const [sx, sy] = [f.shoulder, f.shoulderY];
    const [ux, uy] = [0.42, -0.9075];
    set(a, [k * sx, sy, 0]);
    set(b, [k * (sx + ux * f.arm[0]), sy + uy * f.arm[0], 0]);
    set(c, [k * (sx + ux * (f.arm[0] + f.arm[1])), sy + uy * (f.arm[0] + f.arm[1]), 0]);
    set(l, [k * f.legX, f.hip - 0.02, 0]);
    set(s, [k * f.legX, f.hip - 0.02 - f.leg[0], 0]);
    set(t, [k * f.legX, f.hip - 0.02 - f.leg[0] - f.leg[1], 0]);
  }
  set("tail", [0, f.shoulderY, -0.12]);
  set("tailEnd", [0, f.shoulderY - 0.24, -0.14]);
  return out;
}

/** Everything that an attitude consists of. Metres and radians, in the space of whoever stands there. */
export const FIELDS = [
  "hipX", "hipY", "hipZ", "hipPitch", "hipYaw", "hipRoll",
  "pitch", "yaw", "roll", // of the chest against the hips; the spine takes half of it
  "headPitch", "headYaw", "headRoll",
  // The grip of what is held with both hands, seen from the chest, and which way it points.
  "gripX", "gripY", "gripZ", "aimX", "aimY", "aimZ",
  // 0: the left hand holds on, too. 1: it is at a place of its own.
  "free", "leftX", "leftY", "leftZ",
  // Feet, from where they stand at rest.
  "footLX", "footLY", "footLZ", "footLP", "footRX", "footRY", "footRZ", "footRP",
  // How far apart the hands are on the shaft; elbows out.
  "hold", "elbow",
] as const; // prettier-ignore
export type Field = (typeof FIELDS)[number];
export const P = Object.fromEntries(FIELDS.map((n, i) => [n, i])) as Record<Field, number>;
export type Pose = Float32Array<ArrayBuffer>;
/** Standing at ease, a tool in the right hand and across the body. */
const EASE: Partial<Record<Field, number>> = { gripX: -0.24, gripY: -0.42, gripZ: 0.2, aimX: 0.35, aimY: 0.45, aimZ: 0.82, free: 0, leftX: 0.34, leftY: -0.5, leftZ: 0.12, hold: 0.34, elbow: 0.3, footLX: 0.05, footLZ: 0.09, footRX: -0.05, footRZ: -0.1, hipY: -0.03 }; // prettier-ignore
export const pose = (more: Partial<Record<Field, number>> = {}, from?: Pose): Pose => {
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
  /** Where the tool is: its grip and which way, in the world, as a matrix. */
  readonly tool = new Float32Array(16);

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

  /** `out`: matrices from rest into the world. `tail` swings the scarf: pitch and yaw of its two pieces. */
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
    const chain = (bone: number, parent: number): void => {
      const [c, q] = [rest[bone]!, rest[parent]!];
      put(j[bone]!, r[parent]!, c[0] - q[0], c[1] - q[1], c[2] - q[2], j[parent]!);
    };
    chain(B.spine, B.hips);
    times(r[B.spine]!, r[B.hips]!, a);
    chain(B.chest, B.spine);
    times(r[B.chest]!, r[B.spine]!, a);
    chain(B.head, B.chest);
    turn(b, p[P.headPitch]!, p[P.headYaw]!, p[P.headRoll]!);
    // The head does not follow all that the chest does.
    times(r[B.head]!, r[B.chest]!, b);
    chain(B.tail, B.chest);
    turn(b, tail[0]!, tail[1]!, 0);
    times(r[B.tail]!, r[B.chest]!, b);
    chain(B.tailEnd, B.tail);
    turn(b, tail[2]!, tail[3]!, 0);
    times(r[B.tailEnd]!, r[B.tail]!, b);
    chain(B.armL, B.chest);
    chain(B.armR, B.chest);
    const chest = r[B.chest]!;
    const heart = j[B.chest]!;
    // The tool, and the hands on it.
    const [ax, ay, az] = [p[P.aimX]!, p[P.aimY]!, p[P.aimZ]!];
    const al = 1 / (sqrt(ax * ax + ay * ay + az * az) || 1);
    const [gx, gy, gz] = [p[P.gripX]!, p[P.gripY]! + frame.shoulderY - frame.chest, p[P.gripZ]!];
    put(v, chest, gx, gy, gz, heart);
    const [rx, ry, rz] = [v[0]!, v[1]!, v[2]!];
    const e = p[P.elbow]!;
    const [l1, l2] = frame.arm;
    put(v, chest, -0.5 - e, -0.7, -0.75, ZERO);
    this.limb(B.armR, B.foreR, B.handR, rx, ry, rz, l1, l2, v[0]!, v[1]!, v[2]!, this.restArm[1]!);
    const free = p[P.free]!;
    const hold = p[P.hold]! * al;
    const [hx, hy, hz] = [gx + ax * hold, gy + ay * hold, gz + az * hold];
    const lift = frame.shoulderY - frame.chest;
    put(v, chest, hx + (p[P.leftX]! - hx) * free, hy + (p[P.leftY]! + lift - hy) * free, hz + (p[P.leftZ]! - hz) * free, heart); // prettier-ignore
    const [lx, ly, lz] = [v[0]!, v[1]!, v[2]!];
    put(v, chest, 0.5 + e, -0.7, -0.75, ZERO);
    this.limb(B.armL, B.foreL, B.handL, lx, ly, lz, l1, l2, v[0]!, v[1]!, v[2]!, this.restArm[0]!);
    r[B.handL]!.set(r[B.foreL]!);
    r[B.handR]!.set(r[B.foreR]!);
    // Legs: the feet are where they are, whatever the trunk does.
    chain(B.legL, B.hips);
    chain(B.legR, B.hips);
    const foot = frame.hip - 0.02 - frame.leg[0] - frame.leg[1];
    const [t1, t2] = frame.leg;
    const hip = r[0]!;
    const [fx, fz] = [hip[6]!, hip[8]!];
    this.limb(B.legL, B.shinL, B.footL, frame.legX + p[P.footLX]!, foot + p[P.footLY]!, p[P.footLZ]!, t1, t2, fx + 0.16, 0.1, fz, this.restLeg); // prettier-ignore
    this.limb(B.legR, B.shinR, B.footR, -frame.legX + p[P.footRX]!, foot + p[P.footRY]!, p[P.footRZ]!, t1, t2, fx - 0.16, 0.1, fz, this.restLeg); // prettier-ignore
    turn(r[B.footL]!, p[P.footLP]!, 0.22, 0);
    turn(r[B.footR]!, p[P.footRP]!, -0.22, 0);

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
    // The tool's own y runs along its shaft; what it strikes with looks down and forward.
    put(v, chest, ax, ay, az, ZERO);
    const [dx, dy, dz] = [v[0]!, v[1]!, v[2]!];
    put(v, chest, 0, -1, 0.25, ZERO);
    axes(a, dx, dy, dz, v[0]!, v[1]!, v[2]!);
    const { tool } = this;
    for (let k = 0; k < 3; k++) {
      const [vx, vy, vz] = [a[k * 3]!, a[k * 3 + 1]!, a[k * 3 + 2]!];
      tool[k * 4] = (c * vx + s * vz) * size;
      tool[k * 4 + 1] = vy * size;
      tool[k * 4 + 2] = (c * vz - s * vx) * size;
      tool[k * 4 + 3] = 0;
    }
    const h = j[B.handR]!;
    tool[12] = (c * h[0]! + s * h[2]!) * size + x;
    tool[13] = h[1]! * size + y;
    tool[14] = (c * h[2]! - s * h[0]!) * size + z;
    tool[15] = 1;
  }
}
const ZERO = new Float32Array(3);
