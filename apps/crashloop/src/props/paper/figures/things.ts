/** Metaphors: everything a meeting has ever been explained with. */
import { face, hand } from "./face";
import { ellipse, HUE, INK, PAPER_WHITE, type Pt, rrect, smooth } from "./ink";
import type { Figure } from "./mascot";
import { flame } from "./tech";

export const rocket: Figure = (pen, { mood, color }) => {
  flame(pen, 50, 72, 22, -28);
  for (const d of [-1, 1])
    pen.form(
      smooth([
        [50 + 15 * d, 48],
        [50 + 32 * d, 66],
        [50 + 30 * d, 82],
        [50 + 14 * d, 68],
      ]),
      color ?? HUE.red,
    );
  pen.form(
    smooth([
      [50, 2],
      [66, 20],
      [69, 46],
      [62, 73],
      [50, 75],
      [38, 73],
      [31, 46],
      [34, 20],
    ]),
    HUE.white,
  );
  pen.form(
    smooth([
      [50, 2],
      [62, 13],
      [50, 17],
      [38, 13],
    ]),
    color ?? HUE.red,
  );
  pen.form(ellipse(50, 37, 15), "#bfe3f2");
  face(pen, 50, 34, 12, mood);
};

export const wheel: Figure = (pen, { color }) => {
  const tone = color ?? "#3a6bd1";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
    pen.limb(
      [
        [50, 50],
        [50 + Math.cos(a) * 46, 50 + Math.sin(a) * 46],
      ],
      5,
      tone,
    );
  }
  pen.line(ellipse(50, 50, 32), 9.5, INK, true);
  pen.line(ellipse(50, 50, 32), 6.5, tone, true);
  pen.form(ellipse(50, 50, 13), tone);
};

export const ship: Figure = (pen, { mood, color }) => {
  [HUE.red, HUE.yellow, HUE.teal, HUE.violet, HUE.orange].forEach((tone, i) => {
    const [x, y] = i < 3 ? [18 + i * 17, 43] : [27 + (i - 3) * 17, 28];
    pen.form(rrect(x, y, 16, 15, 1), tone);
  });
  pen.form(rrect(72, 30, 14, 30, 2), PAPER_WHITE);
  for (const y of [36, 44]) pen.form(rrect(75, y, 8, 4, 1), "#bfe3f2", { flat: true, w: 0.7 });
  pen.form(
    [
      [4, 58],
      [96, 58],
      [84, 84],
      [18, 84],
    ],
    color ?? "#3d4a70",
  );
  face(pen, 48, 66, 13, mood);
  pen.form(
    smooth([
      [-2, 84],
      [12, 79],
      [26, 85],
      [42, 79],
      [58, 85],
      [74, 79],
      [88, 85],
      [102, 80],
      [102, 98],
      [-2, 98],
    ]),
    "#5aa9d8",
  );
};

export const iceberg: Figure = (pen) => {
  pen.form(
    [
      [0, 34],
      [100, 34],
      [100, 100],
      [0, 100],
    ],
    "#4f9bd0",
    { flat: true },
  );
  pen.form(
    [
      [25, 36],
      [80, 36],
      [94, 62],
      [80, 90],
      [52, 98],
      [24, 88],
      [8, 66],
    ],
    "#b8def2",
  );
  pen.form(
    [
      [32, 34],
      [46, 12],
      [52, 18],
      [58, 9],
      [72, 34],
    ],
    PAPER_WHITE,
  );
  pen.line(
    smooth(
      [
        [0, 35],
        [15, 33],
        [30, 36],
        [70, 33],
        [85, 36],
        [100, 34],
      ],
      false,
    ),
    pen.w,
  );
  pen.text("the bug", 52, 30, 6);
  pen.text("the root", 51, 60, 10);
  pen.text("cause", 51, 72, 10);
};

export const treeSwing: Figure = (pen) => {
  pen.form(rrect(20, 36, 13, 60, 3), HUE.brown);
  for (const [x, y, r] of [
    [26, 30, 24],
    [46, 22, 20],
    [66, 30, 14],
  ] as const)
    pen.form(ellipse(x, y, r, r * 0.85), HUE.green);
  pen.limb(
    [
      [30, 44],
      [70, 38],
    ],
    5,
    HUE.brown,
  );
  // Delivered as specified: the seat on one rope, through the trunk.
  pen.line(
    [
      [62, 39],
      [62, 72],
    ],
    pen.w,
  );
  pen.line(
    [
      [68, 39],
      [30, 75],
    ],
    pen.w,
  );
  pen.form(
    [
      [24, 74],
      [66, 70],
      [67, 76],
      [25, 80],
    ],
    HUE.tan,
  );
  pen.line([
    [2, 96],
    [98, 96],
  ]);
};

