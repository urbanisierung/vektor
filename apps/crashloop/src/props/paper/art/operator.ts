/** The posters of the operator, and the sticker of Toast Day. */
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
  speckle,
  sticker,
  type,
} from "./kit";
import { sliceShape } from "./shapes";

function folder(s: Sheet, x: number, y: number, w: number, turn: number, i: number): void {
  s.c.save();
  s.c.translate(x, y);
  s.c.rotate(turn);
  const tone = ["#e8b84a", "#d99f3c", "#f0cb6a", "#c9d2dc"][i % 4]!;
  s.pen.form(rrect(-w / 2, -w * 0.4, w * 0.45, w * 0.2, 3), tone, { flat: true });
  s.pen.form(rrect(-w / 2, -w * 0.3, w, w * 0.62, 4), tone, { w: 1.8 });
  // Deleted: a cross for each.
  if (i % 3 === 0)
    for (const d of [1, -1])
      line(
        s,
        [
          [-w * 0.14, -d * w * 0.14],
          [w * 0.14, d * w * 0.14],
        ],
        3,
        "#c7322a",
      );
  s.c.restore();
}

const broom = poster((s) => {
  rect(s, "#2f5fa8");
  rays(s, 210, 210, "#3f74c0", 26);
  // The mountain, biggest at the bottom.
  let n = 0;
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 7 - row; i++) {
      const x = 210 + (i - (6 - row) / 2) * 56 + (s.random() - 0.5) * 16;
      folder(s, x, 462 - row * 36, 62, (s.random() - 0.5) * 0.7, n++);
    }
  // The cape, the handle and the bristles.
  s.pen.form(
    smooth([
      [196, 176],
      [150, 190],
      [84, 168],
      [62, 210],
      [98, 214],
      [74, 270],
      [130, 250],
      [190, 236],
    ]),
    "#d6261c",
    { w: 3 },
  );
  s.pen.limb(
    [
      [212, 108],
      [212, 240],
    ],
    15,
    "#c99a62",
  );
  s.pen.form(
    [
      [186, 232],
      [238, 232],
      [268, 318],
      [156, 318],
    ],
    "#e8c25a",
    { w: 3 },
  );
  for (let x = 166; x < 262; x += 11)
    line(
      s,
      [
        [212 + (x - 212) * 0.55, 250],
        [x, 314],
      ],
      1.6,
      "#8a6a2a",
    );
  s.pen.form(rrect(182, 226, 60, 20, 6), "#a8322a");
  s.pen.form(ellipse(212, 168, 38, 34), "#e9d3a4", { w: 2.6 });
  face(s.pen, 212, 166, 26, "smug");
  for (const d of [-1, 1]) {
    const to: Pt = d < 0 ? [156, 236] : [270, 122];
    s.pen.limb([[212 + d * 10, 206], [212 + d * 48, d < 0 ? 196 : 182], to], 8, "#c99a62");
    s.pen.form(ellipse(to[0], to[1], 11), PAPER_WHITE);
  }
  // At the very bottom, one who was not asked.
  s.pen.form(sliceShape(372, 444, 40, 44), "#a8662c", { w: 2.4 });
  s.pen.flat(sliceShape(372, 448, 31, 36), "#f2cf8d");
  face(s.pen, 372, 464, 13, "worried");
  type(s, s.lines[0]!, 20, 16, 380, 62, {
    weight: 900,
    color: "#ffd45c",
    outline: INK,
    max: 52,
  });
  rect(s, "#14305c", 0, 492, 420, 102);
  type(s, s.lines[1]!.replace(". ", ".\n"), 22, 504, 376, 78, {
    weight: 800,
    color: PAPER_WHITE,
    max: 25,
    leading: 1.3,
  });
  frame(s, "#ffd45c", 8, 3);
});

