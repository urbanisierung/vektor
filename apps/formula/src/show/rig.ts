/** The free camera: where it wants to be, where it is, and the air it has. */
import type { Shot } from "./types";

export interface FreeAir {
  /** Lowest height of the eye there. */
  floor(x: number, z: number): number;
  /** Reach from the origin, metres. */
  reach: number;
  high: number;
}

export const X = 0;
export const Y = 1;
export const Z = 2;
export const YAW = 3;
export const PITCH = 4;
export const FOV = 5;
export const ROLL = 6;
const SIZE = 7;

/** What the hands ask of the camera. The first four are held, -1..1; the rest is added once and used up. */
export const In = {
  forward: 0,
  right: 1,
  up: 2,
  fast: 3,
  /** Radians, to the left and up. */
  turn: 4,
  tilt: 5,
  /** Metres. */
  slide: 6,
  rise: 7,
  /** Of the logarithm of the fov: positive widens. */
  zoom: 8,
  size: 9,
} as const;

export interface Rig {
  /** At `X`..`ROLL`: wanted now, wanted a step ago, and shown. */
  want: Float64Array;
  last: Float64Array;
  now: Float64Array;
  /** Metres from the eye to `Shot.at`. */
  far: number;
  /** Of the shot taken over. */
  focus: number;
  aperture: number;
}
export const createRig = (): Rig => ({
  want: new Float64Array(SIZE),
  last: new Float64Array(SIZE),
  now: new Float64Array(SIZE),
  far: 10,
  focus: 0,
  aperture: 0,
});

/** Metres a second, and how much faster with Shift. */
const SPEED = 12;
const FAST = 4;
/** Seconds that the picture trails the hand. */
const TRAIL = 0.12;
const CLEAR = 0.3;
export const WIDEST = 1.6;
export const NARROWEST = 0.04;

const clamp = (v: number, low: number, high: number): number =>
  v < low ? low : v > high ? high : v;

function hold(v: Float64Array, air: FreeAir): void {
  const out = Math.hypot(v[X]!, v[Z]!);
  if (out > air.reach) {
    v[X] = (v[X]! * air.reach) / out;
    v[Z] = (v[Z]! * air.reach) / out;
  }
  // The ground wins over the roof.
  v[Y] = Math.max(Math.min(v[Y]!, air.high), air.floor(v[X]!, v[Z]!) + CLEAR);
  v[PITCH] = clamp(v[PITCH]!, -1.5, 1.5);
  v[FOV] = clamp(v[FOV]!, NARROWEST, WIDEST);
}

/** Takes over a shot. From outside the free air the eye goes in along its view and the lens widens: the same picture. */
export function take(rig: Rig, from: Shot, air: FreeAir): void {
  const { eye, at } = from;
  const dx = at[0]! - eye[0]!;
  const dy = at[1]! - eye[1]!;
  const dz = at[2]! - eye[2]!;
  const far = Math.hypot(dx, dy, dz) || 1;
  // Shares of the way to `at` until under the roof, and until within reach.
  let go = eye[1]! > air.high && dy < 0 ? (eye[1]! - air.high) / -dy : 0;
  const a = dx * dx + dz * dz;
  const b = eye[0]! * dx + eye[2]! * dz;
  const c = eye[0]! * eye[0]! + eye[2]! * eye[2]! - air.reach * air.reach;
  if (c > 0 && a > 0 && b * b > a * c) go = Math.max(go, (-b - Math.sqrt(b * b - a * c)) / a);
  go = clamp(go, 0, 0.95);
  const v = rig.want;
  v[X] = eye[0]! + dx * go;
  v[Y] = eye[1]! + dy * go;
  v[Z] = eye[2]! + dz * go;
  v[YAW] = Math.atan2(-dx, -dz);
  v[PITCH] = Math.asin(dy / far);
  v[FOV] = 2 * Math.atan(Math.tan(from.fov / 2) / (1 - go));
  v[ROLL] = from.roll;
  hold(v, air);
  rig.now.set(v);
  rig.last.set(v);
  rig.far = Math.max(1, far * (1 - go));
  rig.focus = from.focus;
  rig.aperture = from.aperture;
}

export function steer(rig: Rig, input: Float32Array, air: FreeAir, dt: number): void {
  const v = rig.want;
  v[YAW] = v[YAW]! + input[In.turn]!;
  v[PITCH] = v[PITCH]! + input[In.tilt]!;
  v[FOV] = v[FOV]! * Math.exp(input[In.zoom]!);
  const sin = Math.sin(v[YAW]!);
  const cos = Math.cos(v[YAW]!);
  const step = SPEED * (input[In.fast] ? FAST : 1) * dt;
  const forward = clamp(input[In.forward]!, -1, 1) * step;
  const right = clamp(input[In.right]!, -1, 1) * step + input[In.slide]!;
  v[X] = v[X]! - sin * forward + cos * right;
  v[Z] = v[Z]! - cos * forward - sin * right;
  v[Y] = v[Y]! + clamp(input[In.up]!, -1, 1) * step + input[In.rise]!;
  input.fill(0, In.turn);
  hold(v, air);
  if (dt <= 0) return;
  // Exact for a target that moves evenly through the step, so any frame rate gives the same path.
  const keep = Math.exp(-dt / TRAIL);
  for (let i = 0; i < SIZE; i++) {
    const lead = ((v[i]! - rig.last[i]!) * TRAIL) / dt;
    rig.now[i] = v[i]! + (rig.now[i]! - rig.last[i]! + lead) * keep - lead;
  }
  rig.last.set(v);
  hold(rig.now, air);
}

export function write(rig: Rig, shot: Shot): void {
  const v = rig.now;
  const flat = Math.cos(v[PITCH]!) * rig.far;
  shot.eye[0] = v[X]!;
  shot.eye[1] = v[Y]!;
  shot.eye[2] = v[Z]!;
  shot.at[0] = v[X]! - Math.sin(v[YAW]!) * flat;
  shot.at[1] = v[Y]! + Math.sin(v[PITCH]!) * rig.far;
  shot.at[2] = v[Z]! - Math.cos(v[YAW]!) * flat;
  shot.fov = v[FOV]!;
  shot.roll = v[ROLL]!;
  shot.focus = rig.focus;
  shot.aperture = rig.aperture;
}
