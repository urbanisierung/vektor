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
/** Along the middle of the field, in the air with the nose as far into the wind as it needs. */
export const middle = (d: Doing, s: Seen): void =>
  turn(
    d,
    s,
    clamp(-s.off * (s.carried ? 0.6 : 0.25), -30, 30) - s.turned - (s.carried ? 0 : s.drift),
  );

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
    // Straight ahead before the wheels touch.
    if (Math.abs(s.cross) > 3) d.rudder = clamp(-s.turned * 0.12, -1, 1);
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
export function go(d: Doing, s: Seen, there: readonly [along: number, off: number]): number {
  const [a, o] = [there[0] - s.along, there[1] - s.off];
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

/** To a place of the field at a height above it. Returns how far it is. */
export function to(d: Doing, s: Seen, [a, o]: readonly [number, number], feet: number): number {
  const [da, dof] = [a - s.along, o - s.off];
  turn(d, s, turnOf(Math.atan2(dof, da) / RAD - s.turned - s.drift), 0.6);
  height(d, s, feet);
  return Math.hypot(da, dof);
}

/** Without an engine: the best speed for far, a way as long as the height allows, flaps once it is sure. */
export function glideIn(d: Doing, s: Seen, side: -1 | 1): void {
  d.throttle = 0;
  const abeam = Math.abs(s.turned) > 120;
  const lined = Math.abs(s.off) < 220 && Math.abs(s.turned) < 60;
  const wanted = 68;
  if (s.up < 25) {
    middle(d, s);
    d.pitch = s.up < 18 ? -0.4 : 0;
    return;
  }
  // Glides about eight to one; turns and wind take their share.
  const reach = (s.feet / FEET) * 7;
  const aim = 260;
  if (lined) {
    middle(d, s);
    const spare = reach - (aim - s.along);
    d.flaps = spare > 250 ? 1 : spare > 60 ? 0.5 : 0;
  } else if (abeam && s.along > -2600 && reach > Math.abs(s.off) * 1.35 + aim - s.along + 250)
    // Still high enough to go on beside the runway.
    turn(d, s, turnOf(180 - s.turned) + clamp((side * 1000 - s.off) * -0.04, -25, 25), 0.6);
  else {
    // Towards the runway, and in by a curve.
    const cut = Math.min(-150, s.along + 500);
    const near = Math.abs(s.off) < 480;
    const [a, o] = near ? [aim, 0] : [cut, 0];
    turn(d, s, turnOf(Math.atan2(o - s.off, a - s.along) / RAD - s.turned - s.drift), 0.8);
  }
  d.pitch = clamp(-0.32 + (s.knots - wanted) * 0.06, -0.9, 0.3);
}

// ---- with the rudders ----

/** Holds the nose at so many degrees, the wings level. */
export function nose(d: Doing, s: Seen, degrees: number): void {
  d.pitch = clamp((degrees - s.pitch) * 0.07, -1, 1);
  d.roll = clamp(-s.bank * 0.03, -0.6, 0.6);
}

// ---- the helicopter, close to the ground ----

/** Sideways and forward at walking pace, the nose where it is. */
export function creep(d: Doing, s: Seen, [a, o]: readonly [number, number], feet: number): number {
  const [da, dof] = [a - s.along, o - s.off];
  const far = Math.hypot(da, dof);
  const off = turnOf(Math.atan2(dof, da) / RAD - s.turned) * RAD;
  const pace = Math.min(2.6, far * 0.35);
  d.pitch = clamp((-Math.cos(off) * pace) / (Math.cos(off) > 0 ? 54 : 14), -0.3, 0.3);
  d.roll = clamp((Math.sin(off) * pace) / 11, -0.4, 0.4);
  d.rudder = clamp(-s.turned * 0.03, -0.5, 0.5);
  hover(d, s, feet);
  return far;
}