export const bridge: Figure = (pen) => {
  pen.form(
    [
      [0, 82],
      [100, 82],
      [100, 100],
      [0, 100],
    ],
    "#5aa9d8",
    { flat: true },
  );
  for (const x of [0, 80]) pen.form(rrect(x, 58, 20, 38, 1), "#8d7b6a");
  pen.form(rrect(0, 50, 58, 9, 1), HUE.tan);
  pen.line(
    smooth(
      [
        [2, 50],
        [20, 24],
        [56, 50],
      ],
      false,
    ),
    pen.w,
  );
  for (const x of [12, 24, 38])
    pen.line(
      [
        [x, x < 20 ? 31 : x < 30 ? 27 : 36],
        [x, 50],
      ],
      pen.w * 0.7,
    );
  pen.line(
    [
      [58, 52],
      [63, 55],
      [59, 57],
      [66, 62],
    ],
    pen.w,
  );
  pen.text("MVP", 90, 49, 9);
  pen.form(rrect(62, 70, 9, 4, 1), HUE.tan);
};

export const domino: Figure = (pen) => {
  [0, 0.04, 0.14, 0.28, 0.42].forEach((tilt, i) => {
    const [x, h] = [8 + i * 19, 34 + i * 8];
    pen.c.save();
    pen.c.translate(x + 10, 92);
    pen.c.rotate(tilt * 1.4);
    pen.form(rrect(-10, -h, 11, h, 2), HUE.white);
    for (const y of [0.25, 0.75]) pen.dot(-4.5, -h * y, 2);
    pen.c.restore();
  });
  pen.line([
    [2, 93],
    [98, 93],
  ]);
  hand(pen, 4, 70, 6, HUE.skin, 0.02);
};

export const pyramid: Figure = (pen) => {
  [HUE.red, HUE.orange, HUE.yellow, HUE.green, HUE.blue].forEach((tone, i) => {
    const [top, bottom] = [6 + i * 18, 24 + i * 18];
    const slope = 0.52;
    pen.form(
      [
        [50 - (top - 6) * slope, top],
        [50 + (top - 6) * slope, top],
        [50 + (bottom - 6) * slope, bottom],
        [50 - (bottom - 6) * slope, bottom],
      ],
      tone,
    );
  });
  ["ego", "slides", "meetings", "YAML", "coffee"].forEach((t, i) =>
    pen.text(t, 50, 21 + i * 18, 7.5, { width: 12 + i * 18 }),
  );
};

export const houseOfCards: Figure = (pen) => {
  const card = (a: Pt, b: Pt) => {
    pen.limb([a, b], 4, PAPER_WHITE);
    pen.dot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1.4, HUE.red);
  };
  for (const [y, xs] of [
    [96, [14, 40, 66]],
    [66, [27, 53]],
    [36, [40]],
  ] as const)
    for (const x of xs) {
      card([x, y], [x + 10, y - 26]);
      card([x + 20, y], [x + 10, y - 26]);
      if (x + 26 < Math.max(...xs) + 10) card([x + 10, y - 29], [x + 36, y - 29]);
    }
  pen.text("legacy", 50, 9, 8);
};

export const ladder: Figure = (pen, { color }) => {
  for (const x of [32, 68])
    pen.limb(
      [
        [x + (x < 50 ? -6 : 6), 97],
        [x, 4],
      ],
      5,
      color ?? HUE.tan,
    );
  for (let y = 14; y < 92; y += 13)
    if (y !== 53)
      pen.limb(
        [
          [31 - y * 0.06, y],
          [69 + y * 0.06, y],
        ],
        3.6,
        HUE.tan,
      );
};

export const crane: Figure = (pen, { color }) => {
  const tone = color ?? HUE.yellow;
  pen.form(rrect(20, 16, 11, 78, 1), tone);
  for (let y = 24; y < 90; y += 14)
    pen.line(
      [
        [21, y],
        [30, y + 11],
        [21, y + 12],
      ],
      pen.w * 0.8,
    );
  pen.form(rrect(6, 12, 90, 8, 1), tone);
  pen.form(rrect(4, 20, 16, 12, 2), HUE.grey);
  pen.line(
    [
      [25, 2],
      [6, 12],
    ],
    pen.w,
  );
  pen.line(
    [
      [25, 2],
      [88, 12],
    ],
    pen.w,
  );
  pen.line(
    [
      [78, 20],
      [78, 50],
    ],
    pen.w,
  );
  pen.form(rrect(66, 50, 24, 20, 2), HUE.red);
  pen.text("PROD", 78, 63, 8, { color: PAPER_WHITE });
  pen.form(rrect(8, 92, 36, 6, 2), HUE.dark);
};

