/** Metres beyond a model's `far` at which its close shapes are fetched, and dropped again: seven seconds of flight at 100 m/s. */
const AHEAD = 700;
const SLACK = 500;

/** Whether the shapes seen from close by have to be there, on tiers without room for those of the whole city. */
export const nearWanted = (distance: number, far: number, held: boolean): boolean =>
  distance < far + AHEAD + (held ? SLACK : 0);
