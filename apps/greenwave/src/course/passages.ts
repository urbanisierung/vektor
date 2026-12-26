/**
 * Buildings of the map that one drives through: the map has them as blocks without their opening. They are left out of the city, and
 * `street/` puts up what stands there. The first point of the outline, metres.
 */
export const PASSAGES: readonly (readonly [number, number])[] = [
  [-2131, 1634], // The arch at the Manhattan Bridge.
];

export const isPassage = (x: number, z: number): boolean =>
  PASSAGES.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2);
