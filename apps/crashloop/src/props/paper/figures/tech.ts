/** The machines, the cluster and the things on a desk. Objects with feelings get a face. */
import { face, hand } from "./face";
import { ellipse, HUE, INK, PAPER_WHITE, type Pen, type Pt, rrect, smooth } from "./ink";
import { type Figure, mugShape } from "./mascot";

export function flame(pen: Pen, x: number, y: number, w: number, h: number): void {
  for (const [k, tone] of [
    [1, HUE.red],
    [0.7, HUE.orange],
    [0.38, HUE.yellow],
  ] as const) {
    const [a, b] = [(w * k) / 2, h * k];
    pen.form(
      smooth(
        [
          [x, y],
          [x - a, y - b * 0.22],
          [x - a * 0.72, y - b * 0.62],
          [x - a * 0.5, y - b * 0.48],
          [x + a * 0.08, y - b],
          [x + a * 0.36, y - b * 0.55],
          [x + a * 0.78, y - b * 0.7],
          [x + a, y - b * 0.25],
        ],
        true,
        6,
      ),
      tone,
      { flat: true, w: k === 1 ? pen.w : pen.w * 0.4 },
    );
  }
}

const puff = (pen: Pen, x: number, y: number, r: number, tone: string): void => {
  const p: Pt[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8]);
    p.push([x + Math.cos(a + 0.4) * r * 1.3, y + Math.sin(a + 0.4) * r]);
  }
  pen.form(smooth(p, true, 4), tone);
};

export const fire: Figure = (pen) => {
  flame(pen, 26, 96, 36, 52);
  flame(pen, 74, 96, 38, 62);
  flame(pen, 50, 96, 58, 94);
};
export const smoke: Figure = (pen) => {
  for (const [x, y, r] of [
    [50, 80, 14],
    [38, 59, 16],
    [60, 41, 19],
    [45, 19, 15],
  ] as const)
    puff(pen, x, y, r, "#b9b6c0");
};
export const explosion: Figure = (pen, { color }) => {
  const star = (r: number, n: number, tone: string) =>
    pen.form(
      Array.from({ length: n * 2 }, (_, i): Pt => {
        const a = (i / n) * Math.PI;
        const k = i % 2 ? r * 0.58 : r * (0.88 + 0.2 * pen.random());
        return [50 + Math.cos(a) * k, 50 + Math.sin(a) * k * 0.9];
      }),
      tone,
      { flat: true },
    );
  star(48, 13, color ?? HUE.red);
  star(37, 11, HUE.orange);
  star(27, 9, HUE.yellow);
  pen.text("POP!", 50, 58, 22, { width: 40 });
};

export const serverRack: Figure = (pen, { mood, pose, color }) => {
  const burning = pose === "burning" || mood === "panicking";
  if (burning) flame(pen, 50, 24, 56, 25);
  pen.form(rrect(20, 14, 60, 82, 4), color ?? "#4a4d63");
  for (let i = 0; i < 4; i++) {
    const y = 49 + i * 11;
    pen.form(rrect(25, y, 50, 8.5, 1.5), "#2c2e3d", { flat: true, w: pen.w * 0.6 });
    for (let k = 0; k < 3; k++)
      pen.dot(30 + k * 5, y + 4.2, 1.4, burning && k < 2 ? HUE.red : "#7be38a");
    for (let k = 0; k < 5; k++)
      pen.line(
        [
          [52 + k * 4, y + 2],
          [52 + k * 4, y + 6.5],
        ],
        0.8,
        "#8b8fa8",
      );
  }
  pen.form(rrect(25, 18, 50, 28, 3), "#dbe4f0", { flat: true, w: pen.w * 0.7 });
  face(pen, 50, 29, 16, mood);
  if (burning) {
    flame(pen, 17, 96, 17, 32);
    flame(pen, 84, 96, 19, 40);
  }
};

