/** The posters of the traffic jam. */
import { face } from "../figures/face";
import {
  type Art,
  bubble,
  ellipse,
  fig,
  frame,
  HUE,
  INK,
  line,
  PAPER_WHITE,
  poster,
  type Pt,
  rays,
  rect,
  rrect,
  type Sheet,
  smooth,
  type,
} from "./kit";
import { sliceShape } from "./shapes";

const RED = "#d6261c";

const star = (x: number, y: number, r: number, n = 14, deep = 0.72): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / n) * Math.PI;
    const k = i % 2 ? r * deep : r;
    return [x + Math.cos(a) * k, y + Math.sin(a) * k];
  });

/** A price on a yellow burst, struck through. */
function price(s: Sheet, text: string, x: number, y: number, r: number): void {
  s.pen.form(star(x, y, r), HUE.yellow, { flat: true, w: 2 });
  type(s, text, x - r * 0.68, y - r * 0.3, r * 1.36, r * 0.6, { weight: 900, max: r * 0.5 });
  line(
    s,
    [
      [x - r * 0.68, y + r * 0.2],
      [x + r * 0.68, y - r * 0.24],
    ],
    4,
    RED,
  );
}

const free = poster((s) => {
  rect(s, "#2a2275");
  rays(s, 210, 262, "#3b33a0", 28);
  s.pen.flat(ellipse(210, 262, 150), "rgba(255,230,140,0.22)");
  type(s, "★ AS SEEN ON TV ★", 30, 20, 360, 30, { weight: 900, color: "#ffd45c", max: 24 });
  // The turntable and its star guest.
  s.pen.form(rrect(108, 332, 204, 40, 16), "#c3ccd6");
  s.pen.form(ellipse(210, 334, 112, 22), "#e9edf2", { w: 3 });
  s.pen.form(sliceShape(210, 122, 180, 208), "#a8662c", { w: 4 });
  s.pen.form(sliceShape(210, 137, 150, 180), "#ffd98a", { flat: true, w: 1.6 });
  face(s.pen, 210, 216, 52, "happy");
  for (const [x, y, r] of [
    [98, 118, 16],
    [322, 152, 22],
    [112, 300, 12],
    [306, 292, 14],
  ] as const)
    s.pen.flat(star(x, y, r, 4, 0.22), PAPER_WHITE);
  const tags: [string, number, number, number][] = [
    ["€99.99", 58, 92, 42],
    ["€79.99", 52, 190, 40],
    ["€49.99", 60, 288, 40],
    ["€19.99", 362, 82, 40],
    ["€9.99", 368, 176, 38],
    ["€0.99", 364, 264, 36],
    ["€0.01", 346, 348, 32],
  ];
  for (const [text, x, y, r] of tags) price(s, text, x, y, r);
  s.c.save();
  s.c.translate(210, 448);
  s.c.rotate(-0.05);
  s.pen.form(rrect(-188, -68, 376, 136, 14), RED, { flat: true, w: 5 });
  type(s, s.lines[0]!, -176, -62, 352, 124, {
    weight: 900,
    color: PAPER_WHITE,
    outline: INK,
    max: 112,
  });
  s.c.restore();
  type(s, "CALL NOW! OPERATORS ARE CRASHING!", 30, 530, 360, 24, {
    weight: 900,
    color: "#ffd45c",
    max: 17,
  });
  type(s, s.lines[1]!, 30, 558, 360, 24, { font: "monospace", color: PAPER_WHITE, max: 15 });
});

/** A paper bag of groceries, something sticking out of the top. */
function bag(s: Sheet, x: number, y: number, w: number, h: number, i: number): void {
  if (i % 3 === 0)
    s.pen.limb(
      [
        [x + w * 0.7, y + 4],
        [x + w * 0.86, y - h * 0.55],
      ],
      w * 0.14,
      "#d99f5c",
    );
  else if (i % 3 === 1) s.pen.form(ellipse(x + w * 0.3, y, w * 0.18), HUE.green);
  s.pen.form(
    [
      [x, y + h],
      [x + w * 0.06, y],
      [x + w * 0.94, y],
      [x + w, y + h],
    ],
    ["#c99a62", "#b8864e", "#d5ab75"][i % 3]!,
    { w: 1.8 },
  );
  line(
    s,
    [
      [x + w * 0.1, y + h * 0.22],
      [x + w * 0.9, y + h * 0.2],
    ],
    1,
    "#7a5530",
  );
}

