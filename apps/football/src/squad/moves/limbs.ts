/** Small tools for writing poses. A pose is written upright, in metres of a body 1.7 m high times `k`; see `Mover` for what follows. */
import { clamp, FOOT, Foot, Hand, HAND, P, type Pose } from "@vektor/people";

export const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
export const sideOf = (i: number): number => (i === 0 ? -1 : 1);
/** Of the shoulders in the rest pose. */
const SHOULDER = 1.372;

/** From a to b in t 0..1; the speeds are per unit of t. */
export function hermite(a: number, va: number, b: number, vb: number, t: number): number {
  const u = 1 - t;
  return a * (1 + 2 * t) * u * u + va * t * u * u + b * t * t * (3 - 2 * t) - vb * t * t * u;
}
/** Up from 0 at `a` to 1 at `b`, down again from `c` to `d`; all in seconds. */
export function window(x: number, a: number, b: number, c: number, d: number): number {
  const up = b > a ? clamp((x - a) / (b - a)) : x >= a ? 1 : 0;
  const down = d > c ? clamp((d - x) / (d - c)) : x <= c ? 1 : 0;
  const t = Math.min(up, down);
  return t * t * (3 - 2 * t);
}

/** Brings a hand to a place by `w`, elbow and fingers with it. Upright coordinates for a body of 1.7 m, x to the right. */
export function hand(
  pose: Pose,
  k: number,
  i: number,
  w: number,
  x: number,
  y: number,
  z: number,
  ex: number,
  ey: number,
  ez: number,
  curl = 0.5,
): void {
  if (w <= 0) return;
  const o = P.hand + i * HAND;
  pose[o] = pose[o]! + (x * k - pose[o]!) * w;
  pose[o + 1] = pose[o + 1]! + (y * k - pose[o + 1]!) * w;
  pose[o + 2] = pose[o + 2]! + (z * k - pose[o + 2]!) * w;
  pose[o + 3] = pose[o + 3]! + (ex - pose[o + 3]!) * w;
  pose[o + 4] = pose[o + 4]! + (ey - pose[o + 4]!) * w;
  pose[o + 5] = pose[o + 5]! + (ez - pose[o + 5]!) * w;
  pose[o + Hand.curl] = pose[o + Hand.curl]! + (curl - pose[o + Hand.curl]!) * w;
  pose[o + Hand.thumb] = pose[o + Hand.thumb]! + (curl * 0.6 - pose[o + Hand.thumb]!) * w;
}

/** The same with `out` instead of x: away from the body on the hand's own side; the elbow points outwards by `ex`. */
export function handOut(
  pose: Pose,
  k: number,
  i: number,
  w: number,
  out: number,
  y: number,
  z: number,
  ex: number,
  ey: number,
  ez: number,
  curl = 0.5,
): void {
  const s = sideOf(i);
  hand(pose, k, i, w, s * out, y, z, s * ex, ey, ez, curl);
}

/** An arm that swings from the shoulder: `a` forward, `bend` of the elbow, `out` from the body, all radians. */
export function swingArm(
  pose: Pose,
  k: number,
  i: number,
  w: number,
  a: number,
  bend: number,
  out: number,
  curl = 0.7,
): void {
  const [l1, l2] = [0.28, 0.245];
  const [s1, c1] = [Math.sin(a), Math.cos(a)];
  const [s2, c2] = [Math.sin(a + bend), Math.cos(a + bend)];
  const so = Math.sin(out);
  const co = Math.cos(out);
  // Forward the hand also comes in front of the body, behind it goes out.
  const x = 0.17 + so * (l1 * Math.abs(c1) + l2 * 0.55) - 0.13 * Math.max(0, s2) * clamp(bend);
  handOut(
    pose,
    k,
    i,
    w,
    x,
    SHOULDER - co * (l1 * c1 + l2 * c2),
    -(l1 * s1 + l2 * s2),
    0.35 + out,
    -0.15,
    1,
    curl,
  );
}

