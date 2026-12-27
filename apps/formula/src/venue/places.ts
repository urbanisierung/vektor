/** The steps of the stands: the models are built from them and people sit on them. */
import { BAY, type TribuneKind } from "./plan";

export interface Step {
  /** Metres over the foot of the stand, and behind it: the front edge of the tread, whose people look along -z. */
  y: number;
  z: number;
}
interface Tier {
  rows: number;
  y: number;
  z: number;
  rise: number;
}
export const TREAD = 0.8;
/** Metres from seat to seat, and the free way in the middle of each bay. */
export const SEAT = 0.5;
export const AISLE = 1.2;
export const TIERS: Readonly<Record<TribuneKind, readonly Tier[]>> = {
  main: [
    { rows: 14, y: 1.8, z: 1.6, rise: 0.38 },
    { rows: 13, y: 9.4, z: 13.4, rise: 0.5 },
  ],
  roofed: [{ rows: 20, y: 1.6, z: 1.6, rise: 0.42 }],
  open: [{ rows: 17, y: 1.4, z: 1.2, rise: 0.4 }],
};
/** Metres from the foot to the back wall. */
export const TRIBUNE_DEPTH: Readonly<Record<TribuneKind, number>> = {
  main: 26.5,
  roofed: 20,
  open: 15.5,
};
export const stepsOf = (kind: TribuneKind): Step[] =>
  TIERS[kind].flatMap(({ rows, y, z, rise }) =>
    Array.from({ length: rows }, (_, i) => ({ y: y + i * rise, z: z + i * TREAD })),
  );
/** Floodlight masts, metres: from the foot to the lamps, and how far these lean out over the wall. */
export const MAST = { height: 18, over: 1.6 } as const;
/** Middles of the seats in a row of one bay, metres to the right of the bay's middle. */
export const SEATS: readonly number[] = (() => {
  const half = Math.floor((BAY / 2 - AISLE / 2 - 0.15) / SEAT);
  return Array.from({ length: half * 2 }, (_, i) =>
    i < half ? -AISLE / 2 - (i + 0.5) * SEAT : AISLE / 2 + (i - half + 0.5) * SEAT,
  );
})();