const dog = poster((s) => {
  const sky = s.c.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, "#3d3a6b");
  sky.addColorStop(0.6, "#d9735a");
  sky.addColorStop(1, "#f6c27a");
  s.c.fillStyle = sky;
  s.c.fillRect(0, 0, s.w, s.h);
  s.pen.flat(ellipse(300, 262, 44), "#ffe2a0");
  s.pen.flat(rrect(0, 270, 420, 324, 0), "#5a4658");
  // Two rails to where the sun goes, and nothing on them.
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) ** 1.7;
    const [y, x, w] = [274 + t * 330, 300 - t * 40, 8 + t * 190];
    s.pen.flat(rrect(x - w / 2, y, w, 2 + t * 14, 1), "#3a2a30");
  }
  for (const d of [-1, 1])
    s.pen.flat(
      [
        [299, 272],
        [301, 272],
        [260 + d * 74 + 5, 594],
        [260 + d * 74 - 5, 594],
      ],
      "#e8c9a0",
    );
  // The platform, its edge line and a clock.
  s.pen.form(
    [
      [-10, 394],
      [150, 352],
      [214, 362],
      [120, 500],
      [-10, 520],
    ],
    "#b9a79a",
    { flat: true, w: 3 },
  );
  line(
    s,
    [
      [198, 362],
      [106, 496],
    ],
    7,
    "#f2c94c",
  );
  s.pen.limb(
    [
      [40, 392],
      [40, 150],
    ],
    7,
    "#3b3947",
  );
  s.pen.form(ellipse(40, 146, 24), PAPER_WHITE, { flat: true, w: 4 });
  line(
    s,
    [
      [40, 130],
      [40, 146],
      [52, 152],
    ],
    2.4,
  );
  s.pen.flat(ellipse(120, 452, 78, 14), "rgba(40,20,40,0.35)");
  // The disk sits: a case on end, hind feet out, a tail that still tries.
  s.pen.limb(
    [
      [66, 420],
      [32, 410],
      [28, 380],
    ],
    9,
    "#8d98a8",
  );
  s.pen.form(rrect(58, 300, 100, 140, 16), "#aab6c4", { w: 3.4 });
  s.pen.form(ellipse(108, 392, 34), "#d5dbe3");
  s.pen.dot(108, 392, 9, "#6d7684");
  line(
    s,
    [
      [132, 420],
      [116, 400],
    ],
    6,
    "#56606e",
  );
  for (const [x, y] of [
    [70, 312],
    [146, 312],
    [70, 428],
    [146, 428],
  ] as const)
    s.pen.dot(x, y, 3.4, "#56606e");
  // Ears, muzzle and eyes that follow the rails.
  for (const d of [-1, 1])
    s.pen.form(
      smooth([
        [108 + d * 34, 300],
        [108 + d * 66, 306],
        [108 + d * 64, 356],
        [108 + d * 46, 346],
      ]),
      "#6d7684",
    );
  for (const d of [-1, 1]) {
    s.pen.form(ellipse(108 + d * 17 + 4, 326, 11, 13), PAPER_WHITE, { flat: true });
    s.pen.dot(108 + d * 17 + 9, 328, 6.5);
    s.pen.dot(108 + d * 17 + 11, 325, 2, PAPER_WHITE);
  }
  s.pen.form(ellipse(115, 350, 17, 11), "#d5dbe3", { flat: true });
  s.pen.dot(120, 346, 5);
  s.pen.limb(
    [
      [66, 362],
      [108, 372],
      [150, 362],
    ],
    9,
    "#c7322a",
  );
  s.pen.form(ellipse(112, 382, 9), HUE.yellow);
  for (const x of [80, 138]) s.pen.form(ellipse(x, 442, 20, 11), "#8d98a8");
  type(s, s.lines[0]!, 24, 30, 372, 80, {
    font: "serif",
    weight: 900,
    color: "#fdf0cc",
    max: 68,
    spacing: 0.08,
  });
  rect(s, "rgba(35,25,45,0.88)", 0, 510, 420, 84);
  type(s, s.lines[1]!, 24, 524, 372, 56, {
    font: "serif",
    italic: true,
    color: "#fdf0cc",
    max: 26,
  });
});

