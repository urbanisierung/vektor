/** Charts, as figures and, with their own labels, as a whole scene. */
import { ellipse, HUE, INK, PAPER_WHITE, type Pen, type Pt, rrect } from "./ink";
import type { Figure } from "./mascot";

export const SLICES = [HUE.red, HUE.blue, HUE.yellow, HUE.green, HUE.violet, HUE.orange];

export function axes(pen: Pen): void {
  pen.line(
    [
      [12, 8],
      [12, 88],
      [96, 88],
    ],
    pen.w * 1.2,
  );
  pen.line(
    [
      [9, 13],
      [12, 8],
      [15, 13],
    ],
    pen.w,
  );
  pen.line(
    [
      [91, 85],
      [96, 88],
      [91, 91],
    ],
    pen.w,
  );
}

export function trendLine(pen: Pen, up: boolean): void {
  const p: Pt[] = [
    [14, 76],
    [27, 68],
    [36, 73],
    [49, 56],
    [58, 62],
    [70, 38],
    [77, 43],
    [90, 15],
  ];
  const q = up ? p : p.map(([x, y]): Pt => [x, 92 - y]);
  pen.line(q, pen.w * 3, up ? HUE.green : HUE.red);
  const [x, y] = q.at(-1)!;
  pen.form(
    [
      [x - 8, y],
      [x + 5, y + (up ? -8 : 8)],
      [x + 3, y + (up ? 8 : -8)],
    ],
    up ? HUE.green : HUE.red,
  );
}

export const graphUp: Figure = (pen) => {
  axes(pen);
  trendLine(pen, true);
};
export const graphDown: Figure = (pen) => {
  axes(pen);
  trendLine(pen, false);
};

/** Slices in the given shares, the first at the top. */
export function pieSlices(
  pen: Pen,
  x: number,
  y: number,
  r: number,
  shares: readonly number[],
): void {
  const total = shares.reduce((a, b) => a + b, 0);
  let from = -0.25;
  shares.forEach((share, i) => {
    const to = from + share / total;
    pen.form([[x, y], ...ellipse(x, y, r, r, from, to)], SLICES[i % SLICES.length]!, {
      flat: true,
    });
    from = to;
  });
}
export const pieChart: Figure = (pen) => pieSlices(pen, 50, 50, 45, [55, 30, 15]);

export function vennCircles(pen: Pen, three: boolean): void {
  const at: Pt[] = three
    ? [
        [36, 40],
        [64, 40],
        [50, 64],
      ]
    : [
        [34, 50],
        [66, 50],
      ];
  const r = three ? 30 : 33;
  at.forEach(([x, y], i) =>
    pen.flat(ellipse(x, y, r), ["#e2543f66", "#4a7fc466", "#f7c53d66"][i]!),
  );
  for (const [x, y] of at) pen.line(ellipse(x, y, r), pen.w, INK, true);
}
export const venn: Figure = (pen) => vennCircles(pen, false);

export const map: Figure = (pen) => {
  const fold: Pt[] = [
    [6, 18],
    [36, 10],
    [64, 18],
    [94, 10],
    [94, 82],
    [64, 90],
    [36, 82],
    [6, 90],
  ];
  pen.form(fold, HUE.cream, { flat: true });
  pen.flat(
    [
      [36, 10],
      [64, 18],
      [64, 90],
      [36, 82],
    ],
    "rgba(120,80,30,0.14)",
  );
  pen.line(
    [
      [36, 10],
      [36, 82],
    ],
    0.7,
  );
  pen.line(
    [
      [64, 18],
      [64, 90],
    ],
    0.7,
  );
  for (let i = 0; i < 12; i++) pen.dot(18 + i * 5.4, 68 - i * 3.2 + Math.sin(i) * 7, 1.6, HUE.red);
  pen.text("X", 82, 35, 17, { color: HUE.red });
  pen.form(rrect(12, 24, 22, 9, 2), PAPER_WHITE, { flat: true, w: 0.6 });
  pen.text("you are", 23, 31, 5.5);
};
