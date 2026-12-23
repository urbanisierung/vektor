/** The slow, the rare and the large. */
import { face } from "./face";
import { ellipse, HUE, INK, PAPER_WHITE, type Pt, rrect, smooth } from "./ink";
import type { Figure } from "./mascot";

export const snail: Figure = (pen, { mood }) => {
  pen.form(
    smooth([
      [8, 92],
      [14, 70],
      [16, 50],
      [30, 50],
      [34, 74],
      [60, 80],
      [96, 90],
      [90, 95],
      [20, 95],
    ]),
    "#a9cf7a",
  );
  for (const x of [17, 31]) {
    pen.limb(
      [
        [x + (x < 20 ? 3 : -3), 52],
        [x, 30],
      ],
      2.6,
      "#a9cf7a",
    );
    pen.form(ellipse(x, 28, 5), PAPER_WHITE);
    pen.dot(x, 29, 2);
  }
  face(pen, 23, 61, 9, mood);
  pen.form(ellipse(63, 56, 28, 28), HUE.tan);
  pen.line(
    Array.from({ length: 70 }, (_, i): Pt => {
      const [a, r] = [i * 0.2, 23 - i * 0.3];
      return [63 + Math.cos(a) * r, 56 + Math.sin(a) * r];
    }),
    pen.w,
  );
  pen.text("ETA: Q3", 63, 16, 9);
};

export const sloth: Figure = (pen, { mood }) => {
  const fur = "#a58a70";
  pen.limb(
    [
      [0, 16],
      [100, 10],
    ],
    7,
    HUE.brown,
  );
  for (const d of [-1, 1]) {
    pen.limb(
      [
        [50 + 18 * d, 62],
        [50 + 32 * d, 40],
        [50 + 28 * d, 15],
      ],
      9,
      fur,
    );
    for (const k of [-3, 0, 3]) pen.line(ellipse(50 + 28 * d + k, 13, 2.4, 4, 0.5, 1), pen.w * 0.8);
  }
  pen.form(ellipse(50, 74, 24, 21), fur);
  pen.form(ellipse(50, 46, 24, 21), fur);
  pen.form(ellipse(50, 48, 18, 15), HUE.cream, { flat: true, w: pen.w * 0.6 });
  for (const d of [-1, 1])
    pen.form(
      smooth([
        [50 + 3 * d, 40],
        [50 + 17 * d, 43],
        [50 + 19 * d, 52],
        [50 + 8 * d, 49],
      ]),
      "#6b5444",
      { flat: true, w: 0.5 },
    );
  face(pen, 50, 46, 16, mood === "happy" ? "calm" : mood);
  pen.dot(50, 53, 3);
};

export const unicorn: Figure = (pen, { mood, color }) => {
  const coat = color ?? HUE.white;
  const mane = [HUE.pink, HUE.violet, HUE.teal];
  mane.forEach((m, i) =>
    pen.limb(
      [
        [76, 62],
        [92 - i * 3, 56 + i * 5],
        [88 - i * 3, 84 + i * 3],
      ],
      4.5,
      m,
    ),
  );
  for (const x of [36, 47, 64, 75]) {
    pen.limb(
      [
        [x, 70],
        [x, 92],
      ],
      5.5,
      coat,
    );
    pen.form(rrect(x - 4, 90, 8, 6, 2), HUE.violet);
  }
  pen.form(ellipse(56, 66, 26, 16), coat);
  pen.form(
    smooth([
      [28, 36],
      [44, 34],
      [52, 58],
      [36, 66],
    ]),
    coat,
  );
  mane.forEach((m, i) =>
    pen.limb(
      [
        [36, 17 + i * 2],
        [50 + i * 4, 26 + i * 4],
        [48 + i * 4, 48 + i * 5],
      ],
      4.5,
      m,
    ),
  );
  pen.form(
    smooth([
      [24, 16],
      [40, 18],
      [46, 34],
      [34, 44],
      [12, 48],
      [8, 36],
      [20, 28],
    ]),
    coat,
  );
  pen.form(
    [
      [22, 19],
      [14, 0],
      [31, 16],
    ],
    HUE.yellow,
  );
  for (const k of [0.35, 0.65])
    pen.line(
      [
        [22 - 8 * k, 19 - 19 * k],
        [31 - 17 * k, 16 - 16 * k],
      ],
      pen.w * 0.7,
    );
  pen.form(
    [
      [36, 19],
      [44, 7],
      [44, 24],
    ],
    coat,
  );
  face(pen, 28, 29, 11, mood, -0.6);
  pen.dot(13, 40, 1.5);
};

