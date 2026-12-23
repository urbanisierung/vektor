/** Everything with four legs, wings, fins, a shell or a horn. */
import { face } from "./face";
import { ellipse, HUE, PAPER_WHITE, type Pt, rrect, smooth } from "./ink";
import type { Figure } from "./mascot";

const ears = (x: number, y: number, s: number, d: number): Pt[] => [
  [x + d * s * 0.35, y + s * 0.25],
  [x + d * s * 0.95, y - s * 0.6],
  [x + d * s, y + s * 0.7],
];

export const cat: Figure = (pen, { mood, pose, color }) => {
  const fur = color ?? HUE.orange;
  const lying = pose === "keyboard";
  if (lying) {
    pen.form(rrect(4, 76, 92, 19, 4), HUE.steel);
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 9; i++)
        pen.form(rrect(8 + i * 9.6 + row * 2, 79 + row * 7, 7, 5.5, 1), PAPER_WHITE, {
          flat: true,
          w: 0.7,
        });
    pen.limb(
      [
        [76, 68],
        [92, 62],
        [93, 44],
        [86, 38],
      ],
      7,
      fur,
    );
    pen.form(
      smooth([
        [24, 62],
        [44, 48],
        [72, 52],
        [84, 70],
        [74, 80],
        [30, 80],
      ]),
      fur,
    );
    for (const x of [28, 46]) pen.form(ellipse(x, 79, 8, 5), PAPER_WHITE);
    pen.text("kkkkkkkkkk", 50, 10, 9, { width: 80, font: "monospace" });
  } else {
    pen.limb(
      [
        [66, 88],
        [86, 90],
        [90, 72],
        [83, 64],
      ],
      7,
      fur,
    );
    pen.form(
      smooth([
        [50, 44],
        [68, 58],
        [74, 84],
        [66, 95],
        [34, 95],
        [26, 84],
        [32, 58],
      ]),
      fur,
    );
    pen.form(ellipse(50, 74, 13, 17), PAPER_WHITE, { flat: true, w: pen.w * 0.5 });
    for (const x of [41, 59]) {
      pen.form(ellipse(x, 93, 7, 4.5), PAPER_WHITE);
      pen.line(
        [
          [x, 91],
          [x, 96],
        ],
        pen.w * 0.6,
      );
    }
  }
  const [hx, hy] = lying ? [34, 50] : [50, 34];
  for (const d of [-1, 1]) pen.form(ears(hx + d * 10, hy - 17, 12, d), fur);
  pen.form(
    smooth([
      [hx, hy - 21],
      [hx + 19, hy - 13],
      [hx + 24, hy + 7],
      [hx + 14, hy + 18],
      [hx, hy + 20],
      [hx - 14, hy + 18],
      [hx - 24, hy + 7],
      [hx - 19, hy - 13],
    ]),
    fur,
  );
  for (const x of [-6, 0, 6])
    pen.line(
      [
        [hx + x, hy - 20],
        [hx + x * 0.7, hy - 14],
      ],
      pen.w,
    );
  pen.form(ellipse(hx, hy + 11, 11, 7.5), PAPER_WHITE, { flat: true, w: pen.w * 0.4 });
  const look = pose === "stare" ? "neutral" : mood === "happy" ? "smug" : mood;
  face(pen, hx, hy - 3, 15, pose === "stare" ? "surprised" : look);
  pen.form(
    [
      [hx - 3, hy + 6],
      [hx + 3, hy + 6],
      [hx, hy + 9],
    ],
    HUE.pink,
    { flat: true, w: 0.8 },
  );
  for (const d of [-1, 1])
    for (const k of [-3, 2])
      pen.line(
        [
          [hx + d * 13, hy + 10 + k * 0.4],
          [hx + d * 31, hy + 9 + k * 1.6],
        ],
        0.6,
      );
};

