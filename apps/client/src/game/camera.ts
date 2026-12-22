import type { Camera } from "@vektor/engine";
import {
  Box,
  BOX_STRIDE,
  Ev,
  EVENT_STRIDE,
  PARTS,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";

/** Pivot height above the body centre, then the arm from the pivot. */
const PIVOT = 1.1;
const DISTANCE = 6.2;
const RISE = 0.55;
/** The look target, from the pivot. */
const AHEAD = 3;
const DROP = 0.6;
/** Clearance kept from the level. */
const MARGIN = 0.35;
const FOV = (60 * Math.PI) / 180;
const FOV_FAST = (78 * Math.PI) / 180;
const TELEPORT = 8;

export interface ChaseOptions {
  lookBack: boolean;
  reducedMotion: boolean;
  /** Result of `sim.takeEvents()`. */
  events: number;
}

/** Scratch, so that an update allocates nothing. */
const car = new Float64Array(3);
const pivot = new Float64Array(3);
const eye = new Float64Array(3);
const shaken = new Float64Array(3);
/** A point and a direction in a box's frame. */
const o = new Float64Array(3);
const d = new Float64Array(3);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** Share of the remaining distance covered in `dt` at `rate` per second. */
const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Rotates `v` by the box's quaternion; `sign` -1 rotates into the box's frame. */
function rotate(boxes: Float32Array, at: number, v: Float64Array, sign: number): void {
  const x = sign * boxes[at + Box.rot]!;
  const y = sign * boxes[at + Box.rot + 1]!;
  const z = sign * boxes[at + Box.rot + 2]!;
  if (x === 0 && y === 0 && z === 0) return;
  const w = boxes[at + Box.rot + 3]!;
  const vx = v[0]!;
  const vy = v[1]!;
  const vz = v[2]!;
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  v[0] = vx + w * tx + y * tz - z * ty;
  v[1] = vy + w * ty + z * tx - x * tz;
  v[2] = vz + w * tz + x * ty - y * tx;
}

/** Moves a point that is inside a box out through the nearest face. */
function pushOut(sim: Sim, p: Float64Array): void {
  const { boxes } = sim;
  for (let i = 0; i < sim.boxCount; i++) {
    const at = i * BOX_STRIDE;
    for (let k = 0; k < 3; k++) o[k] = p[k]! - boxes[at + Box.center + k]!;
    rotate(boxes, at, o, -1);
    let axis = 0;
    let depth = Infinity;
    for (let k = 0; k < 3; k++) {
      const inside = boxes[at + Box.half + k]! + 0.02 - Math.abs(o[k]!);
      if (inside < depth) {
        depth = inside;
        axis = k;
      }
    }
    if (depth <= 0) continue;
    o[axis] = (o[axis]! < 0 ? -1 : 1) * (boxes[at + Box.half + axis]! + 0.02);
    rotate(boxes, at, o, 1);
    for (let k = 0; k < 3; k++) p[k] = boxes[at + Box.center + k]! + o[k]!;
  }
}

/**
 * How far, 0..1, the segment from `from` (outside every box) to `to` is free. Boxes are grown by
 * MARGIN, except those that `from` is already that close to.
 */
function cast(sim: Sim, from: Float64Array, to: Float64Array): number {
  const { boxes } = sim;
  const length = Math.hypot(to[0]! - from[0]!, to[1]! - from[1]!, to[2]! - from[2]!);
  if (length < 1e-6) return 1;
  let free = 1;
  for (let i = 0; i < sim.boxCount; i++) {
    const at = i * BOX_STRIDE;
    for (let k = 0; k < 3; k++) {
      o[k] = from[k]! - boxes[at + Box.center + k]!;
      d[k] = to[k]! - from[k]!;
    }
    rotate(boxes, at, o, -1);
    rotate(boxes, at, d, -1);
    for (let grow = MARGIN; grow >= 0; grow -= MARGIN) {
      let enter = -Infinity;
      let exit = Infinity;
      for (let k = 0; k < 3; k++) {
        const half = boxes[at + Box.half + k]! + grow;
        if (Math.abs(d[k]!) < 1e-9) {
          if (Math.abs(o[k]!) > half) exit = -Infinity;
          continue;
        }
        const a = (-half - o[k]!) / d[k]!;
        const b = (half - o[k]!) / d[k]!;
        enter = Math.max(enter, Math.min(a, b));
        exit = Math.min(exit, Math.max(a, b));
      }
      if (enter > exit || exit < 0) break;
      // Starting inside the grown box: retry with the box itself.
      if (enter < 0) continue;
      free = Math.min(free, Math.max(0, enter - 0.02 / length));
      break;
    }
  }
  return free;
}

/** Moves `to` back along the segment so that only the share `t` remains. */
function shorten(from: Float64Array, to: Float64Array, t: number): void {
  for (let k = 0; k < 3; k++) to[k] = from[k]! + (to[k]! - from[k]!) * t;
}

export function createChaseCamera(): {
  update(camera: Camera, sim: Sim, dt: number, opts: ChaseOptions): void;
} {
  const last = new Float64Array(3);
  const velocity = new Float64Array(3);
  let started = false;
  let looking = false;
  let heading = 0;
  let yaw = 0;
  let arm = 1;
  let fov = FOV;
  let trauma = 0;
  let time = 0;

  return {
    update(camera, sim, dt, opts) {
      const slot = sim.localSlot;
      if (!sim.telemetry[slot * TELEMETRY_STRIDE + Tel.active]) {
        started = false;
        return;
      }
      const m = sim.transforms;
      const base = slot * PARTS * 16;
      for (let k = 0; k < 3; k++) car[k] = m[base + 12 + k]!;

      const snap =
        !started ||
        Math.hypot(car[0]! - last[0]!, car[1]! - last[1]!, car[2]! - last[2]!) > TELEPORT;
      if (snap) {
        velocity.fill(0);
        trauma = 0;
        fov = FOV;
      } else if (dt > 0) {
        const follow = approach(15, dt);
        for (let k = 0; k < 3; k++) {
          velocity[k] = velocity[k]! + ((car[k]! - last[k]!) / dt - velocity[k]!) * follow;
        }
      }
      last.set(car);

      // Forward is -back. A car standing on its nose keeps the old heading.
      const fx = -m[base + 8]!;
      const fz = -m[base + 10]!;
      if (Math.hypot(fx, fz) > 0.2) heading = Math.atan2(fx, fz);

      // Lean from the heading towards the velocity, fading out at low speed and when reversing.
      const speed = Math.hypot(velocity[0]!, velocity[2]!);
      let aim = heading;
      if (speed > 1) {
        const course = Math.atan2(velocity[0]!, velocity[2]!);
        const slide = Math.atan2(Math.sin(course - heading), Math.cos(course - heading));
        const forward = clamp01(Math.cos(slide) * 2);
        aim += slide * 0.8 * clamp01((speed - 3) / 7) * forward;
      }
      const turn = Math.atan2(Math.sin(aim - yaw), Math.cos(aim - yaw));
      yaw = snap ? aim : yaw + turn * approach(5, dt);

      const side = opts.lookBack ? -1 : 1;
      const dx = Math.sin(yaw) * side;
      const dz = Math.cos(yaw) * side;

      pushOut(sim, car);
      pivot[0] = car[0]!;
      pivot[1] = car[1]! + PIVOT;
      pivot[2] = car[2]!;
      shorten(car, pivot, cast(sim, car, pivot));
      eye[0] = pivot[0]! - dx * DISTANCE;
      eye[1] = pivot[1]! + RISE;
      eye[2] = pivot[2]! - dz * DISTANCE;

      // In at once, out slowly.
      const free = cast(sim, pivot, eye);
      const jump = snap || opts.lookBack !== looking;
      arm = jump || free < arm ? free : arm + (free - arm) * approach(2, dt);
      shorten(pivot, eye, arm);
      looking = opts.lookBack;
      started = true;

      if (opts.reducedMotion) {
        trauma = 0;
        fov = FOV;
      } else {
        trauma *= Math.exp(-4 * dt);
        for (let i = 0; i < opts.events; i++) {
          const at = i * EVENT_STRIDE;
          if (sim.events[at + Ev.car] !== slot) continue;
          trauma = Math.min(1, trauma + sim.events[at + Ev.strength]! / 12);
        }
        const wide = FOV + (FOV_FAST - FOV) * clamp01((speed - 8) / 40);
        fov += (wide - fov) * approach(4, dt);
      }
      time += dt;
      const shake = trauma * trauma;
      const sx = Math.sin(time * 83) * shake * 0.18;
      const sy = Math.sin(time * 101 + 1) * shake * 0.14;
      shaken[0] = eye[0]! + dz * sx;
      shaken[1] = eye[1]! + sy;
      shaken[2] = eye[2]! - dx * sx;
      shorten(eye, shaken, cast(sim, eye, shaken));

      camera.position.set(shaken);
      camera.target[0] = pivot[0]! + dx * AHEAD;
      camera.target[1] = pivot[1]! - DROP + sy * 0.5;
      camera.target[2] = pivot[2]! + dz * AHEAD;
      camera.fov = fov;
      camera.roll = shake * 0.02 * Math.sin(time * 67);
    },
  };
}
