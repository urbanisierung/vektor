/** Things that only the pieces of art need. */
import { face, type Mood } from "../figures/face";
import { ellipse, HUE, INK, line, PAPER_WHITE, type Pt, rrect, type Sheet, smooth } from "./kit";

export function chefHat(s: Sheet, x: number, y: number, w: number): void {
  for (const [dx, dy, r] of [
    [-0.32, -0.28, 0.26],
    [0.32, -0.28, 0.26],
    [0, -0.44, 0.32],
  ] as const)
    s.pen.form(ellipse(x + dx * w, y + dy * w, r * w), PAPER_WHITE);
  s.pen.form(rrect(x - w * 0.34, y - w * 0.3, w * 0.68, w * 0.36, 2), PAPER_WHITE);
}

/** A marker stick person, its feet at (x, y). */
export function stickFigure(
  s: Sheet,
  x: number,
  y: number,
  k: number,
  o: { head: readonly [number, number]; arms: string; mood: Mood; hair?: string },
): void {
  const at = (dx: number, dy: number): Pt => [x + dx * k, y + dy * k];
  const w = 5;
  line(s, [at(-28, 0), at(0, -78), at(28, 0)], w);
  line(s, [at(0, -78), at(0, -150)], w);
  if (o.arms === "swing") line(s, [at(-34, -92), at(0, -138), at(38, -108)], w);
  else if (o.arms === "turn") line(s, [at(-36, -104), at(0, -138), at(36, -108)], w);
  else line(s, [at(0, -134), at(-34, -112), at(-6, -88), at(0, -134), at(30, -112), at(4, -86)], w);
  const [hx, hy] = at(o.head[0], -186 + o.head[1]);
  if (o.hair)
    s.pen.form(
      smooth([
        [hx - 40 * k, hy + 26 * k],
        [hx - 34 * k, hy - 32 * k],
        [hx, hy - 46 * k],
        [hx + 34 * k, hy - 32 * k],
        [hx + 40 * k, hy + 26 * k],
        [hx, hy],
      ]),
      o.hair,
      { flat: true },
    );
  s.pen.form(ellipse(hx, hy, 36 * k), PAPER_WHITE, { flat: true, w });
  face(s.pen, hx + o.head[0] * 0.3, hy - 6 * k, 24 * k, o.mood, o.head[0] < 0 ? -0.9 : 0.3);
}

export function potato(s: Sheet, x: number, y: number, r: number): void {
  const p = smooth(
    [
      [-0.15, -1],
      [0.55, -0.82],
      [0.78, -0.1],
      [0.7, 0.7],
      [0.05, 1],
      [-0.66, 0.72],
      [-0.8, 0],
      [-0.66, -0.7],
    ].map(([a, b]) => [x + a! * r, y + b! * r] as const),
  );
  s.pen.form(p, "#c79a5c");
  for (const [a, b] of [
    [-0.45, -0.55],
    [0.45, 0.55],
    [-0.5, 0.45],
    [0.52, -0.4],
    [0.1, -0.72],
  ] as const)
    s.pen.flat(ellipse(x + a * r, y + b * r, r * 0.07, r * 0.045), "#8a6134");
  face(s.pen, x, y - r * 0.12, r * 0.42, "neutral");
}

/** A slice of toast as a shape of its own, `w` wide, its top middle at (x, y). */
export const sliceShape = (x: number, y: number, w: number, h: number): Pt[] =>
  smooth(
    [
      [x - w * 0.4, y + h],
      [x - w * 0.42, y + h * 0.42],
      [x - w * 0.52, y + h * 0.2],
      [x - w * 0.34, y + h * 0.01],
      [x, y - h * 0.02],
      [x + w * 0.34, y + h * 0.01],
      [x + w * 0.52, y + h * 0.2],
      [x + w * 0.42, y + h * 0.42],
      [x + w * 0.4, y + h],
      [x, y + h * 1.02],
    ],
    true,
    8,
  );

/** A dining chair seen from the side, its feet at y. */
export function chair(s: Sheet, x: number, y: number, k: number, color: string = HUE.brown): void {
  const w = 5 * k;
  s.pen.limb(
    [
      [x - 18 * k, y - 66 * k],
      [x - 18 * k, y],
    ],
    w,
    color,
  );
  s.pen.limb(
    [
      [x - 18 * k, y - 30 * k],
      [x + 20 * k, y - 30 * k],
      [x + 20 * k, y],
    ],
    w,
    color,
  );
  for (const dy of [-60, -48])
    line(
      s,
      [
        [x - 18 * k, y + dy * k],
        [x - 6 * k, y + dy * k],
      ],
      w,
      INK,
    );
}