export const dog: Figure = (pen, { mood, pose, color }) => {
  const fur = color ?? HUE.tan;
  pen.limb(
    [
      [68, 84],
      [84, 76],
      [87, 62],
    ],
    6,
    fur,
  );
  pen.form(
    smooth([
      [50, 46],
      [70, 60],
      [74, 90],
      [62, 95],
      [38, 95],
      [26, 90],
      [30, 60],
    ]),
    fur,
  );
  pen.form(ellipse(50, 74, 12, 15), HUE.cream, { flat: true, w: pen.w * 0.5 });
  for (const x of [40, 60]) pen.form(ellipse(x, 93, 7.5, 5), HUE.cream);
  pen.form(ellipse(50, 33, 24, 23), fur);
  for (const d of [-1, 1])
    pen.form(
      smooth([
        [50 + 17 * d, 14],
        [50 + 33 * d, 20],
        [50 + 33 * d, 46],
        [50 + 24 * d, 47],
        [50 + 21 * d, 27],
      ]),
      "#7a4d30",
    );
  pen.form(ellipse(50, 42, 14, 10), HUE.cream, { w: pen.w * 0.7 });
  face(pen, 50, 27, 14, mood);
  pen.form(ellipse(50, 37, 5, 3.6), "#2b2430", { flat: true });
  pen.form(rrect(34, 53, 32, 5, 2), HUE.red);
  pen.form(ellipse(50, 61, 4, 4), HUE.yellow);
  // The dog of the famous calm: hat and mug come with the mood.
  if (mood === "calm") {
    pen.form(
      smooth([
        [36, 14],
        [38, 3],
        [62, 3],
        [64, 14],
      ]),
      "#6c5a48",
    );
    pen.form(ellipse(50, 14, 23, 4), "#6c5a48");
  }
  if (pose === "hold" || mood === "calm") pen.form(rrect(70, 66, 12, 14, 2), HUE.blue);
};

export const duck: Figure = (pen, { mood, color }) => {
  const down = color ?? HUE.yellow;
  for (const x of [42, 60]) {
    pen.limb(
      [
        [x, 80],
        [x, 92],
      ],
      3,
      HUE.orange,
    );
    pen.form(
      [
        [x - 3, 90],
        [x + 12, 96],
        [x - 8, 96],
      ],
      HUE.orange,
    );
  }
  pen.form(
    smooth([
      [16, 56],
      [34, 52],
      [56, 48],
      [80, 52],
      [96, 40],
      [90, 68],
      [74, 82],
      [42, 83],
      [22, 74],
    ]),
    down,
  );
  pen.form(
    smooth([
      [44, 62],
      [68, 58],
      [82, 62],
      [68, 74],
      [50, 73],
    ]),
    down,
  );
  pen.form(ellipse(36, 34, 22, 21), down);
  face(pen, 37, 28, 13, mood, -0.8);
  pen.form(
    smooth([
      [28, 37],
      [16, 36],
      [2, 42],
      [15, 48],
      [30, 46],
    ]),
    HUE.orange,
  );
  pen.line(
    [
      [6, 43],
      [26, 42],
    ],
    pen.w * 0.7,
  );
};

export const penguin: Figure = (pen, { mood, pose }) => {
  for (const x of [38, 62]) pen.form(ellipse(x, 93, 9, 4), HUE.orange);
  const up = pose === "cheer" || mood === "panicking";
  for (const d of [-1, 1])
    pen.form(
      smooth([
        [50 + 22 * d, 46],
        [50 + 40 * d, up ? 30 : 62],
        [50 + 37 * d, up ? 46 : 74],
        [50 + 24 * d, 64],
      ]),
      "#35415c",
    );
  pen.form(
    smooth([
      [50, 8],
      [72, 20],
      [78, 60],
      [70, 90],
      [50, 94],
      [30, 90],
      [22, 60],
      [28, 20],
    ]),
    "#35415c",
  );
  pen.form(
    smooth([
      [50, 26],
      [62, 20],
      [68, 34],
      [66, 46],
      [70, 70],
      [62, 87],
      [38, 87],
      [30, 70],
      [34, 46],
      [32, 34],
      [38, 20],
    ]),
    PAPER_WHITE,
  );
  face(pen, 50, 34, 14, mood);
  pen.form(
    [
      [43, 40],
      [57, 40],
      [50, 49],
    ],
    HUE.orange,
  );
};

export const fish: Figure = (pen, { mood, color }) => {
  const scale = color ?? HUE.orange;
  pen.form(
    smooth([
      [70, 52],
      [95, 30],
      [90, 52],
      [96, 74],
    ]),
    scale,
  );
  pen.form(
    smooth([
      [36, 30],
      [56, 16],
      [62, 34],
    ]),
    scale,
  );
  pen.form(
    smooth([
      [8, 52],
      [24, 32],
      [52, 28],
      [78, 50],
      [52, 74],
      [24, 72],
    ]),
    scale,
  );
  face(pen, 35, 45, 15, mood, -0.6);
  for (const x of [55, 63]) pen.line(ellipse(x - 8, 52, 9, 12, 0.88, 1.12), pen.w * 0.8);
  for (const [x, y, r] of [
    [10, 26, 4],
    [16, 13, 6],
    [6, 8, 3],
  ] as const)
    pen.line(ellipse(x, y, r), pen.w * 0.7, "#4a7fc4", true);
};
