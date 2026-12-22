/** Pure mappings from simulation values to sound parameters. */

/** Roof deck floor; below it the listener is under concrete. */
const ROOF_Y = 3 * 3.4;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Firing frequency of a four cylinder four stroke, floored at a slow idle. */
export const firingHz = (rpm: number): number => Math.max(700, rpm) / 30;

/** Exhaust lowpass: opens with load and revs. */
export const engineCutoff = (rpm: number, load: number): number =>
  260 + rpm * (0.09 + 0.42 * load) + 500 * load;

/** 0 grip, or hardly moving; 1 full slide at speed. */
export const squealLevel = (slip: number, speed: number): number =>
  clamp01((slip - 0.25) / 0.65) * clamp01((Math.abs(speed) - 2) / 10);

/** Contact strength (m/s) to 0..1. */
export const impactLevel = (strength: number): number => clamp01((strength - 0.3) / 11);

export const underCover = (y: number): boolean => y < ROOF_Y;

/** Throttle guess for a car whose input is unknown, from its acceleration. */
export const remoteLoad = (accel: number): number => clamp01(0.4 + accel / 7);