export const balloon: Figure = (pen, { mood, color }) => {
  pen.line(
    smooth(
      [
        [50, 68],
        [44, 78],
        [55, 87],
        [48, 99],
      ],
      false,
    ),
    pen.w * 0.8,
  );
  pen.form(ellipse(50, 36, 30, 33), color ?? HUE.red);
  pen.form(
    [
      [50, 68],
      [45, 74],
      [55, 74],
    ],
    color ?? HUE.red,
  );
  face(pen, 50, 32, 18, mood);
};

export const trophy: Figure = (pen, { color }) => {
  const gold = color ?? HUE.yellow;
  for (const d of [-1, 1])
    pen.limb(
      [
        [50 + 24 * d, 16],
        [50 + 40 * d, 18],
        [50 + 36 * d, 40],
        [50 + 16 * d, 46],
      ],
      4.5,
      gold,
    );
  pen.form(
    smooth(
      [
        [22, 8],
        [50, 6],
        [78, 8],
        [72, 40],
        [58, 56],
        [42, 56],
        [28, 40],
      ],
      true,
      6,
    ),
    gold,
  );
  pen.form(rrect(44, 54, 12, 20, 2), gold);
  pen.form(rrect(27, 74, 46, 22, 3), HUE.brown);
  pen.form(rrect(33, 79, 34, 11, 1), HUE.cream, { flat: true, w: 0.6 });
  pen.text("UPTIME", 50, 87.5, 8, { width: 30 });
  face(pen, 50, 24, 17, "happy");
};

export const medal: Figure = (pen, { color }) => {
  pen.form(
    [
      [24, 2],
      [42, 2],
      [58, 40],
      [42, 46],
    ],
    HUE.blue,
  );
  pen.form(
    [
      [76, 2],
      [58, 2],
      [42, 40],
      [58, 46],
    ],
    HUE.red,
  );
  pen.form(ellipse(50, 67, 29), color ?? HUE.yellow);
  pen.line(ellipse(50, 67, 22), pen.w * 0.7, INK, true);
  pen.text("1st", 50, 70, 21);
  pen.text("to reply-all", 50, 80, 6.5);
};

export const tombstone: Figure = (pen, { pose }) => {
  pen.form(
    smooth(
      [
        [22, 90],
        [22, 40],
        [28, 18],
        [50, 8],
        [72, 18],
        [78, 40],
        [78, 90],
        [50, 91],
      ],
      true,
      6,
    ),
    "#b3b4bd",
  );
  pen.text("R.I.P.", 50, 34, 16);
  pen.text(pose === "stand" ? "staging" : pose, 50, 52, 11, { width: 46 });
  pen.text("it worked", 50, 65, 8);
  pen.text("on my machine", 50, 75, 8, { width: 48 });
  pen.form(ellipse(50, 92, 44, 7), "#7a6248");
  for (const x of [12, 17, 84])
    pen.line(
      [
        [x, 91],
        [x - 2, 82],
      ],
      pen.w,
      "#4d8a45",
    );
};

export const crown: Figure = (pen, { color }) => {
  const gold = color ?? HUE.yellow;
  pen.form(
    [
      [10, 80],
      [6, 26],
      [29, 48],
      [50, 14],
      [71, 48],
      [94, 26],
      [90, 80],
    ],
    gold,
  );
  pen.form(rrect(10, 70, 80, 16, 3), gold);
  for (const [x, y] of [
    [6, 24],
    [50, 12],
    [94, 24],
  ] as const)
    pen.form(ellipse(x, y, 5.5), HUE.red);
  for (const x of [28, 50, 72]) pen.form(ellipse(x, 78, 5), x === 50 ? HUE.teal : HUE.red);
};

export const magnet: Figure = (pen, { color }) => {
  const arc: Pt[] = [
    [24, 20],
    [24, 56],
    [32, 74],
    [50, 80],
    [68, 74],
    [76, 56],
    [76, 20],
  ];
  pen.limb(arc, 22, color ?? HUE.red);
  for (const x of [13, 65]) pen.form(rrect(x, 8, 22, 18, 1), HUE.steel);
  for (const [x, d] of [
    [24, -1],
    [76, 1],
  ] as const)
    for (const k of [-1, 0, 1])
      pen.line(
        [
          [x + k * 7, 5],
          [x + k * 9 + d, 0],
        ],
        pen.w,
      );
};
