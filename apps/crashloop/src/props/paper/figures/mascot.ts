/** The mascot of Hyperloaf, its bread and the donut. */
import { face, hand, type Mood } from "./face";
import { ellipse, HUE, INK, type Pen, type Pt, rrect, smooth } from "./ink";

export interface Look {
  mood: Mood;
  pose: string;
  color?: string | undefined;
}
export type Figure = (pen: Pen, look: Look) => void;

/** A slice with a domed top, `w` wide. */
function slice(x: number, y: number, w: number, h: number): Pt[] {
  return smooth(
    [
      [x - w * 0.4, y + h],
      [x - w * 0.42, y + h * 0.42],
      [x - w * 0.52, y + h * 0.22],
      [x - w * 0.34, y + h * 0.01],
      [x, y - h * 0.02],
      [x + w * 0.34, y + h * 0.01],
      [x + w * 0.52, y + h * 0.22],
      [x + w * 0.42, y + h * 0.42],
      [x + w * 0.4, y + h],
      [x, y + h * 1.02],
    ],
    true,
    6,
  );
}

function shoe(pen: Pen, x: number, y: number, dir: number): void {
  pen.form(
    smooth([
      [x - 3 * dir, y - 4],
      [x + 3 * dir, y - 3.5],
      [x + 9 * dir, y - 1],
      [x + 8 * dir, y + 2.5],
      [x - 3 * dir, y + 2.5],
    ]),
    HUE.red,
  );
}

type Arm = readonly [elbow: Pt, hand: Pt, point?: number];
const ARMS: Record<string, readonly [Arm, Arm]> = {
  stand: [
    [
      [13, 66],
      [15, 76],
    ],
    [
      [87, 66],
      [85, 76],
    ],
  ],
  sit: [
    [
      [12, 66],
      [27, 73],
    ],
    [
      [89, 62],
      [79, 70],
    ],
  ],
  run: [
    [
      [8, 52],
      [12, 40],
    ],
    [
      [90, 68],
      [93, 56],
    ],
  ],
  point: [
    [
      [13, 66],
      [22, 72],
    ],
    [[88, 52], [91, 41], -0.08],
  ],
  shrug: [
    [
      [8, 66],
      [8, 50],
    ],
    [
      [92, 66],
      [92, 50],
    ],
  ],
  salute: [
    [
      [13, 66],
      [15, 77],
    ],
    [
      [97, 44],
      [78, 31],
    ],
  ],
  hold: [
    [
      [13, 66],
      [15, 76],
    ],
    [
      [91, 68],
      [86, 56],
    ],
  ],
  cheer: [
    [
      [7, 40],
      [13, 23],
    ],
    [
      [93, 40],
      [87, 23],
    ],
  ],
  facepalm: [
    [
      [13, 66],
      [15, 76],
    ],
    [
      [90, 71],
      [60, 51],
    ],
  ],
};

export function mugShape(pen: Pen, x: number, y: number, s: number, color: string): void {
  pen.limb(
    [
      [x + s * 0.4, y - s * 0.2],
      [x + s * 0.85, y - s * 0.15],
      [x + s * 0.8, y + s * 0.3],
      [x + s * 0.4, y + s * 0.35],
    ],
    s * 0.14,
    color,
  );
  pen.form(rrect(x - s / 2, y - s / 2, s, s * 1.1, s * 0.18), color);
  pen.form(ellipse(x, y - s / 2, s / 2, s * 0.14), "#5b3420", { flat: true, w: pen.w * 0.8 });
  for (const d of [-0.18, 0.2])
    pen.line(
      smooth(
        [
          [x + d * s, y - s * 0.75],
          [x + (d + 0.14) * s, y - s * 0.95],
          [x + (d - 0.02) * s, y - s * 1.2],
          [x + (d + 0.1) * s, y - s * 1.45],
        ],
        false,
      ),
      pen.w * 0.6,
      "#8b8794",
    );
}

