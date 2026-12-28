/** Statues as one sees them from a passing car: a robe in folds, a small head, arms, and wings for those who have them. */
import type { Kit } from "@vektor/hudson/landmarks/model";
import type { P2, V3 } from "@vektor/shell/shape";

type Stuff = Parameters<Kit["near"]>[0];
export interface Figure {
  high: number;
  /** Lit folds, and those in shade: a flood has no shade of its own. */
  light: Stuff;
  dark: Stuff;
  /** Radians to the left. */
  turn?: number;
  wings?: boolean;
  /** 0 to 1: how the arms are held. */
  pose?: number;
}

/** Of a figure one metre high: height, half width, half depth, how far the hip is out of the middle. */
const ROBE = [
  [0, 0.15, 0.13, 0],
  [0.12, 0.125, 0.11, 0.004],
  [0.34, 0.105, 0.09, 0.018],
  [0.5, 0.1, 0.08, 0.026],
  [0.6, 0.078, 0.062, 0.014],
  [0.72, 0.1, 0.066, 0],
  [0.8, 0.108, 0.06, -0.004],
  [0.835, 0.06, 0.045, 0],
  [0.86, 0.026, 0.026, 0],
] as const;
const FOLDS = 16;

export function figure(kit: Kit, [x, y, z]: V3, look: Figure): void {
  const { high, light, dark, turn = 0, pose = 0 } = look;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  /** From a figure of one metre to the model. */
  const at = (px: number, py: number, pz: number): V3 => [
    x + (px * c + pz * s) * high,
    y + py * high,
    z + (pz * c - px * s) * high,
  ];
  const rows = ROBE.map(([h, w, d, hip]) =>
    Array.from({ length: FOLDS + 1 }, (_, i): V3 => {
      const a = (i / FOLDS) * Math.PI * 2;
      const deep = h < 0.62 ? (i % 2 ? 0.86 : 1.08) : 1;
      return at(Math.cos(a) * w * deep + hip, h, Math.sin(a) * d * deep);
    }),
  );
  for (let i = 0; i < FOLDS; i++)
    kit.near(i % 2 ? dark : light).grid(rows.map((row) => [row[i + 1]!, row[i]!]));
  const body = kit.near(light);
  body.lathe(
    at(0.004, 0.86, 0.012),
    [
      [0, 0.024 * high],
      [0.03 * high, 0.043 * high],
      [0.075 * high, 0.046 * high],
      [0.12 * high, 0.032 * high],
      [0.135 * high, 0],
    ],
    8,
  );
  // One arm raised or stretched out, the other bent before the breast; cloth hangs from both.
  for (const side of [-1, 1]) {
    const up = side > 0 ? pose : 0.15;
    const shoulder = at(side * 0.1, 0.785, 0);
    const elbow = at(side * (0.155 + 0.05 * up), 0.66 + 0.14 * up, 0.045);
    const hand = at(side * (0.1 + 0.17 * up), 0.62 + 0.36 * up, 0.115);
    body.bar(shoulder, elbow, 0.044 * high, 0.052 * high, true);
    body.bar(elbow, hand, 0.034 * high, 0.038 * high, true);
    kit.near(dark).bar(elbow, at(side * 0.12, 0.42, 0.03), 0.03 * high, 0.07 * high, true);
  }
  if (look.wings) {
    // Three rows of feathers, each a little shorter, swept back.
    for (const side of [-1, 1])
      for (const [k, stuff] of [light, dark, light].entries()) {
        const long = 1 - k * 0.24;
        const wing: P2[] = [
          [0.03, 0.56],
          [0.1, 0.44 + k * 0.05],
          [0.2 * long, 0.6],
          [0.3 * long, 0.86 * (0.72 + 0.28 * long)],
          [0.33 * long, 1.12 * (0.72 + 0.28 * long)],
          [0.22 * long, 1.05 * (0.72 + 0.28 * long)],
          [0.08, 0.86],
        ];
        const [ux, uz] = [side * c * 0.86 - 0.5 * s, -side * s * 0.86 - 0.5 * c];
        kit.near(stuff).plate(
          wing.map(([a, h]): P2 => [a * high, h * high]),
          [],
          at(0, 0, -0.05 + k * 0.012),
          [ux, 0, uz],
          [0, 1, 0],
          0.012 * high,
        );
      }
  }
  kit.far(light).box(at(0, 0.45, 0), [0.17 * high, 0.9 * high, 0.15 * high]);
  if (look.wings) kit.far(light).box(at(0, 0.8, -0.05), [0.5 * high, 0.4 * high, 0.05 * high]);
}