export const container: Figure = (pen, { mood, color }) => {
  const tone = color ?? HUE.blue;
  pen.form(
    [
      [8, 36],
      [22, 22],
      [96, 22],
      [82, 36],
    ],
    tone,
  );
  pen.form(
    [
      [82, 36],
      [96, 22],
      [96, 72],
      [82, 90],
    ],
    tone,
  );
  pen.flat(
    [
      [82, 36],
      [96, 22],
      [96, 72],
      [82, 90],
    ],
    "rgba(40,10,60,0.25)",
  );
  pen.form(rrect(8, 36, 74, 54, 1), tone);
  for (let x = 16; x < 80; x += 8)
    pen.line(
      [
        [x, 40],
        [x, 86],
      ],
      pen.w * 0.6,
      "rgba(20,20,50,0.45)",
    );
  pen.form(rrect(22, 48, 46, 32, 4), PAPER_WHITE, { flat: true, w: pen.w * 0.7 });
  face(pen, 45, 59, 16, mood);
};

const hexagon = (r: number): Pt[] =>
  Array.from(
    { length: 6 },
    (_, i) => [50 + Math.cos((i * Math.PI) / 3) * r, 50 + Math.sin((i * Math.PI) / 3) * r] as const,
  );
export const pod: Figure = (pen, { mood, color }) => {
  pen.form(hexagon(47), color ?? "#3f6fd6");
  pen.line(hexagon(39), pen.w * 0.8, "#bcd2ff", true);
  face(pen, 50, 42, 21, mood);
  pen.text("POD", 50, 81, 10, { color: PAPER_WHITE });
};

export const database: Figure = (pen, { mood, color }) => {
  const tone = color ?? HUE.teal;
  for (const y of [66, 44, 22]) {
    pen.form([...ellipse(50, y + 22, 34, 9, 0, 0.5), ...ellipse(50, y, 34, 9, 0.5, 1)], tone);
    pen.form(ellipse(50, y, 34, 9), y === 22 ? "#8fd0ca" : tone, { flat: true });
  }
  face(pen, 50, 46, 19, mood);
};

export const cloud: Figure = (pen, { mood, color }) => {
  pen.form(
    smooth([
      [10, 70],
      [8, 54],
      [23, 47],
      [24, 31],
      [42, 23],
      [55, 31],
      [66, 25],
      [80, 36],
      [80, 48],
      [94, 54],
      [92, 72],
      [76, 79],
      [54, 76],
      [38, 81],
      [22, 77],
    ]),
    color ?? "#e4f1fb",
  );
  face(pen, 50, 52, 18, mood);
};

export const pipe: Figure = (pen, { color }) => {
  const metal = color ?? HUE.steel;
  pen.form(rrect(-2, 30, 104, 18, 2), metal);
  for (const x of [8, 44, 56, 86]) pen.form(rrect(x, 26, 7, 26, 2), HUE.grey);
  pen.line(
    [
      [50, 36],
      [47, 40],
      [52, 43],
      [49, 48],
    ],
    pen.w,
  );
  const water = "#63b7ee";
  pen.form(
    smooth([
      [47, 50],
      [52, 50],
      [57, 66],
      [50, 80],
      [43, 66],
    ]),
    water,
  );
  for (const [x, y] of [
    [35, 62],
    [66, 64],
    [60, 80],
  ] as const)
    pen.form(
      smooth([
        [x, y - 6],
        [x + 3.5, y + 1],
        [x, y + 3],
        [x - 3.5, y + 1],
      ]),
      water,
      { w: pen.w * 0.7 },
    );
  pen.form(ellipse(50, 92, 34, 6), water);
};

export const bug: Figure = (pen, { mood, color }) => {
  const shell = color ?? HUE.green;
  for (const d of [-1, 1]) {
    for (const y of [48, 62, 76])
      pen.limb(
        [
          [50 + 22 * d, y],
          [50 + 38 * d, y - 2],
          [50 + 42 * d, y + 12],
        ],
        2.6,
      );
    pen.limb(
      [
        [50 + 8 * d, 24],
        [50 + 18 * d, 10],
        [50 + 30 * d, 7],
      ],
      1.6,
    );
    pen.dot(50 + 30 * d, 7, 3);
  }
  pen.form(ellipse(50, 63, 28, 30), shell);
  pen.line(
    [
      [50, 52],
      [50, 92],
    ],
    pen.w,
  );
  for (const [x, y] of [
    [35, 66],
    [65, 66],
    [40, 81],
    [62, 82],
  ] as const)
    pen.dot(x, y, 4.5);
  pen.form(ellipse(50, 36, 21, 18), "#b6dd8a");
  face(pen, 50, 32, 15, mood);
};

