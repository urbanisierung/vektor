/** Pure mappings from the world to sound parameters. */
const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

const REF = 1.5;
const ROLLOFF = 0.8;
/** Loudness at `metres`: full up to REF, then the inverse law. */
export const attenuation = (metres: number): number =>
  REF / (REF + ROLLOFF * Math.max(0, metres - REF));

/** Lowpass cutoff after `steps` of doors and openings. */
export function muffleCutoff(steps: number): number {
  if (steps <= 0) return 18_000;
  return Math.max(250, 4200 * 0.55 ** (steps - 1));
}

/** Loudness after `steps` of doors and openings. */
export const muffleGain = (steps: number): number => (steps <= 0 ? 1 : 0.7 ** Math.min(steps, 8));

/**
 * -1 left to 1 right for a source at (x, z) from a listener that looks along the unit vector
 * (fx, fz). Close sources stay near the middle.
 */
export function pan(x: number, z: number, fx: number, fz: number): number {
  const flat = Math.hypot(fx, fz) || 1;
  const right = (-fz / flat) * x + (fx / flat) * z;
  return clamp((right / (Math.hypot(x, z) + 0.6)) * 0.9, -1, 1);
}

/** Pitch factor for a source that moves away at `speed` m/s; exaggerated a little, and bounded. */
export const doppler = (speed: number): number => 340 / (340 + clamp(speed * 2, -40, 40));

/** 0.5 hovering, 1 at full speed or climbing hard. */
export const thrust = (vx: number, vy: number, vz: number): number =>
  clamp(0.5 + Math.hypot(vx, vz) / 18 + vy / 10, 0.3, 1);
