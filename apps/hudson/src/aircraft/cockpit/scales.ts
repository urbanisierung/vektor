/** What the needles say: values to angles, and how they lag. Pure. */

/** Rows of [value, degrees clockwise from twelve o'clock], rising in value. */
export type Scale = readonly (readonly [number, number])[];

/** Degrees per second of a standard turn. */
export const STANDARD_RATE = 3;

export const SCALES = {
  /** Knots. */
  airspeed: [
    [0, 0],
    [40, 30],
    [200, 320],
  ],
  /** Feet per minute: level at nine o'clock, climbing goes up and over. */
  vsi: [
    [-2000, 100],
    [0, 270],
    [2000, 440],
  ],
  /** Degrees per second: the wing reaches its mark in a standard turn. */
  turn: [
    [-6, -40],
    [6, 40],
  ],
  rpm: [
    [0, 225],
    [3500, 495],
  ],
  /** Degrees Celsius. */
  oilTemperature: [
    [20, -60],
    [120, 60],
  ],
  /** Bar. */
  oilPressure: [
    [0, -60],
    [8, 60],
  ],
  fuel: [
    [0, -60],
    [1, 60],
  ],
  amps: [
    [-30, -60],
    [30, 60],
  ],
  hours: [
    [0, 0],
    [12, 360],
  ],
  minutes: [
    [0, 0],
    [60, 360],
  ],
} satisfies Record<string, Scale>;

const RAD = Math.PI / 180;
const TURN = Math.PI * 2;

/** Radians clockwise from twelve; stops at the ends of the scale. */
export function needleAngle(scale: Scale, value: number): number {
  let i = 1;
  while (i < scale.length - 1 && value > scale[i]![0]) i++;
  const a = scale[i - 1]!;
  const b = scale[i]!;
  const x = Math.min(1, Math.max(0, (value - a[0]) / (b[0] - a[0])));
  return (a[1] + (b[1] - a[1]) * x) * RAD;
}

/** Hundreds, thousands, ten thousands, radians clockwise. */
export function altimeterHands(out: Float64Array, feet: number): void {
  out[0] = (feet / 1000) * TURN;
  out[1] = (feet / 10_000) * TURN;
  out[2] = (feet / 100_000) * TURN;
}

/** One step towards `target` with the time constant `tau`, seconds. */
export const lagged = (shown: number, target: number, tau: number, dt: number): number =>
  target + (shown - target) * Math.exp(-dt / tau);

/** The floating card of a magnetic compass: `state` is [angle, rate]. Swings, and goes the short way round. */
export function compassStep(state: Float64Array, heading: number, dt: number): void {
  // Small steps, so that a slow frame cannot throw it.
  const count = Math.min(40, Math.ceil(dt / 0.02));
  const h = Math.min(dt, 0.8) / Math.max(1, count);
  for (let i = 0; i < count; i++) {
    const off = heading - state[0]!;
    const short = off - TURN * Math.round(off / TURN);
    state[1] = state[1]! + (short * 6 - state[1]! * 2) * h;
    state[0] = state[0]! + state[1]! * h;
  }
}