export const laptop: Figure = (pen, { mood, color }) => {
  pen.form(rrect(14, 16, 72, 58, 5), color ?? HUE.steel);
  pen.form(rrect(19, 21, 62, 47, 2), "#1f2b45", { flat: true });
  pen.form(
    [
      [14, 74],
      [86, 74],
      [99, 88],
      [1, 88],
    ],
    HUE.steel,
  );
  for (const y of [78, 82])
    pen.line(
      [
        [16 - (y - 78), y],
        [84 + (y - 78), y],
      ],
      pen.w * 0.6,
    );
  const bad = mood === "panicking" || mood === "angry" || mood === "crying";
  if (bad) pen.text("Error", 50, 49, 18, { color: "#ff8a75", font: "monospace" });
  else
    ["$ kubectl get pods", "toast-7f9  1/1", "jam-5c2    1/1", "$ _"].forEach((t, i) =>
      pen.text(t, 50, 32 + i * 10, 6.5, { color: "#8ef0a6", font: "monospace", width: 56 }),
    );
};

export const phone: Figure = (pen, { color }) => {
  pen.form(rrect(27, 8, 46, 86, 8), color ?? HUE.dark);
  pen.form(rrect(31, 17, 38, 66, 2), "#dcecf7", { flat: true });
  ["ALERTS", "47 unread", "wake up", "seriously"].forEach((t, i) => {
    pen.form(rrect(33, 20 + i * 15, 34, 12, 2), i ? PAPER_WHITE : "#ffd0c6", {
      flat: true,
      w: 0.6,
    });
    pen.text(t, 50, 28.5 + i * 15, 6, { width: 30 });
  });
  pen.dot(50, 88.5, 2.6, PAPER_WHITE);
  for (const d of [-1, 1])
    for (const r of [31, 39])
      pen.line(ellipse(50, 30, r, r, d > 0 ? -0.08 : 0.42, d > 0 ? 0.08 : 0.58), pen.w);
};

export const pager: Figure = (pen, { mood, color }) => {
  pen.form(rrect(10, 28, 80, 56, 10), color ?? "#3d3b48");
  pen.form(rrect(18, 36, 64, 24, 3), "#b9e0a0", { flat: true });
  pen.text("SEV-1 03:12", 50, 52, 11, { font: "monospace", width: 58 });
  for (const x of [28, 50, 72]) pen.form(ellipse(x, 72, 6, 5), x === 72 ? HUE.red : HUE.grey);
  for (const [x, d] of [
    [14, -1],
    [86, 1],
  ] as const)
    for (const k of [0, 1, 2])
      pen.line(
        [
          [x + k * 6 * d * 0.3, 24 - k * 2],
          [x + d * (6 + k * 3), 10 + k * 7],
        ],
        pen.w,
      );
  if (mood !== "happy") pen.text("BEEP", 50, 18, 13, { color: HUE.red });
};

export const key: Figure = (pen, { color }) => {
  const gold = color ?? HUE.yellow;
  pen.form(
    [
      [42, 44],
      [92, 44],
      [96, 50],
      [92, 56],
      [88, 56],
      [88, 70],
      [80, 70],
      [80, 56],
      [74, 56],
      [74, 66],
      [66, 66],
      [66, 56],
      [42, 56],
    ],
    gold,
  );
  pen.form(ellipse(27, 50, 23), gold);
  pen.form(ellipse(21, 50, 8), PAPER_WHITE, { flat: true });
};
export const lock: Figure = (pen, { mood, color }) => {
  pen.limb(
    [
      [31, 48],
      [30, 24],
      [40, 10],
      [60, 10],
      [70, 24],
      [69, 48],
    ],
    8,
    HUE.steel,
  );
  pen.form(rrect(18, 42, 64, 52, 9), color ?? HUE.yellow);
  face(pen, 50, 59, 20, mood);
};