export const toaster: Figure = (pen, { mood, pose, color }) => {
  const body = color ?? HUE.red;
  const sit = pose === "sit";
  const run = pose === "run";
  const arms = ARMS[pose] ?? ARMS["stand"]!;
  const lift = sit ? 2 : 0;
  // Legs behind the body.
  if (run) {
    pen.limb(
      [
        [37, 72],
        [24, 84],
        [10, 80],
      ],
      3.4,
    );
    shoe(pen, 10, 80, -1);
    pen.limb(
      [
        [62, 72],
        [76, 80],
        [74, 92],
      ],
      3.4,
    );
    shoe(pen, 74, 93, 1);
    for (const y of [40, 52, 64])
      pen.line(
        [
          [1, y],
          [11, y],
        ],
        pen.w * 0.8,
      );
  } else if (!sit) {
    for (const [x, dir] of [
      [38, -1],
      [62, 1],
    ] as const) {
      pen.limb(
        [
          [x, 72],
          [x + dir, 92],
        ],
        3.4,
      );
      shoe(pen, x + dir, 94, dir);
    }
  }
  // Toast popping out: higher when something is wrong.
  const pop = mood === "panicking" || mood === "surprised" ? 8 : mood === "sleeping" ? -5 : 0;
  for (const x of [38, 63]) {
    const top = 19 - pop + lift + (x > 50 ? 3 : 0);
    pen.form(slice(x, top, 21, 22), HUE.tan);
    pen.form(slice(x, top + 3.4, 15, 18), HUE.cream, { flat: true, w: pen.w * 0.5 });
  }
  const shell = smooth(
    [
      [19, 74],
      [17, 50],
      [23, 36],
      [36, 31],
      [64, 31],
      [77, 36],
      [83, 50],
      [81, 74],
      [72, 78],
      [28, 78],
    ].map(([x, y]) => [x!, y! + lift] as const),
    true,
    8,
  );
  pen.form(shell, body);
  // Slots, chrome foot and lever.
  for (const x of [38, 63])
    pen.form(rrect(x - 11, 32.6 + lift, 22, 3.6, 1.8), "#2a2430", { flat: true, w: pen.w * 0.7 });
  pen.form(rrect(22, 72 + lift, 56, 8, 3.5), HUE.steel);
  pen.limb(
    [
      [82, 50 + lift],
      [88, 50 + lift],
    ],
    2.4,
    HUE.steel,
  );
  pen.form(rrect(85, 46.5 + lift, 7, 7, 2.5), HUE.dark);
  pen.dot(31, 76 + lift, 1.7);
  pen.dot(38, 76 + lift, 1.7, HUE.green);
  face(pen, 49, 50 + lift, 17, mood, pose === "point" ? 1 : 0);
  if (mood === "happy" || mood === "calm")
    for (const x of [28, 71]) pen.flat(ellipse(x, 62 + lift, 4.5, 2.6), "rgba(255,190,180,0.6)");

  if (sit) {
    pen.form(rrect(2, 80, 96, 7, 2), HUE.tan);
    for (const x of [12, 83]) pen.form(rrect(x, 87, 5, 12, 1), HUE.brown);
    mugShape(pen, 80, 72, 12, HUE.blue);
  }
  arms.forEach(([elbow, [hx, hy], point], i) => {
    const from: Pt = [i ? 80 : 20, 58 + lift];
    pen.limb([from, elbow, [hx, hy]], 3.4);
    hand(pen, hx, hy, 4.6, "#f4f1ea", point);
  });
  if (pose === "hold") mugShape(pen, 85, 51, 12, HUE.blue);
  if (mood === "sleeping")
    [6, 8, 10].forEach((s, i) => pen.text("z", 76 + i * 8, 24 - i * 7, s + 3));
  if (mood === "angry")
    for (const [x, d] of [
      [14, -1],
      [86, 1],
    ] as const)
      for (const y of [24, 31])
        pen.line(
          [
            [x, y],
            [x + 7 * d, y - 4],
          ],
          pen.w,
        );
};

function breadFigure(crumb: string, crust: string): Figure {
  return (pen, { mood, pose }) => {
    for (const [x, d] of [
      [40, -1],
      [60, 1],
    ] as const) {
      pen.limb(
        [
          [x, 78],
          [x + d, 93],
        ],
        3.2,
      );
      shoe(pen, x + d, 94, d);
    }
    const up = pose === "cheer";
    for (const d of [-1, 1]) {
      const y = up ? 30 : pose === "shrug" ? 52 : 74;
      pen.limb(
        [
          [50 + 27 * d, 58],
          [50 + 38 * d, up ? 46 : 66],
          [50 + 39 * d, y],
        ],
        3.2,
      );
      hand(pen, 50 + 39 * d, y, 4.4, "#f4f1ea");
    }
    pen.form(slice(50, 14, 66, 69), crust);
    pen.form(slice(50, 21, 53, 57), crumb, { w: pen.w * 0.6 });
    face(pen, 50, 46, 17, mood);
  };
}
export const toast = breadFigure("#f6d68f", "#c47f3c");
export const burntToast: Figure = (pen, look) => {
  breadFigure("#6f5648", "#3a2c28")(pen, look);
  for (const x of [28, 52, 74])
    pen.line(
      smooth(
        [
          [x, 13],
          [x - 4, 8],
          [x + 2, 5],
          [x - 1, 0.5],
        ],
        false,
      ),
      pen.w,
      "#77727e",
    );
  for (const [x, y] of [
    [33, 66],
    [68, 34],
    [62, 72],
  ] as const)
    pen.dot(x, y, 2, INK);
};

export const donut: Figure = (pen, { mood, color }) => {
  pen.form(ellipse(50, 54, 40, 39), HUE.tan);
  const icing: Pt[] = ellipse(50, 51, 36, 33).map(([x, y], i) => {
    const drip = y > 60 ? Math.max(0, Math.sin(i * 0.95)) * 7 : 0;
    return [x, y + drip] as const;
  });
  pen.form(icing, color ?? HUE.pink);
  pen.form(ellipse(50, 30 + 2, 10, 6.5), "#8a5a34", { flat: true });
  const tones = [HUE.yellow, HUE.teal, HUE.white, HUE.violet, HUE.blue];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const r = 27 + (i % 3) * 3;
    const [x, y] = [50 + Math.cos(a) * r, 50 + Math.sin(a) * r * 0.85];
    if (Math.abs(x - 50) < 22 && y > 40 && y < 78) continue;
    const t = pen.random() * 6;
    pen.limb(
      [
        [x, y],
        [x + Math.cos(t) * 4, y + Math.sin(t) * 4],
      ],
      1.6,
      tones[i % 5]!,
    );
  }
  face(pen, 50, 54, 18, mood);
};
