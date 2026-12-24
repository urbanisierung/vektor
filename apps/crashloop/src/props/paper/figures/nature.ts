/** Weather, landscapes and the things that go with them. */
import { face } from "./face";
import { ellipse, HUE, PAPER_WHITE, type Pt, rrect, smooth } from "./ink";
import type { Figure } from "./mascot";

export const umbrella: Figure = (pen, { color }) => {
  pen.limb(
    [
      [50, 46],
      [50, 86],
      [45, 93],
      [38, 88],
    ],
    3,
    HUE.brown,
  );
  pen.form(
    [
      ...ellipse(50, 50, 46, 40, 0.5, 1),
      ...smooth(
        [
          [96, 50],
          [81, 44],
          [66, 50],
          [50, 44],
          [34, 50],
          [19, 44],
          [4, 50],
        ],
        false,
      ),
    ],
    color ?? HUE.violet,
  );
  for (const x of [28, 72])
    pen.line(
      smooth(
        [
          [50, 10],
          [x, 24],
          [x + (x < 50 ? -6 : 6), 47],
        ],
        false,
      ),
      pen.w * 0.7,
    );
  pen.limb(
    [
      [50, 10],
      [50, 3],
    ],
    2,
  );
};

export const bucket: Figure = (pen, { color }) => {
  pen.line(ellipse(50, 34, 34, 28, 0.5, 1), pen.w * 1.6);
  pen.form(
    [
      [16, 34],
      [84, 34],
      [74, 92],
      [26, 92],
    ],
    color ?? HUE.steel,
  );
  pen.form(ellipse(50, 34, 34, 8), "#63b7ee");
  for (const x of [38, 63])
    pen.form(
      smooth([
        [x, 2],
        [x + 5, 12],
        [x, 16],
        [x - 5, 12],
      ]),
      "#63b7ee",
    );
  pen.line(
    [
      [20, 56],
      [80, 56],
    ],
    pen.w * 0.7,
  );
  pen.text("LOGS", 50, 76, 13);
};

export const sun: Figure = (pen, { mood }) => {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const at = (r: number, d: number): Pt => [50 + Math.cos(a + d) * r, 50 + Math.sin(a + d) * r];
    pen.form([at(33, -0.2), at(48, 0), at(33, 0.2)], HUE.orange);
  }
  pen.form(ellipse(50, 50, 30), HUE.yellow);
  face(pen, 50, 43, 18, mood);
};

export const moon: Figure = (pen, { mood }) => {
  pen.form(
    smooth([
      [62, 6],
      [34, 14],
      [16, 38],
      [18, 66],
      [36, 86],
      [62, 94],
      [88, 82],
      [62, 76],
      [48, 60],
      [46, 40],
      [52, 22],
    ]),
    "#f6e7a6",
  );
  face(pen, 31, 46, 13, mood === "happy" ? "sleeping" : mood);
  for (const [x, y] of [
    [76, 20],
    [88, 46],
    [70, 52],
  ] as const)
    pen.text("+", x, y, 14, { color: "#d9a62e" });
};

export const volcano: Figure = (pen) => {
  for (const [x, y, r] of [
    [40, 20, 11],
    [62, 13, 13],
    [52, 27, 10],
  ] as const)
    pen.form(ellipse(x, y, r), "#a9a4ae");
  pen.form(
    [
      [2, 96],
      [34, 40],
      [66, 40],
      [98, 96],
    ],
    "#7b5a48",
  );
  pen.form(
    smooth([
      [34, 40],
      [50, 34],
      [66, 40],
      [62, 50],
      [58, 66],
      [53, 50],
      [46, 58],
      [42, 74],
      [38, 52],
    ]),
    HUE.orange,
  );
  for (const [x, y] of [
    [24, 30],
    [78, 34],
    [84, 18],
  ] as const)
    pen.form(ellipse(x, y, 4), HUE.red);
  face(pen, 56, 76, 14, "angry");
};

export const rug: Figure = (pen) => {
  for (const [x, y] of [
    [16, 80],
    [88, 82],
  ] as const)
    pen.form(rrect(x - 5, y - 6, 11, 13, 1), PAPER_WHITE);
  pen.form(
    smooth([
      [8, 86],
      [24, 78],
      [36, 56],
      [52, 50],
      [66, 58],
      [76, 78],
      [92, 86],
      [50, 93],
    ]),
    "#b5485a",
  );
  pen.line(
    smooth(
      [
        [20, 86],
        [38, 66],
        [52, 60],
        [66, 68],
        [80, 85],
      ],
      false,
    ),
    pen.w * 1.4,
    HUE.cream,
  );
  for (let x = 6; x < 14; x += 3)
    pen.line(
      [
        [x, 86],
        [x - 5, 90],
      ],
      pen.w * 0.7,
    );
  pen.text("TECH DEBT", 50, 40, 11);
  pen.line(
    [
      [50, 43],
      [50, 49],
    ],
    pen.w,
  );
};

export const path: Figure = (pen) => {
  pen.form(
    [
      [0, 40],
      [100, 40],
      [100, 100],
      [0, 100],
    ],
    HUE.green,
    { flat: true },
  );
  pen.form(
    smooth(
      [
        [38, 100],
        [42, 72],
        [20, 56],
        [4, 46],
        [14, 42],
        [36, 52],
        [50, 62],
        [64, 52],
        [86, 42],
        [96, 46],
        [80, 58],
        [58, 72],
        [62, 100],
      ],
      true,
      6,
    ),
    "#e3c590",
    { flat: true },
  );
  pen.limb(
    [
      [50, 64],
      [50, 22],
    ],
    3,
    HUE.brown,
  );
  pen.form(
    [
      [50, 14],
      [20, 16],
      [13, 22],
      [20, 28],
      [50, 28],
    ],
    PAPER_WHITE,
  );
  pen.form(
    [
      [50, 30],
      [80, 31],
      [87, 37],
      [80, 43],
      [50, 43],
    ],
    PAPER_WHITE,
  );
  pen.text("EASY", 33, 25.5, 9);
  pen.text("RIGHT", 66, 40.5, 9, { width: 28 });
};

export const brain: Figure = (pen, { pose, color }) => {
  const level = pose === "glow" ? 3 : 1;
  if (level > 1)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      pen.line(
        [
          [50 + Math.cos(a) * 41, 50 + Math.sin(a) * 38],
          [50 + Math.cos(a) * 49, 50 + Math.sin(a) * 48],
        ],
        pen.w * 1.3,
        HUE.orange,
      );
    }
  pen.form(
    smooth([
      [20, 62],
      [12, 48],
      [20, 34],
      [30, 20],
      [46, 18],
      [56, 14],
      [72, 22],
      [84, 34],
      [88, 50],
      [80, 66],
      [66, 70],
      [62, 82],
      [52, 80],
      [50, 70],
      [34, 74],
    ]),
    color ?? HUE.pink,
  );
  for (const p of [
    [
      [28, 32],
      [40, 36],
      [38, 46],
      [48, 50],
    ],
    [
      [50, 22],
      [52, 34],
      [64, 32],
      [68, 42],
    ],
    [
      [22, 52],
      [34, 58],
      [42, 66],
    ],
    [
      [58, 56],
      [70, 52],
      [78, 58],
    ],
  ] as Pt[][])
    pen.line(smooth(p, false), pen.w * 0.9);
  face(pen, 50, 48, 17, level > 1 ? "sunglasses" : "calm");
};