/** A foot written into the pose; only for moves that own their feet. Upright coordinates, `out` on its own side. */
export function foot(
  pose: Pose,
  k: number,
  i: number,
  w: number,
  out: number,
  y: number,
  z: number,
  pitch: number,
  yawOut = 0.12,
  knee = 0.15,
): void {
  if (w <= 0) return;
  const s = sideOf(i);
  const o = P.foot + i * FOOT;
  pose[o] = pose[o]! + (s * out * k - pose[o]!) * w;
  pose[o + 1] = pose[o + 1]! + (y * k - pose[o + 1]!) * w;
  pose[o + 2] = pose[o + 2]! + (z * k - pose[o + 2]!) * w;
  pose[o + Foot.pitch] = pose[o + Foot.pitch]! + (pitch - pose[o + Foot.pitch]!) * w;
  pose[o + Foot.yaw] = pose[o + Foot.yaw]! + (-s * yawOut - pose[o + Foot.yaw]!) * w;
  pose[o + Foot.roll] = pose[o + Foot.roll]! * (1 - w);
  pose[o + Foot.toe] = pose[o + Foot.toe]! * (1 - w);
  pose[o + Foot.knee] = pose[o + Foot.knee]! + (knee - pose[o + Foot.knee]!) * w;
}

/** Turns the whole pose about a point (height `y`, `z` behind the middle): a pitch, then a roll about the way they face, then a yaw. */
export function tip(pose: Pose, y: number, z: number, pitch: number, roll: number, yaw = 0): void {
  if (pitch === 0 && roll === 0 && yaw === 0) return;
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const sr = Math.sin(roll);
  const cr = Math.cos(roll);
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  for (let n = 0; n < 7; n++) {
    // Hips, wrists, elbows (directions), ankles.
    const elbow = n === 2 || n === 4;
    const o =
      n === 0
        ? P.hips
        : n < 5
          ? P.hand + (n > 2 ? HAND : 0) + (elbow ? Hand.elbow : 0)
          : P.foot + (n - 5) * FOOT;
    const a = pose[o]!;
    const b = pose[o + 1]! - (elbow ? 0 : y);
    const c = pose[o + 2]! - (elbow ? 0 : z);
    const v = b * cp - c * sp;
    const back = b * sp + c * cp;
    const x = a * cr - v * sr;
    pose[o] = cy * x + sy * back;
    pose[o + 1] = a * sr + v * cr + (elbow ? 0 : y);
    pose[o + 2] = -sy * x + cy * back + (elbow ? 0 : z);
  }
  for (const o of TURNED) compose(pose, o, pitch, yaw, roll);
}
const TURNED = [P.tilt, P.head, P.foot + Foot.pitch, P.foot + FOOT + Foot.pitch] as const;

/** Pitch, yaw, roll at `o` become (yaw * roll * pitch) * themselves, exactly: small sums of angles would not do for people who lie. */
function compose(pose: Pose, o: number, pitch: number, yaw: number, roll: number): void {
  // Columns of the turned axes: what becomes of -Z (ahead) and of Y (up).
  const [p, w, r] = [pose[o]!, pose[o + 1]!, pose[o + 2]!];
  const [sp, cp, sw, cw, sr, cr] = [
    Math.sin(p),
    Math.cos(p),
    Math.sin(w),
    Math.cos(w),
    Math.sin(r),
    Math.cos(r),
  ];
  // Own rotation: yaw * pitch * roll.
  const ahead = [-sw * cp, sp, -cw * cp] as const;
  const up = [-cw * sr + sw * sp * cr, cp * cr, sw * sr + cw * sp * cr] as const;
  const [sP, cP, sR, cR, sY, cY] = [
    Math.sin(pitch),
    Math.cos(pitch),
    Math.sin(roll),
    Math.cos(roll),
    Math.sin(yaw),
    Math.cos(yaw),
  ];
  const f = (v: readonly [number, number, number], c: number): number => {
    const y = v[1] * cP - v[2] * sP;
    const z = v[1] * sP + v[2] * cP;
    const x = v[0] * cR - y * sR;
    if (c === 1) return v[0] * sR + y * cR;
    return c === 0 ? cY * x + sY * z : -sY * x + cY * z;
  };
  const [ax, ay, az] = [f(ahead, 0), f(ahead, 1), f(ahead, 2)];
  const [ux, uy, uz] = [f(up, 0), f(up, 1), f(up, 2)];
  const np = Math.asin(clamp(ay, -1, 1));
  const nw = Math.abs(ay) > 0.9999 ? w : Math.atan2(-ax, -az);
  // Right and up of a rotation without roll.
  const rx = Math.cos(nw);
  const rz = -Math.sin(nw);
  const qx = Math.sin(nw) * Math.sin(np);
  const qy = Math.cos(np);
  const qz = Math.cos(nw) * Math.sin(np);
  pose[o] = np;
  pose[o + 1] = nw;
  pose[o + 2] = Math.atan2(-(ux * rx + uz * rz), ux * qx + uy * qy + uz * qz);
}
