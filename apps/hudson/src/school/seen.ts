/** What the instructor sees of the flight, in the words of the lessons: read once a frame, never kept. */
import { Flag, Plane, World } from "@vektor/hudson-wasm";
import type { Field } from "./fields";

export const KNOTS = 1.943_844;
export const FEET = 3.280_84;
const DEG = 180 / Math.PI;
/** Of the aircraft's middle over what it stands on. */
export const STANDS = 1.28;

/** -180..180 */
export const turnOf = (degrees: number): number => ((((degrees + 180) % 360) + 360) % 360) - 180;

export interface Seen {
  /** By the dial, and over the ground. */
  knots: number;
  rolls: number;
  /** Wheels over the field; wheels over what lies below. */
  feet: number;
  up: number;
  /** Feet per minute. */
  climb: number;
  /** Degrees: nose up, right wing down, clockwise from north. */
  pitch: number;
  bank: number;
  heading: number;
  /** Degrees to the right of the field's direction, -180..180. */
  turned: number;
  /** Metres from where the field begins, and to the right of its middle line. */
  along: number;
  off: number;
  /** Levers, 0..1. */
  throttle: number;
  flaps: number;
  brake: boolean;
  engine: boolean;
  runs: boolean;
  carried: boolean;
  ended: boolean;
  /** 0 far from it, the horn from 0.7, 1 stalled; and the angle of the air against the wing, degrees. */
  stall: number;
  attack: number;
  /** Knots of wind along the field against its direction, and from its right; below 0 from its left. */
  head: number;
  cross: number;
  /** Degrees by which one goes further right than the nose points. */
  drift: number;
  /** What the hands ask for, -1..1. */
  roll: number;
  pull: number;
  rudder: number;
}

export const createSeen = (): Seen => ({
  knots: 0,
  rolls: 0,
  feet: 0,
  up: 0,
  climb: 0,
  pitch: 0,
  bank: 0,
  heading: 0,
  turned: 0,
  along: 0,
  off: 0,
  throttle: 0,
  flaps: 0,
  brake: false,
  engine: false,
  runs: false,
  carried: false,
  ended: false,
  stall: 0,
  attack: 0,
  head: 0,
  cross: 0,
  drift: 0,
  roll: 0,
  pull: 0,
  rudder: 0,
});

/** What the page holds, as the sim does not say it. */
export interface Hands {
  roll: number;
  pitch: number;
  rudder: number;
  throttle: number;
  brake: boolean;
}

/** `ground`: of the field, metres above the sea. */
export function see(
  out: Seen,
  floats: Float32Array,
  words: Uint32Array,
  field: Field,
  ground: number,
  hands: Hands,
): Seen {
  const f = floats;
  const flags = words[World.flags]!;
  const [x, y, z] = [f[Plane.pos]!, f[Plane.pos + 1]!, f[Plane.pos + 2]!];
  out.knots = f[Plane.indicated]! * KNOTS;
  out.rolls = Math.hypot(f[Plane.vel]!, f[Plane.vel + 2]!) * KNOTS;
  out.feet = (y - ground - STANDS) * FEET;
  out.up = (f[Plane.height]! - STANDS) * FEET;
  out.climb = f[Plane.climb]! * FEET * 60;
  out.pitch = f[Plane.pitch]! * DEG;
  out.bank = f[Plane.bank]! * DEG;
  out.heading = f[Plane.heading]! * DEG;
  out.turned = turnOf(out.heading - field.heading * DEG);
  const [sin, cos] = [Math.sin(field.heading), Math.cos(field.heading)];
  const [dx, dz] = [x - field.x, z - field.z];
  out.along = dx * sin - dz * cos;
  out.off = dx * cos + dz * sin;
  out.throttle = hands.throttle;
  out.flaps = f[Plane.flaps]!;
  out.brake = hands.brake;
  out.engine = (flags & Flag.engine) !== 0;
  out.runs = (flags & Flag.runs) !== 0;
  out.carried = (flags & (Flag.touches | Flag.floats)) !== 0;
  out.ended = words[World.ended] !== 0;
  out.stall = f[Plane.stall]!;
  out.attack = f[Plane.attack]! * DEG;
  const [wx, wz] = [f[Plane.wind]!, f[Plane.wind + 2]!];
  out.head = (wz * cos - wx * sin) * KNOTS;
  out.cross = -(wx * cos + wz * sin) * KNOTS;
  const [vx, vz] = [f[Plane.vel]!, f[Plane.vel + 2]!];
  out.drift = out.rolls > 5 ? turnOf(Math.atan2(vx, -vz) * DEG - out.heading) : 0;
  out.roll = hands.roll;
  out.pull = hands.pitch;
  out.rudder = hands.rudder;
  return out;
}
