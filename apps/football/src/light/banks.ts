/**
 * Where the floodlights of each ground hang: the contract between `stadium`, who builds the lamps one sees, and `light`, who makes them
 * shine. Whoever moves the one moves the other. In the order of importance: a tier with fewer shadow maps gives them to the first.
 */
import type { FloodLamp, FloodsDesc, Rgb } from "@vektor/engine";
import type { Ground } from "../clubs/list";

/** Cool white. All lamps together give the pitch this, before their power. */
const TOTAL: Rgb = [3.3, 3.45, 3.6];
const PITCH = [54, 36] as const;

/** One bank at every corner of a rectangle; `share` of each adds up to 1. */
const four = (
  x: number,
  y: number,
  z: number,
  axis: (sx: number, sz: number) => Rgb,
  size: readonly [number, number],
): FloodLamp[] =>
  (
    [
      [1, 1],
      [-1, -1],
      [-1, 1],
      [1, -1],
    ] as const
  ).map(([sx, sz]) => ({
    position: [sx * x, y, sz * z],
    axis: axis(sx, sz),
    halfLength: size[0],
    halfHeight: size[1],
    color: [TOTAL[0] / 4, TOTAL[1] / 4, TOTAL[2] / 4],
  }));

/** Level, and across the way to the centre spot. */
const facing =
  (x: number, z: number) =>
  (sx: number, sz: number): Rgb => {
    const d = Math.hypot(x, z);
    return [(-sz * z) / d, 0, (sx * x) / d];
  };
const along = (): Rgb => [1, 0, 0];

const desc = (lamps: FloodLamp[], x: number, y: number, z: number): FloodsDesc => ({
  lamps,
  pitch: PITCH,
  ground: [0.05, 0.095, 0.022],
  min: [-x, -1, -z],
  max: [x, y, z],
});

export const BANKS: Readonly<Record<Ground, FloodsDesc>> = {
  /** Lines of lamps under the ring of the roof, over both long sides. */
  bowl: desc(four(30, 33, 62, along, [11, 0.6]), 120, 46, 100),
  /** Four masts in the gaps of the corners, a frame of lamps on each. */
  tight: desc(four(72, 44, 54, facing(72, 54), [3.2, 2.4]), 110, 50, 90),
  /** Lines of lamps along the edge of the membrane. */
  canopy: desc(four(32, 30, 56, along, [13, 0.6]), 120, 48, 100),
  /** Two masts by the water, two over the stand across. */
  harbour: desc(four(66, 42, 56, facing(66, 56), [3.6, 2.2]), 120, 48, 100),
};
