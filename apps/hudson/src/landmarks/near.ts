/** Metres beyond a model's `far` at which its close shapes are fetched: seven seconds of flight at 100 m/s. */
const AHEAD = 700;
/** So much of that lead further out they are dropped again. */
const SLACK = 5 / 7;

/** Whether the shapes seen from close by have to be there, on tiers without room for those of the whole city. */
export const nearWanted = (distance: number, far: number, held: boolean, ahead = AHEAD): boolean =>
  distance < far + ahead * (held ? 1 + SLACK : 1);
