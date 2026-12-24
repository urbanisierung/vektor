/** Small tools of the views: springs, pointing the engine's camera, and keeping out of houses and water. */
import type { Camera } from "@vektor/engine";
import type { City } from "@vektor/hudson-wasm";

export const DEG = Math.PI / 180;
export const clamp = (v: number, low: number, high: number): number =>
  v < low ? low : v > high ? high : v;
/** Share of the way to a goal that is covered in `dt` at this rate. The same at any frame rate. */
export const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
/** `angle` by whole turns to within half a turn of `near`. */
export const unwrap = (angle: number, near: number): number =>
  angle - Math.round((angle - near) / (2 * Math.PI)) * 2 * Math.PI;

/** Critically damped. Exact for a goal that moves evenly from one call to the next. */
export class Spring {
  value = 0;
  private speed = 0;
  private goal = 0;
  constructor(private readonly omega: number) {}
  cut(goal: number): void {
    this.value = this.goal = goal;
    this.speed = 0;
  }
  step(goal: number, dt: number): number {
    if (dt <= 0) return this.value;
    const w = this.omega;
    const rate = (goal - this.goal) / dt;
    const off = this.value - this.goal + (2 * rate) / w;
    const drift = this.speed - rate;
    const fall = Math.exp(-w * dt);
    const t = (drift + w * off) * dt;
    this.value = goal - (2 * rate) / w + (off + t) * fall;
    this.speed = rate + (drift - w * t) * fall;
    this.goal = goal;
    return this.value;
  }
}

/** A direction: heading clockwise from north (-z) and elevation. */
export function direction(out: Float64Array, yaw: number, pitch: number): Float64Array {
  const level = Math.cos(pitch);
  out[0] = Math.sin(yaw) * level;
  out[1] = Math.sin(pitch);
  out[2] = -Math.cos(yaw) * level;
  return out;
}

/** Far, so that `f32` places 9 km out still give a steady direction. */
const REACH = 500;
/** The engine's camera cannot look straight up or down. */
const LEVEL = 0.01;

/** Looks from `eye` along `forward` (any length). */
export function aim(camera: Camera, eye: Float64Array, forward: Float64Array, roll: number): void {
  let x = forward[0]!;
  let y = forward[1]!;
  let z = forward[2]!;
  const length = Math.sqrt(x * x + y * y + z * z) || 1;
  x /= length;
  y /= length;
  z /= length;
  const level = Math.sqrt(x * x + z * z);
  if (level < LEVEL) {
    if (level > 1e-9) {
      x *= LEVEL / level;
      z *= LEVEL / level;
    } else z = -LEVEL;
  }
  camera.position[0] = eye[0]!;
  camera.position[1] = eye[1]!;
  camera.position[2] = eye[2]!;
  camera.target[0] = eye[0]! + x * REACH;
  camera.target[1] = eye[1]! + y * REACH;
  camera.target[2] = eye[2]! + z * REACH;
  camera.roll = roll;
}

/** Looks along `forward` with `up` upwards in the picture: the roll as `lookAt` of the engine counts it. */
export function aimUp(
  camera: Camera,
  eye: Float64Array,
  forward: Float64Array,
  up: Float64Array,
): void {
  aim(camera, eye, forward, 0);
  const { position, target } = camera;
  // Back, right and level up, from the stored floats as the engine sees them.
  let x = position[0]! - target[0]!;
  let y = position[1]! - target[1]!;
  let z = position[2]! - target[2]!;
  const l = Math.sqrt(x * x + y * y + z * z) || 1;
  x /= l;
  y /= l;
  z /= l;
  const r = Math.sqrt(x * x + z * z) || 1;
  const rx = z / r;
  const rz = -x / r;
  const right = up[0]! * rx + up[2]! * rz;
  const above = up[0]! * y * rz + up[1]! * (z * rx - x * rz) - up[2]! * y * rx;
  camera.roll = Math.atan2(-right, above);
}

/** Lowest that a camera may be over a place: 1 m over roofs and land, 1.5 m over water. */
export const floorAt = (city: City, x: number, z: number): number =>
  Math.max(city.top(x, z) + 1, city.ground(x, z) + 1.5);

/** Nothing solid between two places. */
export function inSight(city: City, from: Float64Array, to: Float64Array): boolean {
  const dx = to[0]! - from[0]!;
  const dy = to[1]! - from[1]!;
  const dz = to[2]! - from[2]!;
  const n = clamp(Math.ceil(Math.sqrt(dx * dx + dz * dz) / 6), 8, 64);
  for (let i = 1; i < n; i++) {
    const f = i / n;
    if (city.top(from[0]! + dx * f, from[2]! + dz * f) > from[1]! + dy * f) return false;
  }
  return true;
}