/** One of the two, identical down to the badge; `d` is the side it pulls to. */
function leader(s: Sheet, x: number, d: number): void {
  s.c.save();
  s.c.translate(x, 0);
  s.c.scale(d, 1);
  // Leaning back from the middle: the drawing faces left.
  for (const [hip, foot] of [
    [6, -20],
    [34, 44],
  ] as const) {
    s.pen.limb(
      [
        [hip, 368],
        [(hip + foot) / 2 + 6, 404],
        [foot, 440],
      ],
      12,
      HUE.grey,
    );
    s.pen.form(rrect(foot - 20, 434, 34, 15, 6), HUE.dark);
  }
  s.pen.form(
    [
      [-4, 262],
      [70, 250],
      [62, 376],
      [-8, 376],
    ],
    HUE.steel,
    { w: 3 },
  );
  s.pen.form(rrect(0, 170, 84, 72, 26), HUE.steel, { w: 3 });
  s.pen.form(rrect(8, 184, 62, 46, 14), "#143436", { flat: true });
  for (const dx of [26, 52]) s.pen.dot(dx, 200, 6, "#8ef0a0");
  s.pen.line(
    [
      [26, 214],
      [39, 221],
      [52, 214],
    ],
    3,
    "#8ef0a0",
  );
  s.pen.limb(
    [
      [48, 170],
      [54, 148],
    ],
    4,
    HUE.grey,
  );
  s.pen.dot(55, 143, 8, HUE.orange);
  s.pen.limb(
    [
      [22, 280],
      [-20, 308],
      [-62, 300],
    ],
    12,
    HUE.grey,
  );
  s.pen.form(ellipse(-64, 300, 13), HUE.dark);
  s.c.restore();
  const bx = d > 0 ? x : x - 70;
  s.pen.form(rrect(bx, 318, 70, 28, 4), HUE.yellow, { flat: true, w: 2 });
  type(s, "LEADER", bx + 4, 323, 62, 19, { weight: 900, max: 15 });
}

const tug = poster((s) => {
  rect(s, "#f1e7cf");
  s.pen.flat(rrect(0, 444, 420, 150, 0), "#d8c7a0");
  // The disputed slice, stretched.
  s.pen.form(
    smooth([
      [144, 270],
      [182, 290],
      [238, 290],
      [276, 270],
      [284, 326],
      [236, 316],
      [184, 316],
      [136, 326],
    ]),
    "#a8662c",
    { flat: true, w: 3 },
  );
  s.pen.flat(
    smooth([
      [152, 284],
      [210, 298],
      [268, 284],
      [270, 312],
      [210, 308],
      [150, 312],
    ]),
    "#f2cf8d",
  );
  face(s.pen, 210, 303, 13, "panicking");
  leader(s, 96, -1);
  leader(s, 324, 1);
  speckle(s, 300, 2, 0.08, 0.2);
  type(s, s.lines[0]!, 20, 26, 340, 100, { weight: 900, color: "#24304f", max: 46 });
  type(s, s.lines[1]!, 30, 486, 360, 56, {
    font: "serif",
    italic: true,
    color: "#a8322a",
    max: 34,
  });
  // Half torn off: somebody tried to take it down and gave up.
  const tear: Pt[] = [
    [318, 0],
    [334, 22],
    [352, 30],
    [358, 58],
    [382, 76],
    [386, 100],
    [420, 128],
    [420, 0],
  ];
  s.c.save();
  s.c.globalCompositeOperation = "destination-out";
  s.pen.flat(tear, "#000000");
  s.c.restore();
  line(s, tear.slice(0, -1), 3, PAPER_WHITE);
});

/** A round seal of the inspectorate, stuck on a little crooked. */
const inspected = sticker(80, 80, (s) => {
  s.pen.flat(ellipse(40, 40, 39.5), "#ffffff");
  s.pen.flat(ellipse(40, 40, 37), "#1f7a4d");
  s.pen.line(ellipse(40, 40, 32), 0.6, PAPER_WHITE, true);
  s.c.save();
  s.c.translate(40, 40);
  s.c.rotate(-0.08);
  type(s, "HYPERLOAF", -20, -27, 40, 8, { weight: 800, color: PAPER_WHITE, max: 5.4 });
  s.pen.limb(
    [
      [-14, -7],
      [-4, 2],
      [15, -17],
    ],
    6,
    HUE.yellow,
  );
  rect(s, PAPER_WHITE, -37, 7, 74, 16);
  type(s, s.text.replace(/\s*✓/, ""), -34, 9, 68, 12, { weight: 900, color: "#1f5a3a", max: 11 });
  type(s, "quality department", -20, 26, 40, 7, { color: PAPER_WHITE, max: 4 });
  s.c.restore();
});

export const OPERATOR: Readonly<Record<string, Art>> = {
  "operator-broom": broom,
  "operator-released-dog": dog,
  "operator-tug": tug,
  "td-sticker": inspected,
};