const shopping = poster((s) => {
  rect(s, "#bfe3da");
  s.pen.flat(rrect(0, 486, 420, 108, 0), "#8fbcb2");
  type(s, s.lines[0]!, 20, 500, 380, 58, { weight: 900, color: "#1f3f3a", max: 60 });
  type(s, s.lines[1]!, 20, 560, 380, 24, { font: "monospace", weight: 800, max: 20 });
  // The empty trolley.
  s.c.lineWidth = 3;
  const wire = (points: readonly Pt[]) => line(s, points, 2.6, "#56606e");
  wire([
    [292, 352],
    [306, 362],
    [318, 436],
    [392, 436],
    [404, 372],
    [308, 372],
  ]);
  for (let x = 324; x < 396; x += 14)
    wire([
      [x, 372],
      [x - 2, 436],
    ]);
  wire([
    [318, 436],
    [330, 462],
    [396, 462],
  ]);
  for (const x of [338, 388]) s.pen.form(ellipse(x, 474, 10), "#3b3947", { flat: true });
  // The robot: knees out, arms up, five by eight bags.
  for (const d of [-1, 1]) {
    s.pen.limb(
      [
        [150 + d * 26, 408],
        [150 + d * 62, 444],
        [150 + d * 34, 482],
      ],
      12,
      HUE.grey,
    );
    s.pen.form(rrect(150 + d * 34 - 18, 476, 36, 14, 6), HUE.dark);
  }
  s.pen.form(rrect(106, 344, 88, 72, 14), HUE.steel, { w: 3 });
  s.pen.form(ellipse(150, 372, 30, 24), PAPER_WHITE, { flat: true });
  face(s.pen, 150, 372, 22, "panicking");
  // Sweat flies.
  for (const [x, y] of [
    [92, 352],
    [210, 366],
    [82, 380],
  ] as const)
    s.pen.form(
      smooth([
        [x, y - 9],
        [x + 5, y + 2],
        [x, y + 6],
        [x - 5, y + 2],
      ]),
      "#6fc0e8",
      { flat: true, w: 1 },
    );
  // Eight storeys that lean further the higher they go.
  let count = 0;
  for (let row = 0; row < 8; row++) {
    const lean = row * row * 0.9 + (row % 2 ? 7 : -5);
    for (let i = 0; i < 5; i++) bag(s, 58 + lean + i * 37, 300 - row * 36, 36, 36, count++);
  }
  for (const d of [-1, 1])
    s.pen.limb(
      [
        [150 + d * 40, 362],
        [150 + d * 76, 366],
        [150 + d * 62, 336],
      ],
      11,
      HUE.grey,
    );
  s.pen.form(ellipse(372, 232, 13, 17), "#fbf1df", { w: 2 });
  for (const [x, y] of [
    [366, 204],
    [380, 198],
  ] as const)
    line(
      s,
      [
        [x, y],
        [x - 3, y - 26],
      ],
      1.6,
      "#56606e",
    );
  frame(s, "#1f3f3a", 8, 3);
});

/** The friendly little robot, waving; `k` shrinks the ones in the mirrors. */
function greeter(s: Sheet, x: number, ground: number, k: number, side: number): void {
  s.c.save();
  s.c.translate(x, ground);
  s.c.scale(k, k);
  for (const d of [-1, 1]) {
    s.pen.limb(
      [
        [d * 14, -40],
        [d * 15, -6],
      ],
      11,
      HUE.grey,
    );
    s.pen.form(rrect(d * 15 - 13, -10, 26, 11, 5), HUE.dark);
  }
  s.pen.limb(
    [
      [-side * 30, -82],
      [-side * 46, -58],
      [-side * 48, -38],
    ],
    9,
    HUE.grey,
  );
  s.pen.limb(
    [
      [side * 30, -84],
      [side * 58, -100],
      [side * 62, -142],
    ],
    9,
    HUE.grey,
  );
  s.pen.form(ellipse(side * 63, -152, 12), HUE.steel);
  s.pen.form(rrect(-32, -96, 64, 60, 16), "#3fc1b0", { w: 3 });
  s.pen.form(rrect(-40, -168, 80, 68, 24), HUE.steel, { w: 3 });
  s.pen.form(rrect(-30, -154, 60, 44, 14), "#143436", { flat: true });
  for (const d of [-13, 13]) s.pen.dot(d, -138, 6, "#8ef0a0");
  s.pen.line(
    [
      [-13, -124],
      [0, -117],
      [13, -124],
    ],
    3,
    "#8ef0a0",
  );
  s.pen.limb(
    [
      [0, -168],
      [0, -186],
    ],
    4,
    HUE.grey,
  );
  s.pen.dot(0, -190, 7, HUE.orange);
  s.c.restore();
}

const mirrors = poster((s) => {
  rect(s, "#f6e2c8");
  s.pen.flat(rrect(0, 420, 420, 174, 0), "#c98a62");
  // Each mirror holds the other, and the robot in it, a little smaller and bluer.
  for (const side of [-1, 1]) {
    const x = side < 0 ? 12 : 278;
    s.pen.form(rrect(x, 112, 130, 352, 60), "#b08628", { w: 3 });
    s.c.save();
    s.c.beginPath();
    s.c.roundRect(x + 10, 122, 110, 332, 50);
    s.c.clip();
    rect(s, "#cfe4ee", x, 112, 130, 352);
    for (let i = 0; i < 6; i++) {
      const k = 0.78 * 0.74 ** i;
      const at = 210 + side * (92 + 128 * (1 - 0.66 ** i));
      greeter(s, at, 440 - i * 22, k, -side);
      rect(s, "rgba(190,220,235,0.2)", x, 112, 130, 352);
    }
    s.pen.flat(
      [
        [x + 22, 140],
        [x + 46, 140],
        [x + 14, 330],
        [x + 14, 250],
      ],
      "rgba(255,255,255,0.35)",
    );
    s.c.restore();
  }
  greeter(s, 210, 470, 1.05, 1);
  bubble(s, { x: 134, y: 172, width: 120, height: 48 }, [204, 252], "hi!!", { max: 26 });
  type(s, s.text.replace(" ", "\n"), 24, 14, 372, 94, {
    weight: 900,
    color: "#7a2a22",
    max: 46,
    leading: 1.05,
  });
  type(s, "tonight · and tonight · and tonight", 40, 508, 340, 26, {
    italic: true,
    max: 18,
    color: PAPER_WHITE,
  });
  fig(s, "mug", 190, 536, 40);
});

export const TRAFFIC: Readonly<Record<string, Art>> = {
  "traffic-free-poster": free,
  "traffic-shopping": shopping,
  "traffic-mirrors-poster": mirrors,
};
