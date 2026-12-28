/** The instructor's hands: how each step is flown. In easy flight, where the stick asks for bank and climb. */
import { FEET, KNOTS, type Seen, turnOf } from "./seen";
import { type Follow, glide } from "./ways";

/** What the hands do; null leaves a lever where it is. */
export interface Doing {
  roll: number;
  pitch: number;
  rudder: number;
  throttle: number | null;
  flaps: number | null;
  engine: boolean | null;
  brake: boolean | null;
}
export const createDoing = (): Doing => ({
  roll: 0,
  pitch: 0,
  rudder: 0,
  throttle: null,
  flaps: null,
  engine: null,
  brake: null,
});
export function rest(d: Doing): Doing {
  d.roll = d.pitch = d.rudder = 0;
  d.throttle = d.flaps = d.engine = d.brake = null;
  return d;
}

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));
const RAD = Math.PI / 180;

/** Climbs or sinks at so many feet per minute. */
export function rise(d: Doing, s: Seen, feetPerMinute: number): void {
  const angle = feetPerMinute / 60 / FEET / Math.max(15, s.knots / KNOTS);
  d.pitch = clamp(angle / (angle > 0 ? 0.17 : 0.24), -1, 1);
}
/** To a height over the field, and holds it. */
export const height = (d: Doing, s: Seen, feet: number, most = 700): void =>
  rise(d, s, clamp((feet - s.feet) * 5, -most, most));

export function speed(d: Doing, s: Seen, knots: number, usual = 0.62): void {
  d.throttle = clamp(usual + (knots - s.knots) * 0.025, 0, 1);
}

/** `off`: degrees to the right of where the nose points. On the ground it steers. */
export function turn(d: Doing, s: Seen, off: number, most = 0.5): void {
  if (s.carried) d.rudder = clamp(off * 0.06, -1, 1);
  else d.roll = clamp(off * 0.025, -most, most);
}
/** Along the middle of the field. */
export const middle = (d: Doing, s: Seen): void =>
  turn(d, s, clamp(-s.off * (s.carried ? 0.6 : 0.25), -30, 30) - s.turned);

/** Along a way of frames, two of them ahead so that corners come out round. */
export function along(d: Doing, s: Seen, way: Follow): void {
  const { points, next } = way;
  const [a, o] = points[Math.min(points.length - 1, next + 1)]!;
  turn(d, s, turnOf(Math.atan2(o - s.off, a - s.along) / RAD - s.turned), 0.7);
  height(d, s, points[Math.min(points.length - 1, next)]![2] * FEET);
}

/** Down the last part and onto the field: frames, idle, soft hands. */
export function land(d: Doing, s: Seen, knots = 65): void {
  middle(d, s);
  d.flaps = 1;
  if (s.carried) {
    d.throttle = 0;
    d.brake = true;
    d.roll = d.pitch = 0;
  } else if (s.up < 20) {
    d.throttle = 0;
    d.pitch = -0.4;
  } else {
    const wanted = (glide(s.along) * FEET - s.feet) * 6 - (s.knots / KNOTS) * 0.06 * 60 * FEET;
    rise(d, s, clamp(wanted, -900, 300));
    speed(d, s, knots, 0.4);
  }
}

/** The helicopter, in easy flight: the lever's middle holds the height. */
export function hover(d: Doing, s: Seen, feet: number): void {
  d.throttle = clamp(0.5 + (feet - s.feet) * 0.012, 0.15, 0.95);
}
/** To a place of the field, slower and slower. */
export function go(d: Doing, s: Seen, to: readonly [along: number, off: number]): number {
  const [a, o] = [to[0] - s.along, to[1] - s.off];
  const far = Math.hypot(a, o);
  const off = turnOf(Math.atan2(o, a) / RAD - s.turned);
  if (far > 25) {
    d.rudder = clamp(off * 0.03, -1, 1);
    const wanted = Math.sqrt(far * 1.4) * Math.max(0, Math.cos(off * RAD));
    d.pitch = -Math.min(0.9, wanted / 54);
    if (s.rolls > 25) d.roll = clamp(off * 0.03, -0.7, 0.7);
  } else {
    const ahead = Math.cos(off * RAD) * far * 0.35;
    d.pitch = clamp(-ahead / (ahead > 0 ? 54 : 14), -0.3, 0.3);
    d.roll = clamp((Math.sin(off * RAD) * far * 0.35) / 11, -0.4, 0.4);
  }
  return far;
}