export const dinosaur: Figure = (pen, { mood, color }) => {
  const hide = color ?? HUE.green;
  for (const [x, y] of [
    [57, 30],
    [65, 44],
    [72, 56],
    [82, 66],
  ] as const)
    pen.form(
      [
        [x - 4, y],
        [x + 9, y - 8],
        [x + 6, y + 9],
      ],
      HUE.orange,
    );
  for (const x of [40, 62]) {
    pen.limb(
      [
        [x, 74],
        [x, 90],
      ],
      11,
      hide,
    );
    pen.form(rrect(x - 11, 87, 17, 9, 4), hide);
  }
  pen.form(
    smooth([
      [20, 14],
      [44, 6],
      [60, 22],
      [66, 50],
      [84, 70],
      [99, 74],
      [80, 82],
      [52, 84],
      [34, 72],
      [34, 46],
      [30, 40],
      [6, 38],
      [5, 22],
    ]),
    hide,
  );
  pen.form(
    smooth([
      [36, 48],
      [52, 56],
      [54, 76],
      [42, 76],
    ]),
    HUE.cream,
    { flat: true, w: pen.w * 0.5 },
  );
  face(pen, 34, 19, 12, mood, -0.6);
  pen.line(
    smooth(
      [
        [7, 34],
        [20, 35],
        [34, 33],
      ],
      false,
    ),
    pen.w,
  );
  for (const x of [11, 18, 25])
    pen.form(
      [
        [x - 2.5, 34.5],
        [x + 2.5, 34.5],
        [x, 40],
      ],
      PAPER_WHITE,
      { flat: true, w: 0.7 },
    );
  pen.limb(
    [
      [38, 54],
      [24, 58],
      [22, 52],
    ],
    4,
    hide,
  );
  pen.dot(10, 26, 1.4, INK);
};

export const elephant: Figure = (pen, { mood }) => {
  const hide = "#9aa6bb";
  // The room: walls too tight for him.
  pen.form(
    [
      [1, 2],
      [99, 2],
      [99, 98],
      [1, 98],
    ],
    "#f3dfae",
    { flat: true },
  );
  pen.line([
    [1, 84],
    [99, 84],
  ]);
  pen.form(rrect(76, 8, 17, 14, 1), HUE.brown);
  pen.form(rrect(78.5, 10.5, 12, 9, 0.5), "#bfe3f2", { flat: true, w: 0.7 });
  for (const x of [30, 46, 66, 80]) pen.form(rrect(x - 6, 66, 13, 27, 4), hide);
  pen.form(ellipse(58, 56, 34, 27), hide);
  pen.limb(
    [
      [91, 52],
      [96, 68],
    ],
    2,
    hide,
  );
  pen.form(ellipse(32, 40, 21, 22), hide);
  for (const d of [-1, 1])
    pen.form(
      smooth([
        [32 + 15 * d, 24],
        [32 + 30 * d, 24],
        [32 + 29 * d, 52],
        [32 + 17 * d, 54],
      ]),
      "#8793aa",
    );
  face(pen, 32, 34, 14, mood === "happy" ? "worried" : mood);
  pen.limb(
    [
      [32, 46],
      [30, 66],
      [20, 76],
      [13, 68],
    ],
    8,
    hide,
  );
  for (const d of [-1, 1])
    pen.form(
      [
        [32 + 7 * d, 52],
        [32 + 13 * d, 62],
        [32 + 11 * d, 50],
      ],
      PAPER_WHITE,
      { flat: true },
    );
  pen.dot(8, 8, 1, HUE.dark);
};
