/** Where the boots stand, for the dark under them (`Floods.feet`). */
import { bone, type Rig } from "@vektor/people";

const FEET = [bone("footL") * 3, bone("footR") * 3] as const;
const TOES = [bone("toeL") * 3, bone("toeR") * 3] as const;
/** Heights of ankle and ball of the foot over the sole of somebody who stands. */
const ANKLE = 0.08;
const BALL = 0.03;

/** Of the person in place `i`; without a rig nobody is there. */
export function soles(feet: Float32Array, i: number, rig: Rig | null): void {
  for (let s = 0; s < 2; s++) {
    const o = (i * 2 + s) * 4;
    feet[o + 3] = rig ? 1 : 0;
    if (!rig) continue;
    const { at } = rig;
    const [a, b] = [FEET[s]!, TOES[s]!];
    feet[o] = (at[a]! + at[b]!) / 2;
    feet[o + 1] = Math.max(0, Math.min(at[a + 1]! - ANKLE, at[b + 1]! - BALL));
    feet[o + 2] = (at[a + 2]! + at[b + 2]!) / 2;
  }
}
