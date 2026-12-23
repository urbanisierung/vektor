/** The robot, the ghost of Kevin and the skeleton who is still waiting. */
import { face } from "./face";
import { ellipse, HUE, PAPER_WHITE, type Pt, rrect, smooth } from "./ink";
import { type Figure, mugShape } from "./mascot";

export const robot: Figure = (pen, { mood, pose, color }) => {
  const tin = color ?? HUE.steel;
  for (const x of [40, 60]) {
    pen.limb(
      [
        [x, 72],
        [x, 90],
      ],
      5,
      HUE.grey,
    );
    pen.form(rrect(x - 8, 89, 16, 7, 3), HUE.dark);
  }
  const up = pose === "cheer" || pose === "run";
  for (const d of [-1, 1]) {
    const to: Pt = [50 + 40 * d, up ? 28 : pose === "shrug" ? 50 : 70];
    pen.limb([[50 + 20 * d, 56], [50 + 36 * d, up ? 48 : 62], to], 3.6, HUE.grey);
    pen.line(ellipse(to[0], to[1], 4.5, 4.5, 0.85, 1.65), pen.w * 2);
  }
  pen.form(rrect(29, 49, 42, 26, 6), tin);
  pen.form(rrect(38, 55, 24, 13, 2), HUE.navy, { flat: true });
  pen.line(
    [
      [41, 62],
      [45, 62],
      [47, 57],
      [50, 66],
      [53, 60],
      [59, 62],
    ],
    pen.w * 0.8,
    "#7ef0a0",
  );
  pen.limb(
    [
      [50, 14],
      [50, 6],
    ],
    1.6,
    HUE.grey,
  );
  pen.form(ellipse(50, 6, 4), HUE.red);
  for (const x of [25, 70]) pen.form(rrect(x, 25, 5, 12, 2), HUE.teal);
  pen.form(rrect(29, 14, 42, 34, 10), tin);
  face(pen, 50, 27, 15, mood);
};

export const ghost: Figure = (pen, { mood, color }) => {
  const sheet = smooth(
    [
      [20, 88],
      [21, 45],
      [30, 17],
      [50, 8],
      [70, 17],
      [79, 45],
      [82, 90],
      [72, 82],
      [63, 93],
      [50, 83],
      [38, 94],
      [29, 83],
    ],
    true,
    8,
  );
  pen.form(sheet, color ?? "#e9f1fb");
  for (const d of [-1, 1])
    pen.form(
      smooth([
        [50 + 28 * d, 50],
        [50 + 41 * d, 46],
        [50 + 44 * d, 54],
        [50 + 30 * d, 62],
      ]),
      "#e9f1fb",
    );
  face(pen, 50, 36, 17, mood);
  // Kevin still wears his badge.
  pen.line(
    [
      [36, 55],
      [50, 68],
      [64, 55],
    ],
    pen.w * 0.8,
    HUE.blue,
  );
  pen.form(rrect(39, 65, 22, 14, 2), PAPER_WHITE);
  pen.text("KEVIN", 50, 74.5, 6.5, { width: 19 });
};

export const skeleton: Figure = (pen, { mood }) => {
  const bone = "#f0ead8";
  pen.form(rrect(8, 22, 8, 66, 3), HUE.brown);
  pen.form(rrect(10, 68, 46, 6, 2), HUE.brown);
  pen.limb(
    [
      [14, 74],
      [14, 95],
    ],
    3,
    HUE.brown,
  );
  pen.limb(
    [
      [52, 74],
      [52, 95],
    ],
    3,
    HUE.brown,
  );
  pen.limb(
    [
      [30, 66],
      [52, 66],
      [52, 92],
      [60, 92],
    ],
    3,
    bone,
  );
  pen.limb(
    [
      [30, 45],
      [30, 67],
    ],
    3,
    bone,
  );
  for (const y of [49, 55, 61])
    pen.limb(
      [
        [21, y + 1],
        [30, y - 2],
        [39, y + 1],
      ],
      1.8,
      bone,
    );
  pen.form(ellipse(31, 28, 15, 15), bone);
  pen.form(rrect(23, 36, 17, 9, 3), bone);
  if (mood === "happy")
    for (const x of [27, 31, 35])
      pen.line(
        [
          [x, 38],
          [x, 44],
        ],
        pen.w * 0.6,
      );
  for (const x of [25, 37]) pen.dot(x, 27, 4.4);
  pen.dot(31, 34, 1.6);
  pen.line(
    [
      [23, 40],
      [40, 40],
    ],
    pen.w * 0.7,
  );
  pen.form(rrect(56, 62, 42, 5, 1.5), HUE.tan);
  pen.limb(
    [
      [92, 67],
      [92, 95],
    ],
    3,
    HUE.tan,
  );
  pen.limb(
    [
      [31, 47],
      [48, 56],
      [66, 60],
    ],
    2.6,
    bone,
  );
  mugShape(pen, 80, 56, 8, HUE.green);
  // Cobwebs tell how long the reply has taken.
  for (const r of [5, 10, 15]) pen.line(ellipse(98, 4, r, r, 0.25, 0.5), 0.5, "#8b8794");
  for (const a of [0.27, 0.37, 0.48])
    pen.line(
      [
        [98, 4],
        [98 + 18 * Math.cos(a * 6.283), 4 + 18 * Math.sin(a * 6.283)],
      ],
      0.5,
      "#8b8794",
    );
};
