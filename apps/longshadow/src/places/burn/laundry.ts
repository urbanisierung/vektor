/** Washing on a sagging line: cloth in folds, dyed once and faded since. */
import { add, scale, type V3 } from "@vektor/shell";
import { luck } from "../kit/ruin";
import { type Ctx, patch, rod, rope, sheet } from "./shapes";
import type { Name } from "./shapes";

/** Where on the line (0 to 1), how wide and long, its colour, and whether it is a shirt. */
const WASH: readonly (readonly [number, number, number, Name, boolean])[] = [
  [0.09, 0.55, 0.8, "burnFruit", true],
  [0.22, 0.42, 1.05, "burnLinen", false],
  [0.39, 1.25, 1.35, "burnRed", false],
  [0.58, 0.6, 0.72, "burnLeaf", true],
  [0.7, 0.3, 0.55, "burnLinen", false],
  [0.83, 0.8, 1.1, "burnFruit", false],
  [0.94, 0.4, 0.65, "burnLinen", true],
];

/** A line from `a` to `b` with the washing of the school. */
export function laundry(ctx: Ctx, a: V3, b: V3): void {
  const sag = 0.3;
  const on = (t: number): V3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  rope(ctx.stock("burnWood"), a, b, 0.018, sag, 16);
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const out: V3 = [-(b[2] - a[2]) / long, 0, (b[0] - a[0]) / long];
  WASH.forEach(([t, wide, tall, stuff, shirt], k) => {
    const cloth = ctx.stock(stuff, stuff === "burnRed" ? "near" : "both");
    const half = wide / 2 / long;
    const folds = 2 + Math.round(wide * 2.5);
    const at = (s: number, v: number, narrow: number): V3 => {
      const top = on(t + (s - 0.5) * 2 * half * narrow);
      // Sags between the pegs, gathers into folds that open downwards, and blows a little to one side.
      const dip = 0.07 * Math.sin(s * Math.PI) * (1 - v) + 0.05 * (luck(k, 7) - 0.5) * s;
      const fold =
        (0.02 + 0.07 * v) * Math.sin(s * Math.PI * folds + k + v * 1.6 * (luck(k, 8) - 0.5)) +
        0.02 * Math.sin(s * 19 + v * 7) * v;
      const blow = 0.12 * v * v * (0.4 + luck(k, 9));
      const hem = v * tall * (1 + 0.09 * Math.sin(s * 7 + k * 2) + 0.05 * s);
      return add([top[0], top[1] - dip - hem, top[2]], scale(out, fold + blow));
    };
    const panel = (s0: number, s1: number, v0: number, v1: number, flare: number): void => {
      const rows = patch(7, 14, (p, q) => {
        const v = v0 + (v1 - v0) * q;
        return at(s0 + (s1 - s0) * p, v, 1 - 0.12 * Math.sin(v * Math.PI) + flare * v);
      });
      sheet(cloth, rows);
    };
    if (shirt) {
      panel(0.2, 0.8, 0, 1, 0.05);
      panel(-0.12, 0.2, 0, 0.45, 0.35);
      panel(0.8, 1.12, 0, 0.45, 0.35);
    } else panel(0, 1, 0, 1, k % 2 ? 0.08 : -0.1);
    for (const s of [0.08, 0.92]) {
      const peg = at(s, 0, 1);
      rod(ctx.stock("burnWood"), add(peg, [0, 0.07, 0]), add(peg, [0, -0.04, 0]), 0.03);
    }
  });
}
