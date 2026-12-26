/**
 * Buildings of the map that one drives through: the map has them as blocks without their opening. They are left out of the city, and
 * `street/` puts up what stands there. The first point of the outline, metres.
 */
export const PASSAGES: readonly (readonly [number, number])[] = [
  [-2131, 1634], // The arch at the Manhattan Bridge.
  // Under the bridge's ramps and in its anchorages, higher in the map than the road above them.
  [-2084.6, 1758.9],
  [-2038, 1872.4],
  [-2022.5, 1816],
  [-1870.6, 2197.4],
  [-1570.3, 2974.6],
];

export const isPassage = (x: number, z: number): boolean =>
  PASSAGES.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2);
