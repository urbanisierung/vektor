/** The camera's numbers that need no world: pitch, the basis of the picture, the curve of a flight. */
export const NEAREST = 25;
export const FARTHEST = 5200;
/** Radians down: the flattest view, and as good as a plan. */
export const FLATTEST = 0.16;
export const STEEPEST = 1.553;

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** The same angle within half a turn of zero. */
export const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Radians down from the horizon: steeper from farther away. */
export const steep = (distance: number, lift: number) =>
  clamp(0.42 + (0.5 * Math.log(distance / 28)) / Math.log(3200 / 28) + lift, FLATTEST, STEEPEST);

/** Forward, right and up of a camera without roll, into `out` (9 numbers). */
export function basis(eye: Float32Array, target: Float32Array, out: Float64Array): void {
  const dx = target[0]! - eye[0]!;
  const dy = target[1]! - eye[1]!;
  const dz = target[2]! - eye[2]!;
  const length = Math.hypot(dx, dy, dz) || 1;
  const fx = dx / length;
  const fy = dy / length;
  const fz = dz / length;
  const side = Math.hypot(fx, fz) || 1;
  const rx = -fz / side;
  const rz = fx / side;
  out[0] = fx;
  out[1] = fy;
  out[2] = fz;
  out[3] = rx;
  out[4] = 0;
  out[5] = rz;
  out[6] = -rz * fy;
  out[7] = side;
  out[8] = rx * fy;
}

/** How long a flight takes: farther, more change of height and more turning take longer. */
export const flightTime = (way: number, from: number, to: number, yaw: number): number =>
  clamp(
    0.6 +
      0.25 * Math.log1p(way / Math.max(from, to)) +
      0.2 * Math.abs(Math.log(to / from)) +
      0.1 * Math.abs(yaw),
    0.6,
    1.6,
  );

export const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/** Distance on the way, at eased share `e`: long ways are flown from higher up. */
export const flightDistance = (way: number, from: number, to: number, e: number): number => {
  const rise = Math.max(0, Math.min(FARTHEST, 0.7 * way) - Math.max(from, to));
  return from ** (1 - e) * to ** e + rise * 4 * e * (1 - e);
};
