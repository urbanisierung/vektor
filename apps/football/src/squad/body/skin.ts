/** Bare arms, hands and legs of a kind, from the shapes of anatomy.bin, as far as the kit leaves them bare. */
import { ARM, bone, bump, ramp, type Skinned } from "@vektor/people";
import { getAnatomy, type PieceName, shaped, take } from "./anatomy";
import { type Ctx, K, legX, legZ } from "./limbs";
import { Region, shiftOf } from "./regions";

/** Around an arm and a leg, metres as painted: whole repeats of the finest tile. */
const AROUND = { arm: 0.27, leg: 0.36 };
/** Arms are painted this much higher than legs, so that paint.wgsl can tell them apart. */
const ARMS_AT = 2;

export function limbs(c: Ctx): Skinned[] {
  const anatomy = getAnatomy();
  const { joints, weights, pieces } = anatomy;
  const { sleeves, socks, gloves } = c.kind;
  const muscle = Math.max(-0.5, Math.min(0.8, (c.flesh - 0.9) * 6));
  const points = shaped(anatomy, muscle < 0 ? { slight: -muscle } : { muscle });
  // The calves as measured lie further back than our ankles want them.
  const legs = points.slice();
  for (let i = 0; i < legs.length; i += 3) {
    const t = bump(legs[i + 1]! - 0.41, 0.13);
    legs[i]! -= Math.sign(legs[i]!) * 0.008 * t;
    legs[i + 2]! -= 0.014 * t;
  }
  const list = (name: PieceName): Uint16Array => pieces[name][c.level]!;
  const made: Skinned[] = [];
  for (const side of [-1, 1] as const) {
    const e = side < 0 ? "L" : "R";
    const [x0, y0, z0] = [0, 1, 2].map((k) => c.rest[bone(`arm${e}`) * 3 + k]!) as [
      number,
      number,
      number,
    ];
    // The baked arms hang from shoulders of the average breadth.
    const arm = points.slice();
    for (let i = 0; i < arm.length; i += 3) arm[i]! += x0 - side * 0.158 * K;
    /** Bone metres down the arm. */
    const down = (i: number): number =>
      ((arm[i * 3]! - x0) * side * ARM[0] + (arm[i * 3 + 1]! - y0) * ARM[1]) / K;
    const around = (i: number): number => {
      const out = (arm[i * 3]! - x0) * side * -ARM[1] + (arm[i * 3 + 1]! - y0) * ARM[0];
      return (Math.atan2(z0 - arm[i * 3 + 2]!, out) / (Math.PI * 2)) * AROUND.arm;
    };
    const hidden =
      (from: number, to: number) =>
      (a: number, b: number, d: number): boolean => {
        const s = [down(a), down(b), down(d)];
        return Math.max(...s) < from || Math.min(...s) > to;
      };
    made.push(
      take({
        points: arm,
        indices: list(`arm${e}`),
        finest: pieces[`arm${e}`][2]!,
        joints,
        weights,
        uv: (i) => [around(i), ARMS_AT + down(i) * K],
        around: AROUND.arm,
        shift: shiftOf(Region.skin),
        grow: (i) => -0.012 * ramp(sleeves - 0.035, sleeves - 0.07, down(i)),
        hides: hidden(sleeves - 0.09, gloves ? 0.52 : 9),
      }),
    );
    if (gloves)
      made.push(
        take({
          points: arm,
          indices: list(`arm${e}`),
          finest: pieces[`arm${e}`][2]!,
          joints,
          weights,
          uv: (i) => [arm[i * 3 + 2]! - z0, (down(i) - 0.525) * K],
          around: 9,
          shift: shiftOf(Region.glove),
          // Its cuff goes under the sleeve.
          grow: (i) => -0.004 + 0.0095 * ramp(0.497, 0.512, down(i)),
          hides: hidden(0.49, 9),
        }),
      );
    made.push(
      take({
        points: legs,
        indices: list(`leg${e}`),
        finest: pieces[`leg${e}`][2]!,
        joints,
        weights,
        uv(i) {
          const [x, y, z] = [legs[i * 3]!, legs[i * 3 + 1]!, legs[i * 3 + 2]!];
          const a = Math.atan2(legZ(y) - z, side * x - legX(y));
          return [(a / (Math.PI * 2)) * AROUND.leg, y];
        },
        around: AROUND.leg,
        shift: shiftOf(Region.skin),
        // Drawn in under sock and shorts.
        grow(i) {
          const y = points[i * 3 + 1]!;
          if (y < socks) return -0.014 * ramp(socks, socks - 0.02, y);
          return -0.034 * ramp(0.57, 0.62, y);
        },
        hides(a, b, d) {
          const y = [a, b, d].map((i) => points[i * 3 + 1]!);
          return Math.max(...y) < socks - 0.03 || Math.min(...y) > 0.63;
        },
      }),
    );
  }
  return made;
}
