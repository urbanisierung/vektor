/** One camera at one moment. All cameras of the folder write one of these; index.ts hands the chosen one to the engine. */
import { Body, Match, PLAYER_FLOATS } from "@vektor/football-wasm";

export interface Shot {
  readonly eye: Float32Array;
  readonly at: Float32Array;
  /** Vertical, radians. */
  fov: number;
  roll: number;
  /** Metres to what is sharp, 0 for all of it. */
  focus: number;
  /** Strength of the blur in front of and behind it, 0..1. */
  blur: number;
  /** Motion blur, 0..1. */
  smear: number;
}

export const createShot = (): Shot => ({
  eye: new Float32Array(3),
  at: new Float32Array(3),
  fov: 0.3,
  roll: 0,
  focus: 0,
  blur: 0,
  smear: 0,
});

/** Everything sharp and level; the rest is up to the caller. */
export function look(
  shot: Shot,
  ex: number,
  ey: number,
  ez: number,
  ax: number,
  ay: number,
  az: number,
  fov: number,
): void {
  shot.eye[0] = ex;
  shot.eye[1] = ey;
  shot.eye[2] = ez;
  shot.at[0] = ax;
  shot.at[1] = ay;
  shot.at[2] = az;
  shot.fov = fov;
  shot.roll = shot.focus = shot.blur = shot.smear = 0;
}

/** Focus on what the shot looks at. */
export function sharpen(shot: Shot, blur: number): void {
  const { eye, at } = shot;
  shot.focus = Math.hypot(at[0]! - eye[0]!, at[1]! - eye[1]!, at[2]! - eye[2]!);
  shot.blur = blur;
}

/** Where a place shows: x, y from -1 to 1 inside the picture, z the metres in front of the camera. Roll does not count. */
export function project(
  shot: Shot,
  aspect: number,
  x: number,
  y: number,
  z: number,
  out: Float32Array,
): void {
  const { eye, at } = shot;
  let fx = at[0]! - eye[0]!;
  let fy = at[1]! - eye[1]!;
  let fz = at[2]! - eye[2]!;
  const far = Math.hypot(fx, fy, fz) || 1;
  fx /= far;
  fy /= far;
  fz /= far;
  const flat = Math.hypot(fx, fz) || 1e-6;
  // right = forward x up
  const rx = -fz / flat;
  const rz = fx / flat;
  const dx = x - eye[0]!;
  const dy = y - eye[1]!;
  const dz = z - eye[2]!;
  const deep = dx * fx + dy * fy + dz * fz;
  const half = Math.max(1e-6, Math.abs(deep)) * Math.tan(shot.fov / 2);
  out[0] = (dx * rx + dz * rz) / (half * aspect);
  out[1] = (dy * flat - (dx * fx + dz * fz) * (fy / flat)) / half;
  out[2] = deep;
}

/** A weight on a spring without swinging, one number at `i` of place and speed. `time` is about how long it lags, seconds. */
export function ease(
  place: Float32Array,
  speed: Float32Array,
  i: number,
  to: number,
  time: number,
  dt: number,
): void {
  if (dt <= 0) return;
  const w = 2 / time;
  const e = Math.exp(-w * dt);
  const off = place[i]! - to;
  const pull = speed[i]! + w * off;
  place[i] = to + (off + pull * dt) * e;
  speed[i] = (speed[i]! - w * pull * dt) * e;
}

/** How many people `seen.floats` holds: 22 players, then perhaps the referee and two assistants. */
export const people = (floats: Float32Array): number =>
  Math.floor((floats.length - Match.players) / PLAYER_FLOATS);
/** Where the floats of person `i` begin. */
export const person = (i: number): number => Match.players + i * PLAYER_FLOATS;
/** Yaw that looks from one place to another, as `Body.yaw`. */
export const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
export const headOf = (floats: Float32Array, i: number): number =>
  floats[person(i) + Body.pos + 1]! + 1.65;