export const calendar: Figure = (pen, { pose }) => {
  pen.form(rrect(8, 14, 84, 80, 5), PAPER_WHITE);
  pen.form(rrect(8, 14, 84, 20, 5), HUE.red);
  pen.text(pose === "friday" ? "FRIDAY" : "DECEMBER", 50, 29.5, 12, { color: PAPER_WHITE });
  for (const x of [28, 72])
    pen.limb(
      [
        [x, 8],
        [x, 20],
      ],
      3,
      HUE.steel,
    );
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      pen.form(rrect(14 + i * 12.5, 40 + j * 13, 9, 9, 1), "#e6e2d8", { flat: true, w: 0.5 });
      if (i === 4) pen.text("meet", 18.5 + i * 12.5, 46 + j * 13, 3.6, { width: 8 });
    }
  pen.line(ellipse(68.5, 70.5, 9, 9), pen.w * 1.4, HUE.red, true);
};

export const clock: Figure = (pen, { mood, color }) => {
  for (const d of [-1, 1]) {
    pen.limb(
      [
        [50 + 22 * d, 80],
        [50 + 30 * d, 95],
      ],
      3.5,
      HUE.dark,
    );
    pen.form(ellipse(50 + 28 * d, 17, 12, 11), HUE.steel);
  }
  pen.form(ellipse(50, 53, 40), color ?? HUE.red);
  pen.form(ellipse(50, 53, 32), PAPER_WHITE, { flat: true });
  for (let i = 0; i < 12; i++) {
    const [c, s] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
    pen.line(
      [
        [50 + c * 27, 53 + s * 27],
        [50 + c * 30, 53 + s * 30],
      ],
      pen.w,
    );
  }
  // Three o'clock at night, as usual.
  pen.line(
    [
      [50, 53],
      [73, 53],
    ],
    pen.w * 1.6,
  );
  pen.line(
    [
      [50, 53],
      [50, 26],
    ],
    pen.w * 1.1,
  );
  face(pen, 46, 62, 14, mood);
};

export const mug: Figure = (pen, { mood, color }) => {
  mugShape(pen, 46, 62, 56, color ?? HUE.blue);
  face(pen, 46, 58, 19, mood);
};

export const warning: Figure = (pen, { mood }) => {
  pen.form(
    smooth(
      [
        [50, 5],
        [57, 12],
        [95, 80],
        [91, 90],
        [50, 91],
        [9, 90],
        [5, 80],
        [43, 12],
      ],
      true,
      4,
    ),
    HUE.yellow,
  );
  face(pen, 50, 51, 15, mood === "happy" ? "worried" : mood);
  pen.text("!", 50, 33, 22);
};

export const speechBubble: Figure = (pen) => {
  pen.form(
    smooth([
      [50, 8],
      [86, 16],
      [94, 40],
      [84, 64],
      [52, 70],
      [38, 70],
      [18, 92],
      [23, 66],
      [8, 50],
      [10, 22],
    ]),
    PAPER_WHITE,
  );
  for (const x of [32, 50, 68]) pen.dot(x, 40, 5);
};
export const thoughtBubble: Figure = (pen) => {
  puff(pen, 54, 38, 33, PAPER_WHITE);
  pen.form(ellipse(25, 78, 8, 6.5), PAPER_WHITE);
  pen.form(ellipse(12, 92, 4.5, 4), PAPER_WHITE);
  pen.text("?", 54, 53, 42);
};

export const button: Figure = (pen, { color }) => {
  pen.form(ellipse(50, 74, 40, 17), HUE.dark);
  pen.form(
    [...ellipse(50, 64, 29, 12, 0, 0.5), ...ellipse(50, 48, 29, 12, 0.5, 1)],
    color ?? HUE.red,
  );
  pen.form(ellipse(50, 48, 29, 12), color ?? HUE.red);
};

export const sweat: Figure = (pen) => {
  pen.form(ellipse(50, 56, 32, 34), HUE.skin);
  pen.form(
    smooth([
      [18, 46],
      [24, 20],
      [50, 12],
      [76, 20],
      [82, 46],
      [66, 30],
      [34, 30],
    ]),
    "#5a3825",
  );
  face(pen, 50, 52, 22, "panicking");
  pen.form(rrect(62, 66, 26, 18, 4), PAPER_WHITE);
  hand(pen, 86, 80, 8, HUE.skin);
  pen.line(
    [
      [66, 72],
      [82, 72],
    ],
    0.8,
    INK,
  );
};
