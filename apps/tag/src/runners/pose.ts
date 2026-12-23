/**
 * Where every bone of every runner is, from the floats of the sim. Pure: no engine. Nothing is
 * allocated after `createPoses`.
 */
import { Move, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { Size } from "./mesh-parts";

export const Bone = {
  pelvis: 0,
  abdomen: 1,
  chest: 2,
  head: 3,
  upperArmL: 4,
  upperArmR: 5,
  forearmL: 6,
  forearmR: 7,
  handL: 8,
  handR: 9,
  thighL: 10,
  thighR: 11,
  shinL: 12,
  shinR: 13,
  footL: 14,
  footR: 15,
} as const;
export const BONES = 16;

/** The blended targets of one seat. Body space: feet at the origin, facing -Z. */
const P = {
  pelvis: 0, // xyz
  pelvisYaw: 3,
  pelvisPitch: 4, // positive leans forward
  chestYaw: 5,
  chestPitch: 6,
  chestRoll: 7,
  headPitch: 8,
  roll: 9, // of the whole body, positive right
  ankle: 10, // xyz, left then right (+4)
  footPitch: 13, // positive: toe down
  wrist: 18, // from the shoulder, xyz, left then right (+12)
  elbow: 21, // where it points
  fingers: 24,
  palm: 27,
  knee: 42, // where it points, left then right (+3)
  count: 48,
} as const;

const TAU = Math.PI * 2;
const BLEND = 24;
const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
const ease = (v: number): number => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const fract = (v: number): number => v - Math.floor(v);

type V = Float64Array;
const vec = (): V => new Float64Array(3);
const set = (o: V, x: number, y: number, z: number): V => {
  o[0] = x;
  o[1] = y;
  o[2] = z;
  return o;
};
const addScaled = (o: V, a: V, b: V, s: number): V =>
  set(o, a[0]! + b[0]! * s, a[1]! + b[1]! * s, a[2]! + b[2]! * s);
const dot = (a: V, b: V): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (o: V, a: V, b: V): V =>
  set(
    o,
    a[1]! * b[2]! - a[2]! * b[1]!,
    a[2]! * b[0]! - a[0]! * b[2]!,
    a[0]! * b[1]! - a[1]! * b[0]!,
  );
function normalize(o: V, fx = 0, fy = 1, fz = 0): V {
  const l = Math.hypot(o[0]!, o[1]!, o[2]!);
  if (!(l > 1e-9)) return set(o, fx, fy, fz);
  return set(o, o[0]! / l, o[1]! / l, o[2]! / l);
}

/** A 3x3 basis as three column vectors. */
interface Basis {
  x: V;
  y: V;
  z: V;
}
const basis = (): Basis => ({ x: vec(), y: vec(), z: vec() });

/** Rolls `v` around Z by `roll`, positive to the right. */
function rollBy(v: V, roll: number): V {
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  return set(v, c * v[0]! + s * v[1]!, c * v[1]! - s * v[0]!, v[2]!);
}

function turn(v: V, x: number, y: number, z: number, yaw: number, pitch: number, roll: number): V {
  rollBy(set(v, x, y, z), roll);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y1 = cp * v[1]! + sp * v[2]!;
  const z1 = cp * v[2]! - sp * v[1]!;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return set(v, cy * v[0]! + sy * z1, y1, cy * z1 - sy * v[0]!);
}

/** yaw (left), then pitch (forward), then roll (right), all under the body's roll. */
function orient(o: Basis, body: number, yaw: number, pitch: number, roll: number): void {
  rollBy(turn(o.x, 1, 0, 0, yaw, pitch, roll), body);
  rollBy(turn(o.y, 0, 1, 0, yaw, pitch, roll), body);
  rollBy(turn(o.z, 0, 0, 1, yaw, pitch, roll), body);
}

const offset = (o: V, at: V, b: Basis, x: number, y: number, z: number): V =>
  set(
    o,
    at[0]! + b.x[0]! * x + b.y[0]! * y + b.z[0]! * z,
    at[1]! + b.x[1]! * x + b.y[1]! * y + b.z[1]! * z,
    at[2]! + b.x[2]! * x + b.y[2]! * y + b.z[2]! * z,
  );

const toward = vec();
const bend = vec();

/** Two bones from `root` to `target`: writes the middle joint and the reachable end. */
export function solveIk(root: V, target: V, pole: V, a: number, b: number, mid: V, end: V): void {
  addScaled(toward, target, root, -1);
  const far = Math.hypot(toward[0]!, toward[1]!, toward[2]!);
  normalize(toward, 0, -1, 0);
  const d = clamp(far, Math.abs(a - b) + 0.01, a + b - 1e-4);
  addScaled(bend, pole, toward, -dot(pole, toward));
  normalize(bend, toward[1]!, -toward[0]!, 0);
  const cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const sin = Math.sqrt(1 - cos * cos);
  addScaled(mid, addScaled(mid, root, toward, a * cos), bend, a * sin);
  addScaled(end, root, toward, d);
}

export interface Poses {
  /** `BONES` world matrices per seat, all zero for seats that are not there. */
  readonly matrices: Float32Array<ArrayBuffer>;
  /** Bit 0 left, bit 1 right: that foot struck in the last update. */
  readonly strikes: Uint8Array;
  /** Stride phase in use: left strikes at 0, right at a half. */
  readonly phase: Float64Array;
  update(floats: Float32Array, dt: number, time: number): void;
}

export function createPoses(): Poses {
  const matrices = new Float32Array(SEATS * BONES * 16);
  const strikes = new Uint8Array(SEATS);
  const phase = new Float64Array(SEATS);
  const seen = new Uint8Array(SEATS);
  const move = new Uint8Array(SEATS);
  const landed = new Uint8Array(SEATS);
  const stance = new Uint8Array(SEATS * 2);
  /** World xz of the ball of each planted foot. */
  const plant = new Float64Array(SEATS * 4);
  const lastStride = new Float64Array(SEATS);
  const simStride = new Uint8Array(SEATS);
  const lastYaw = new Float64Array(SEATS);
  const turnRate = new Float64Array(SEATS);
  const lastPos = new Float64Array(SEATS * 3);
  const outputs = new Float64Array(SEATS * P.count);
  const offsets = new Float64Array(SEATS * P.count);
  const target = new Float64Array(P.count);
  let time = 0;

  const put = (i: number, x: number, y: number, z: number): void => {
    target[i] = x;
    target[i + 1] = y;
    target[i + 2] = z;
  };

  const toTarget = (i: number, x: number, y: number, z: number, t: number): void => {
    put(i, lerp(target[i]!, x, t), lerp(target[i + 1]!, y, t), lerp(target[i + 2]!, z, t));
  };

  /** Upper arm swung forward by `swing`, elbow bent by `flex`, `out` to the side. */
  function swingArm(side: number, swing: number, flex: number, out: number, inward = 0): void {
    const k = side < 0 ? 0 : 12;
    const ux = side * Math.sin(out);
    const uy = -Math.cos(swing);
    const uz = -Math.sin(swing);
    const lower = swing + flex;
    const c = Math.cos(out);
    const fx = side * (Math.sin(out) - inward);
    const fy = -Math.cos(lower);
    const fz = -Math.sin(lower);
    const wx = ux * Size.upperArm + fx * Size.forearm;
    const wy = uy * c * Size.upperArm + fy * c * Size.forearm;
    const wz = uz * c * Size.upperArm + fz * c * Size.forearm;
    put(P.wrist + k, wx, wy, wz);
    put(
      P.elbow + k,
      ux * Size.upperArm - wx / 2,
      uy * c * Size.upperArm - wy / 2,
      uz * c * Size.upperArm - wz / 2,
    );
    put(P.fingers + k, fx, fy - 0.15 * flex, fz);
    put(P.palm + k, -side, 0, 0.1);
  }

  /** A hand placed from the shoulder, with fingers and palm directions. */
  function reach(
    side: number,
    x: number,
    y: number,
    z: number,
    fx: number,
    fy: number,
    fz: number,
    px: number,
    py: number,
    pz: number,
  ): void {
    const k = side < 0 ? 0 : 12;
    put(P.wrist + k, x, y, z);
    put(P.elbow + k, side * 0.6, -0.5, 0.6);
    put(P.fingers + k, fx, fy, fz);
    put(P.palm + k, px, py, pz);
  }

  function foot(side: number, x: number, y: number, z: number, pitch: number): void {
    const k = side < 0 ? 0 : 4;
    put(P.ankle + k, x, y, z);
    target[P.footPitch + k] = pitch;
  }

  function targets(floats: Float32Array, seat: number, dt: number): void {
    const at = seat * RUNNER_STRIDE;
    const yaw = floats[at + Runner.yaw]!;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const px = floats[at + Runner.pos]!;
    const pz = floats[at + Runner.pos + 2]!;
    const wx = floats[at + Runner.vel]!;
    const vy = floats[at + Runner.vel + 1]!;
    const wz = floats[at + Runner.vel + 2]!;
    // Velocity in body space: to the right and backwards.
    const vx = cos * wx - sin * wz;
    const vz = sin * wx + cos * wz;
    const speed = Math.hypot(vx, vz);
    const state = floats[at + Runner.move]!;
    const since = floats[at + Runner.since]!;
    const pitch = floats[at + Runner.pitch]!;
    const wall = state === Move.wallLeft ? -1 : state === Move.wallRight ? 1 : 0;
    const running = state === Move.ground || wall !== 0;

    const share = lerp(0.6, 0.35, ease((speed - 1.5) / 4.5));
    const strafe = speed > 0.1 ? Math.abs(vx) / speed : 0;
    const length = clamp(0.7 + speed * 0.215, 0.8, 2.3);
    const stride = floats[at + Runner.stride]!;
    if (stride !== lastStride[seat]) simStride[seat] = seen[seat]!;
    lastStride[seat] = stride;
    if (simStride[seat]) phase[seat] = fract(stride);
    else if (running && speed > 0.2) phase[seat] = fract(phase[seat]! + (speed * dt) / length);
    const t = phase[seat]!;

    const w = ease((speed - 0.2) / 1.2);
    const run = ease((speed - 2) / 4);
    const dx = speed > 0.01 ? vx / speed : 0;
    const dz = speed > 0.01 ? vz / speed : -1;
    const ahead = -vz;
    // Ground covered during one stance.
    const span = share * length * (1 - 0.25 * strafe);
    const breathe = Math.sin(time * 1.7 + seat) * (1 - w);
    const shift = Math.sin(time * 0.55 + seat * 2.1) * (1 - w);
    const cycle = Math.cos(t * TAU);

    target.fill(0);
    const bob = lerp(-0.018, 0.03, run) * Math.cos(2 * TAU * (t - share / 2));
    const sway = -0.022 * Math.cos(TAU * (t - share / 2));
    put(
      P.pelvis,
      sway * w + shift * 0.022,
      lerp(0.925, lerp(0.91, 0.875, run) - bob, w) + breathe * 0.002,
      0,
    );
    const lean = clamp(0.03 + ahead * 0.028, -0.12, 0.26) * w;
    target[P.pelvisYaw] = -0.13 * cycle * w * Math.min(1, speed / 3);
    target[P.pelvisPitch] = lean * 0.45;
    target[P.chestYaw] = 0.2 * cycle * w * Math.min(1, speed / 4);
    target[P.chestPitch] = lean + breathe * 0.012 - pitch * 0.2;
    target[P.chestRoll] = clamp(vx * 0.014, -0.1, 0.1) - shift * 0.02;
    target[P.headPitch] = -pitch * 0.85;
    target[P.roll] =
      floats[at + Runner.lean]! + clamp(-turnRate[seat]! * speed * 0.01, -0.16, 0.16);

    for (let f = 0; f < 2; f++) {
      const side = f ? 1 : -1;
      const u = fract(t - f * 0.5);
      const index = seat * 2 + f;
      const lateral = side * (lerp(0.085, 0.07, run) + 0.1 * strafe) + wall * 0.27;
      const push = lerp(0.35, 0.95, run) * (ahead < -0.5 ? 0.4 : 1);
      let y = Size.ankle;
      let x = lateral;
      let z = 0;
      let toe = 0;
      const on = running && u < share && speed > 0.5;
      if (on) {
        const k = seat * 4 + f * 2;
        const along = span * (0.52 - u / share);
        const bx = lateral + dx * along;
        const bz = dz * along;
        let rx = plant[k]! - px;
        let rz = plant[k + 1]! - pz;
        let lx = cos * rx - sin * rz;
        let lz = sin * rx + cos * rz;
        // A foot left too far behind (a jump of the stride) is planted again.
        if (!stance[index] || Math.hypot(lx - bx, lz - bz) > 0.45) {
          if (!stance[index] && seen[seat]) strikes[seat]! |= 1 << f;
          rx = cos * bx + sin * bz;
          rz = cos * bz - sin * bx;
          plant[k] = px + rx;
          plant[k + 1] = pz + rz;
          lx = bx;
          lz = bz;
        }
        toe = push * ease((u / share - 0.45) / 0.55);
        x = lx;
        y = Size.ankle * Math.cos(toe) + Size.ball * Math.sin(toe);
        z = lz + Size.ball * Math.cos(toe) - Size.ankle * Math.sin(toe);
      } else {
        const s = clamp((u - share) / (1 - share));
        const m = ease(s);
        const y0 = Size.ankle * Math.cos(push) + Size.ball * Math.sin(push);
        const z0 = Size.ball * (Math.cos(push) - 1) - Size.ankle * Math.sin(push);
        const along = lerp(-0.48 * span, 0.52 * span, m);
        const lift = lerp(0.09, 0.36, run) * Math.sin(Math.PI * s ** 0.75);
        x = lateral + dx * along;
        y = lerp(y0, Size.ankle, m) + lift;
        z = dz * along + Size.ball + z0 * (1 - m);
        toe =
          push * (1 - m) + 0.55 * run * Math.sin(Math.PI * s) - 0.12 * Math.sin(Math.PI * s * s);
      }
      stance[index] = on ? 1 : 0;
      foot(
        side,
        lerp(side * 0.13 + wall * 0.2, x, w),
        lerp(Size.ankle, y, w),
        lerp(side * -0.035, z, w),
        toe * w,
      );
      put(P.knee + f * 3, side * (0.12 - 0.08 * w), 0, -1);

      // Arms counter the legs: the left one is back when the left foot strikes.
      const swing = lerp(0.04, lerp(side * cycle * 0.4, side * cycle * 0.7 - 0.15, run), w);
      const flex = lerp(0.28, lerp(0.45, 1.5, run), w) + Math.max(0, swing) * 0.2 * run;
      swingArm(
        side,
        swing * (ahead < -0.5 ? 0.6 : 1),
        flex,
        lerp(0.13, 0.16, run) + breathe * 0.008,
        w * 0.06,
      );
    }

    if (state === Move.ground && landed[seat]) {
      const drop = since < 0.3 ? Math.sin(Math.PI * Math.sqrt(since / 0.3)) : 0;
      target[P.pelvis + 1]! -= 0.17 * drop;
      target[P.chestPitch]! += 0.3 * drop;
      if (since >= 0.3) landed[seat] = 0;
    } else if (state === Move.air) {
      // Rising: legs split and tucked. Falling: they reach for the ground.
      const up = ease((vy + 4) / 8);
      put(P.pelvis, 0, 0.93, 0);
      target[P.pelvisPitch] = 0.06;
      target[P.chestPitch] = lerp(0.1, 0.22, up) - pitch * 0.2;
      foot(-1, -0.11, lerp(0.14, 0.42, up), lerp(-0.14, -0.3, up), lerp(0.1, 0.35, up));
      foot(1, 0.11, lerp(0.17, 0.34, up), lerp(0.06, 0.4, up), lerp(0.25, 0.9, up));
      for (let side = -1; side <= 1; side += 2) {
        swingArm(
          side,
          lerp(0.35, side < 0 ? 0.9 : -0.35, up),
          lerp(0.5, 1.0, up),
          lerp(1.05, 0.55, up),
        );
      }
    } else if (state === Move.slide) {
      put(P.pelvis, 0.02, 0.34, 0.08);
      target[P.pelvisPitch] = -0.7;
      target[P.pelvisYaw] = -0.25;
      target[P.chestPitch] = -0.55;
      target[P.chestYaw] = -0.15;
      target[P.chestRoll] = 0.2;
      target[P.headPitch] = 0.05 - pitch * 0.85;
      foot(-1, -0.09, 0.13, -0.78, -0.25);
      foot(1, 0.2, 0.09, -0.2, 0);
      put(P.knee, -0.15, 1, -0.3);
      put(P.knee + 3, 0.55, 1, -0.4);
      reach(1, 0.14, -0.53, 0.14, 0.4, -0.25, -0.8, 0, -1, 0);
      swingArm(-1, 1.0, 0.6, 0.35);
    } else if (wall !== 0) {
      target[P.pelvis]! += wall * -0.03;
      target[P.chestRoll] = wall * -0.06;
      reach(wall, wall * 0.42, -0.08, -0.22, wall * 0.15, 0.55, -0.8, wall, 0, -0.1);
      swingArm(-wall, 0.25 - wall * cycle * 0.6, 1.3, 0.55);
    } else if (state === Move.mantle) {
      const press = ease((since - 0.06) / 0.14);
      put(P.pelvis, 0, lerp(0.86, 0.98, press), 0);
      target[P.pelvisPitch] = 0.18;
      target[P.chestPitch] = lerp(0.1, 0.55, press);
      target[P.headPitch] = -0.1 - pitch * 0.85;
      for (let side = -1; side <= 1; side += 2) {
        reach(
          side,
          side * 0.03,
          lerp(0.42, -0.34, press),
          lerp(-0.34, -0.3, press),
          0,
          lerp(0.6, 0.05, press),
          -1,
          0,
          -1,
          lerp(-0.6, 0, press),
        );
      }
      foot(-1, -0.1, lerp(0.09, 0.2, press), 0.08, 0.6);
      foot(1, 0.13, lerp(0.35, 0.6, press), -0.24, 0.2);
      put(P.knee + 3, 0.2, 0.3, -1);
    }

    // The lunge: a thrust of the right arm in its first quarter second.
    const elapsed = floats[at + Runner.lunge]! * 4;
    if (elapsed < 0.25) {
      const e = ease(elapsed / 0.08) * (1 - ease((elapsed - 0.17) / 0.08));
      toTarget(P.wrist + 12, -0.07, 0.01, -0.55, e);
      toTarget(P.palm + 12, 0, 0, -1, e);
      toTarget(P.fingers + 12, 0, 1, -0.3, e);
      target[P.chestYaw]! += 0.42 * e;
      target[P.chestPitch]! += 0.28 * e;
      target[P.pelvisPitch]! += 0.1 * e;
    }
  }

  const hips = basis();
  const spine = basis();
  const chest = basis();
  const skull = basis();
  const bone = basis();
  const pelvisAt = vec();
  const waistAt = vec();
  const chestAt = vec();
  const headAt = vec();
  const rootAt = vec();
  const goal = vec();
  const pole = vec();
  const mid = vec();
  const end = vec();
  const fingers = vec();
  const palm = vec();
  let out = 0;
  let yawCos = 1;
  let yawSin = 0;
  const origin = vec();

  function column(o: number, v: V): void {
    matrices[o] = yawCos * v[0]! + yawSin * v[2]!;
    matrices[o + 1] = v[1]!;
    matrices[o + 2] = yawCos * v[2]! - yawSin * v[0]!;
  }

  function emit(index: number, b: Basis, at: V): void {
    const o = out + index * 16;
    column(o, b.x);
    column(o + 4, b.y);
    column(o + 8, b.z);
    matrices[o + 12] = origin[0]! + yawCos * at[0]! + yawSin * at[2]!;
    matrices[o + 13] = origin[1]! + at[1]!;
    matrices[o + 14] = origin[2]! + yawCos * at[2]! - yawSin * at[0]!;
    matrices[o + 15] = 1;
  }

  /** A bone from `from` down to `to` whose back is near `back`. */
  function limb(index: number, from: V, to: V, back: V, sign: number): void {
    normalize(addScaled(bone.y, from, to, -1));
    addScaled(bone.z, back, bone.y, -dot(back, bone.y));
    set(bone.z, bone.z[0]! * sign, bone.z[1]! * sign, bone.z[2]! * sign);
    normalize(bone.z, 0, 0, 1);
    cross(bone.x, bone.y, bone.z);
    emit(index, bone, from);
  }

  function solve(o: Float64Array, seat: number): void {
    out = seat * BONES * 16;
    const roll = o[P.roll]!;
    orient(hips, roll, o[P.pelvisYaw]!, o[P.pelvisPitch]!, 0);
    orient(chest, roll, o[P.chestYaw]!, o[P.chestPitch]!, o[P.chestRoll]!);
    orient(
      spine,
      roll,
      (o[P.pelvisYaw]! + o[P.chestYaw]!) / 2,
      (o[P.pelvisPitch]! + o[P.chestPitch]!) / 2,
      o[P.chestRoll]! / 2,
    );
    orient(skull, roll * 0.4, 0, o[P.headPitch]!, 0);
    rollBy(set(pelvisAt, o[0]!, o[1]!, o[2]!), roll);
    offset(waistAt, pelvisAt, hips, 0, Size.abdomen, 0);
    offset(chestAt, waistAt, spine, 0, Size.chest, 0);
    offset(headAt, chestAt, chest, 0, Size.neck + Size.head, 0);
    emit(Bone.pelvis, hips, pelvisAt);
    emit(Bone.abdomen, spine, waistAt);
    emit(Bone.chest, chest, chestAt);
    emit(Bone.head, skull, headAt);

    for (let f = 0; f < 2; f++) {
      const side = f ? 1 : -1;
      // Leg.
      offset(rootAt, pelvisAt, hips, side * Size.hipX, 0, 0);
      const a = P.ankle + f * 4;
      set(goal, o[a]!, o[a + 1]!, o[a + 2]!);
      const k = P.knee + f * 3;
      normalize(set(pole, o[k]!, o[k + 1]!, o[k + 2]!), 0, 0, -1);
      solveIk(rootAt, goal, pole, Size.thigh, Size.shin, mid, end);
      limb(Bone.thighL + f, rootAt, mid, bend, -1);
      limb(Bone.shinL + f, mid, end, bend, -1);
      const toe = o[P.footPitch + f * 4]!;
      orient(bone, 0, 0, toe, 0);
      emit(Bone.footL + f, bone, end);

      // Arm.
      offset(rootAt, chestAt, chest, side * Size.shoulderX, Size.shoulderY, 0);
      const h = f * 12;
      rollBy(set(goal, o[P.wrist + h]!, o[P.wrist + h + 1]!, o[P.wrist + h + 2]!), roll);
      addScaled(goal, rootAt, goal, 1);
      rollBy(set(pole, o[P.elbow + h]!, o[P.elbow + h + 1]!, o[P.elbow + h + 2]!), roll);
      normalize(pole, 0, 0, 1);
      solveIk(rootAt, goal, pole, Size.upperArm, Size.forearm, mid, end);
      limb(Bone.upperArmL + f, rootAt, mid, bend, 1);
      limb(Bone.forearmL + f, mid, end, bend, 1);
      rollBy(set(fingers, o[P.fingers + h]!, o[P.fingers + h + 1]!, o[P.fingers + h + 2]!), roll);
      rollBy(set(palm, o[P.palm + h]!, o[P.palm + h + 1]!, o[P.palm + h + 2]!), roll);
      set(bone.y, -fingers[0]!, -fingers[1]!, -fingers[2]!);
      normalize(bone.y);
      // The palm of the right hand is its -X side, of the left its +X.
      addScaled(bone.x, palm, bone.y, -dot(palm, bone.y));
      if (f) set(bone.x, -bone.x[0]!, -bone.x[1]!, -bone.x[2]!);
      normalize(bone.x, 1, 0, 0);
      cross(bone.z, bone.x, bone.y);
      emit(Bone.handL + f, bone, end);
    }
  }

  return {
    matrices,
    strikes,
    phase,
    update(floats, dt, now) {
      time = now;
      for (let seat = 0; seat < SEATS; seat++) {
        const at = seat * RUNNER_STRIDE;
        strikes[seat] = 0;
        if (!floats[at + Runner.active]) {
          if (seen[seat]) matrices.fill(0, seat * BONES * 16, (seat + 1) * BONES * 16);
          seen[seat] = simStride[seat] = stance[seat * 2] = stance[seat * 2 + 1] = 0;
          continue;
        }
        const x = floats[at + Runner.pos]!;
        const y = floats[at + Runner.pos + 1]!;
        const z = floats[at + Runner.pos + 2]!;
        const yaw = floats[at + Runner.yaw]!;
        const state = floats[at + Runner.move]!;
        const last = seat * 3;
        // A respawn snaps like a new runner.
        if (
          seen[seat] &&
          Math.hypot(x - lastPos[last]!, y - lastPos[last + 1]!, z - lastPos[last + 2]!) > 3
        ) {
          seen[seat] = 0;
        }
        lastPos[last] = x;
        lastPos[last + 1] = y;
        lastPos[last + 2] = z;
        if (!seen[seat]) {
          move[seat] = state;
          landed[seat] = turnRate[seat] = stance[seat * 2] = stance[seat * 2 + 1] = 0;
          lastYaw[seat] = yaw;
          lastStride[seat] = floats[at + Runner.stride]!;
          if (floats[at + Runner.stride]) phase[seat] = fract(floats[at + Runner.stride]!);
        }
        if (dt > 0) {
          const d = yaw - lastYaw[seat]!;
          const rate = Math.atan2(Math.sin(d), Math.cos(d)) / dt;
          turnRate[seat]! += (clamp(rate, -6, 6) - turnRate[seat]!) * (1 - Math.exp(-8 * dt));
          lastYaw[seat] = yaw;
        }
        const changed = seen[seat] !== 0 && move[seat] !== state;
        if (changed && move[seat] === Move.air && state === Move.ground) {
          landed[seat] = 1;
          strikes[seat] = 3;
        }
        move[seat] = state;
        targets(floats, seat, dt);

        // Changes of move blend out: what was shown minus the new target fades away.
        const from = seat * P.count;
        const decay = Math.exp(-BLEND * dt);
        for (let i = 0; i < P.count; i++) {
          if (!seen[seat]) offsets[from + i] = 0;
          else if (changed) offsets[from + i] = outputs[from + i]! - target[i]!;
          offsets[from + i]! *= decay;
          target[i]! += offsets[from + i]!;
          outputs[from + i] = target[i]!;
        }
        seen[seat] = 1;
        set(origin, x, y, z);
        yawCos = Math.cos(yaw);
        yawSin = Math.sin(yaw);
        solve(target, seat);
      }
    },
  };
}
