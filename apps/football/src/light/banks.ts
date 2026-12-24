/** The banks of lamps that the stadium hangs up, joined into the few long lights that the engine has. */
import { type FloodLamp, type FloodsDesc, MAX_FLOODS, type Rgb } from "@vektor/engine";
import type { Bank, Ground } from "../stadium/ground";

/** The lamps across from the main camera are stronger than those over its head: rims of light around everybody, and shape. */
const ACROSS = 0.32;
/** Cool white. All lamps together give the pitch this, before their power. */
const TOTAL: Rgb = [3.3, 3.45, 3.6];
const PITCH = [54, 36] as const;

/**
 * One light per quarter of the ground, first those that stand across from each other: a tier with fewer shadow maps gives them to the
 * first. `share` of the light goes by the number of lamps, so that a side open to the water is darker by itself.
 */
export function lampsOf(banks: readonly Bank[]): FloodLamp[] {
  const whole = banks.reduce(
    (sum, { at, count }) => sum + count * (1 - Math.sign(at[2]) * ACROSS),
    0,
  );
  const lamps: FloodLamp[] = [];
  for (const [sx, sz] of [
    [1, 1],
    [-1, -1],
    [-1, 1],
    [1, -1],
  ] as const) {
    const some = banks.filter(({ at }) => at[0] * sx > 0 && at[2] * sz > 0);
    if (some.length === 0) continue;
    const count = some.reduce((sum, bank) => sum + bank.count, 0);
    const middle = [0, 1, 2].map(
      (c) => some.reduce((sum, bank) => sum + bank.at[c]! * bank.count, 0) / count,
    ) as [number, number, number];
    // Which way they spread, seen from above.
    let [xx, xz, zz] = [0, 0, 0];
    for (const { at, count: n } of some) {
      const [x, z] = [at[0] - middle[0], at[2] - middle[2]];
      xx += (x * x * n) / count;
      xz += (x * z * n) / count;
      zz += (z * z * n) / count;
    }
    const single = some.length === 1;
    const far = Math.hypot(middle[0], middle[2]);
    const angle = Math.atan2(2 * xz, xx - zz) / 2;
    const axis: Rgb = single
      ? [-middle[2] / far, 0, middle[0] / far]
      : [Math.cos(angle), 0, Math.sin(angle)];
    const spread = xx * axis[0] * axis[0] + 2 * xz * axis[0] * axis[2] + zz * axis[2] * axis[2];
    const [wide, tall] = some[0]!.size;
    const share = (count * (1 - sz * ACROSS)) / whole;
    lamps.push({
      position: middle,
      axis,
      // Of an even line: half its length is sqrt(3) times the deviation.
      halfLength: single ? wide / 2 : Math.sqrt(3 * spread) + wide / 2,
      halfHeight: tall / 2,
      color: [TOTAL[0] * share, TOTAL[1] * share, TOTAL[2] * share],
    });
  }
  if (lamps.length > MAX_FLOODS) throw new RangeError("too many floodlights");
  return lamps;
}

export const floodsOf = ({ banks, top, radius }: Ground, burning: boolean): FloodsDesc => ({
  lamps: burning ? lampsOf(banks) : [],
  pitch: PITCH,
  ground: [0.05, 0.095, 0.022],
  min: [-radius, -1, -radius],
  max: [radius, top, radius],
});
