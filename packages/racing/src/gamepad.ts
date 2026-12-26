/** A controller's sticks and triggers, which never quite rest at nothing. */

/** Past the dead zone, from 0 up to 1 without a step; `power` above 1 makes it fine around the middle. */
export function shapeStick(v: number, dead = 0.08, power = 1.6): number {
  const size = Math.abs(v);
  if (size <= dead) return 0;
  return Math.sign(v) * Math.min(1, (size - dead) / (1 - dead)) ** power;
}

export const shapeTrigger = (v: number): number => shapeStick(v, 0.03, 1);
