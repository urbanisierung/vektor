/**
 * What a point of a body is: whole eights of u say the region, the rest is where on it. As in paint.wgsl.
 * u = 8 * region + 4 + s, with -4 < s < 4; v is free. In metres of the body as moulded, unless noted.
 */
export const Region = {
  /** Neck, arms, hands, legs. */
  skin: 0,
  /** The unrolled head, s and v as `mouldHead` makes them. */
  face: 1,
  /** As `mouldEyes` makes them, picture 0. */
  eye: 2,
  /** s and v: way over the skull from the crown, azimuthal; v + 8 * shell, 0 on the skin. */
  hair: 3,
  /** s: way around from the middle to the wearer's right; v: height above the ground. */
  shirtFront: 4,
  shirtBack: 5,
  /** s: way around from the outside; v: way down from the shoulder. */
  sleeve: 6,
  /** s: way around each leg from the outside; v: height above the ground. Also those of `sock`. */
  shorts: 7,
  sock: 8,
  /** s: across from the middle of the foot, positive outside; v: from the heel to the toes, 0..1. */
  boot: 9,
  /** Sole and studs, the same. */
  sole: 10,
  /** Gloves of a keeper: s across, v from the wrist down. */
  glove: 11,
  /** Collar, cuffs, hems: s anything, v across the band 0..1. */
  trim: 12,
  /** Armband of the captain: s around, v across 0..1. */
  band: 13,
  /** Hair as cards or tubes, for tails, braids and locks: s across the strands, v along them. */
  lock: 14,
} as const;
export type Region = (typeof Region)[keyof typeof Region];
export const shiftOf = (region: Region): number => region * 8 + 4;
