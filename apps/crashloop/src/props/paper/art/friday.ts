/** The posters, the mug and the sticker of the Friday deployment. */
import { face } from "../figures/face";
import {
  type Art,
  ellipse,
  fig,
  frame,
  HUE,
  INK,
  line,
  mug,
  note,
  PAPER_WHITE,
  poster,
  type Pt,
  rect,
  rrect,
  type Sheet,
  smooth,
  speckle,
  sticker,
  type,
} from "./kit";
import { sliceShape } from "./shapes";

const RED = "#c7322a";

function sun(s: Sheet, x: number, y: number, r: number): void {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    line(
      s,
      [
        [x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35],
        [x + Math.cos(a) * r * 1.9, y + Math.sin(a) * r * 1.9],
      ],
      1.8,
      "#c98a12",
    );
  }
  s.pen.form(ellipse(x, y, r), HUE.yellow, { flat: true, w: 1.6 });
  face(s.pen, x, y, r * 0.7, "happy");
}

/** A red marker cross, never the same twice. */
function cross(s: Sheet, x: number, y: number, r: number): void {
  const j = (): number => (s.random() - 0.5) * r * 0.4;
  for (const d of [1, -1])
    line(
      s,
      [
        [x - r + j(), y - d * r + j()],
        [x + r + j(), y + d * r + j()],
      ],
      4,
      "rgba(199,50,42,0.9)",
    );
}

/** The house toast with arms left to the caller. */
function slice(s: Sheet, x: number, y: number, w: number, h: number, crumb = "#f2cf8d"): void {
  s.pen.form(sliceShape(x, y, w, h), "#a8662c", { flat: true, w: 3 });
  s.pen.form(sliceShape(x, y + h * 0.07, w * 0.84, h * 0.86), crumb, { flat: true, w: 1 });
}

const calendar = poster((s) => {
  rect(s, "#fbfaf4");
  // The picture above the month: a quiet lake of jam.
  rect(s, "#aed4e6", 22, 34, 376, 168);
  s.c.save();
  s.c.beginPath();
  s.c.rect(22, 34, 376, 168);
  s.c.clip();
  s.pen.flat(
    smooth([
      [22, 160],
      [110, 112],
      [190, 150],
      [280, 96],
      [398, 150],
      [398, 202],
      [22, 202],
    ]),
    "#7aa66a",
  );
  rect(s, "#b5435a", 22, 168, 376, 34);
  s.c.restore();
  slice(s, 210, 106, 74, 74);
  face(s.pen, 210, 146, 18, "sleeping");
  for (let x = 40; x <= 380; x += 34) {
    s.pen.dot(x, 14, 5, "#55515e");
    line(
      s,
      [
        [x, 14],
        [x + 3, 2],
      ],
      2.4,
      "#8b8794",
    );
  }
  type(s, "DECEMBER", 22, 208, 376, 34, { weight: 900, color: "#24304f", max: 30, spacing: 0.2 });
  const cell = 376 / 7;
  ["MO", "TU", "WE", "TH", "FR", "SA", "SU"].forEach((d, i) =>
    type(s, d, 22 + i * cell, 246, cell, 18, {
      weight: 900,
      color: i === 4 ? RED : "#6d6a78",
      max: 14,
    }),
  );
  rect(s, "rgba(199,50,42,0.09)", 22 + 4 * cell, 266, cell, 260);
  // The first of this December is a Tuesday.
  for (let day = 1; day <= 31; day++) {
    const [col, row] = [day % 7, Math.floor(day / 7)];
    const [x, y] = [22 + col * cell, 266 + row * 52];
    line(
      s,
      [
        [x + 3, y],
        [x + cell - 3, y],
      ],
      0.8,
      "#c9c5bd",
    );
    type(s, String(day), x + 4, y + 4, 24, 16, { weight: 700, max: 14, align: "left" });
    if (col !== 4) continue;
    if (day === 25) {
      sun(s, x + 34, y + 20, 9);
      note(s, "holiday", {
        hand: "marker",
        x: x + cell / 2,
        y: y + 33,
        size: 10,
        width: cell + 20,
        align: "center",
        color: "#1d6b3a",
      });
    } else {
      cross(s, x + cell / 2, y + 26, 18);
      fig(s, "fire", x + 30, y + 24, 24);
    }
  }
  type(s, s.text, 22, 538, 376, 40, { weight: 900, color: RED, max: 30 });
});

/** A wagon of bread: a slice on wheels, riding left. */
function wagon(s: Sheet, x: number, y: number, k: number): void {
  slice(s, x, y - 96 * k, 92 * k, 86 * k);
  for (const d of [-24, 24]) {
    s.pen.form(ellipse(x + d * k, y - 4 * k, 15 * k), "#3b3947", { flat: true, w: 2.4 });
    s.pen.dot(x + d * k, y - 4 * k, 4 * k, "#d8b354");
  }
}

const train = poster((s) => {
  const sky = s.c.createLinearGradient(0, 0, 0, 380);
  sky.addColorStop(0, "#2f6f7e");
  sky.addColorStop(0.55, "#e9a15a");
  sky.addColorStop(1, "#f6dca0");
  s.c.fillStyle = sky;
  s.c.fillRect(0, 0, s.w, s.h);
  s.pen.flat(ellipse(322, 286, 58), "#fbe9b4");
  const hill = (points: readonly Pt[], color: string): void =>
    s.pen.flat(smooth([...points, [440, 620], [-20, 620]]), color);
  hill(
    [
      [-20, 330],
      [80, 280],
      [190, 318],
      [300, 296],
      [440, 320],
    ],
    "#9b6b52",
  );
  hill(
    [
      [-20, 380],
      [130, 344],
      [260, 372],
      [440, 340],
    ],
    "#6d7a48",
  );
  // Far off: the tent of the one who should be driving.
  s.pen.flat(
    [
      [342, 342],
      [370, 298],
      [398, 342],
    ],
    "#e2543f",
  );
  s.pen.flat(
    [
      [363, 342],
      [370, 320],
      [377, 342],
    ],
    "#3a1f1c",
  );
  s.pen.flat(
    [
      [-20, 452],
      [440, 408],
      [440, 440],
      [-20, 500],
    ],
    "#4b3a32",
  );
  for (const d of [8, 24])
    line(
      s,
      [
        [-20, 462 + d],
        [440, 416 + d * 0.6],
      ],
      3,
      "#d9d2c0",
    );
  wagon(s, 372, 432, 0.78);
  wagon(s, 290, 444, 0.9);
  // The locomotive: a loaf for a boiler, a cab with a seat and nobody on it.
  s.pen.form(rrect(56, 364, 132, 78, 30), "#b5702f", { w: 3.4 });
  for (const x of [84, 116, 148])
    s.pen.limb(
      [
        [x, 370],
        [x + 14, 392],
      ],
      5,
      "#f2cf8d",
    );
  s.pen.form(rrect(172, 318, 74, 126, 6), "#a8322a", { w: 3.4 });
  s.pen.form(rrect(182, 332, 54, 52, 4), "#f6dca0", { flat: true });
  s.pen.form(rrect(212, 348, 14, 36, 3), "#6b3a1e", { flat: true });
  s.pen.form(rrect(192, 372, 32, 9, 3), "#6b3a1e", { flat: true });
  s.pen.form(rrect(164, 306, 90, 16, 6), "#3b3947");
  s.pen.form(rrect(78, 320, 30, 48, 3), "#3b3947");
  for (const [x, y, r] of [
    [112, 296, 18],
    [152, 274, 25],
    [208, 262, 32],
    [276, 258, 38],
  ] as const)
    s.pen.flat(ellipse(x, y, r, r * 0.78), "rgba(255,248,232,0.92)");
  s.pen.form(
    [
      [56, 424],
      [20, 458],
      [72, 452],
    ],
    "#3b3947",
  );
  for (const [x, r] of [
    [86, 22],
    [140, 22],
    [208, 30],
  ] as const) {
    s.pen.form(ellipse(x, 452 - r * 0.4, r), "#3b3947", { flat: true, w: 3 });
    s.pen.dot(x, 452 - r * 0.4, r * 0.3, "#d8b354");
  }
  for (const [x, y, w] of [
    [330, 352, 70],
    [8, 380, 44],
    [348, 396, 62],
    [2, 414, 38],
  ] as const)
    line(
      s,
      [
        [x, y],
        [x + w, y - w * 0.08],
      ],
      2.6,
      PAPER_WHITE,
    );
  type(s, s.lines[0]!, 24, 30, 372, 150, {
    font: "serif",
    weight: 900,
    color: "#fdf0cc",
    outline: "#23343c",
    max: 72,
    leading: 1.02,
  });
  rect(s, "#23343c", 0, 506, s.w, 88);
  type(s, s.lines[1]!, 24, 522, 372, 54, {
    font: "serif",
    italic: true,
    color: "#fdf0cc",
    max: 24,
  });
  frame(s, "#fdf0cc", 10, 4);
});

const SHADES = [
  "Bread",
  "Warm",
  "Shy",
  "Blond",
  "Hopeful",
  "Almost",
  "Nearly",
  "Nearlier",
  "Golden",
  "Yes",
  "Very Yes",
  "Still Yes",
  "Hmm",
  "Oh",
  "Oh Oh",
  "Oh No",
  "Brave",
  "Rustic",
  "Smoke",
  "Ash",
  "Charcoal",
  "Evidence",
  "Insurance",
  "Lawsuit",
] as const;

/** Brown from untouched to evidence: the steps are too small on purpose. */
function brown(t: number): string {
  const stops = [
    [244, 222, 174],
    [214, 159, 85],
    [176, 112, 52],
    [112, 66, 36],
    [34, 27, 24],
  ];
  const at = t * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(at));
  const mix = stops[i]!.map((v, k) => Math.round(v + (stops[i + 1]![k]! - v) * (at - i)));
  return `rgb(${mix.join(",")})`;
}

const shades = poster((s) => {
  rect(s, "#f8f6f0");
  type(s, "HYPERLOAF COLOUR SYSTEM", 24, 16, 372, 18, { weight: 700, max: 13, spacing: 0.2 });
  SHADES.forEach((name, i) => {
    const [x, y] = [24 + (i % 4) * 94, 42 + Math.floor(i / 4) * 80];
    rect(s, "#ffffff", x, y, 88, 75);
    s.c.strokeStyle = "#d5d1c6";
    s.c.lineWidth = 0.8;
    s.c.strokeRect(x, y, 88, 75);
    const crumb = brown(i / 23);
    s.pen.form(sliceShape(x + 44, y + 5, 52, 50), brown(Math.min(1, i / 23 + 0.14)), {
      flat: true,
      w: 0.8,
    });
    s.pen.flat(sliceShape(x + 44, y + 9, 43, 43), crumb);
    type(s, name, x + 3, y + 57, 82, 15, { weight: 700, max: 12 });
  });
  type(s, s.text.replace(". ", ".\n"), 24, 526, 372, 56, { weight: 900, max: 27 });
});

const rotation = poster((s) => {
  rect(s, "#eef1f4");
  frame(s, "#24304f", 12, 2);
  type(s, s.lines[0]!, 24, 30, 372, 52, { weight: 900, color: "#24304f", max: 38 });
  type(s, "PROCESS HL-SEC-004  ·  rev. 17", 24, 84, 372, 20, {
    font: "monospace",
    weight: 500,
    max: 13,
  });
  const [cx, cy, r] = [210, 302, 138];
  s.c.strokeStyle = "#4a7fc4";
  s.c.lineWidth = 26;
  s.c.beginPath();
  s.c.arc(cx, cy, r, -Math.PI / 2 + 0.42, Math.PI * 1.5 - 0.48);
  s.c.stroke();
  const end = Math.PI * 1.5 - 0.5;
  const on = (a: number, k: number): Pt => [cx + Math.cos(a) * k, cy + Math.sin(a) * k];
  s.pen.flat([on(end, r - 30), on(end, r + 30), on(end + 0.25, r)], "#4a7fc4");
  s.pen.form(ellipse(cx, cy - r, 42), PAPER_WHITE, { flat: true, w: 3 });
  fig(s, "key", cx - 32, cy - r - 32, 64);
  ["1. change", "2. distribute", "3. verify"].forEach((step, i) => {
    const [x, y] = on((i * Math.PI) / 2, r);
    s.pen.form(rrect(x - 48, y - 15, 96, 30, 4), PAPER_WHITE, { flat: true, w: 2 });
    type(s, step, x - 44, y - 11, 88, 22, { weight: 700, max: 13 });
  });
  // The guard, between two rotations.
  s.pen.form(rrect(cx - 46, cy + 24, 92, 56, 20), "#3c4766");
  s.pen.form(ellipse(cx, cy - 6, 40, 42), HUE.skin, { flat: true, w: 3 });
  s.pen.form(rrect(cx - 42, cy - 56, 84, 26, 8), "#24304f");
  s.pen.form(rrect(cx - 46, cy - 34, 92, 9, 3), INK, { flat: true });
  s.pen.dot(cx, cy - 45, 6, HUE.yellow);
  face(s.pen, cx, cy - 4, 26, "sleeping");
  for (const d of [-14, 14])
    line(
      s,
      smooth(
        [
          [cx + d - 8, cy + 8],
          [cx + d, cy + 12],
          [cx + d + 8, cy + 8],
        ],
        false,
      ),
      1.4,
      "#8a5a6a",
    );
  fig(s, "mug", cx + 34, cy + 40, 40);
  s.pen.form(rrect(40, 484, 340, 78, 8), "#24304f", { flat: true });
  type(s, s.lines[1]!.replace("arrive ", "arrive\n"), 52, 492, 316, 62, {
    weight: 800,
    color: PAPER_WHITE,
    max: 25,
  });
});

/** A round container with a face and two small feet, in the queue. */
function pod(s: Sheet, x: number, y: number, r: number): void {
  for (const d of [-0.4, 0.4])
    s.pen.form(rrect(x + d * r - 4, y + r * 0.8, 9, r * 0.5, 3), "#3b3947", { flat: true });
  s.pen.form(ellipse(x, y, r), HUE.teal);
  line(s, ellipse(x, y, r, r * 0.3, 0, 0.5), 1.2, "#2a6b68");
  face(s.pen, x, y - r * 0.2, r * 0.62, "worried");
}

const reaper = poster((s) => {
  rect(s, "#dfe3e6");
  // The aisle, and one rack.
  s.pen.flat(rrect(0, 392, 420, 90, 0), "#b9bec6");
  for (let x = -60; x < 520; x += 70)
    line(
      s,
      [
        [210 + (x - 210) * 0.45, 392],
        [x, 482],
      ],
      1.2,
      "#9aa0aa",
    );
  s.pen.form(rrect(18, 92, 104, 330, 6), "#4a4d63", { w: 3 });
  for (let y = 108; y < 400; y += 30) {
    s.pen.form(rrect(28, y, 84, 22, 2), "#2c2e3d", { flat: true, w: 1 });
    s.pen.dot(38, y + 11, 3, s.random() < 0.3 ? "#e2543f" : "#7ef0a0");
    s.pen.dot(48, y + 11, 3, "#7ef0a0");
  }
  // The bread scythe: a long handle and a serrated blade.
  s.pen.limb(
    [
      [318, 440],
      [290, 96],
    ],
    7,
    "#9c6b43",
  );
  const blade: Pt[] = [
    [292, 92],
    [240, 80],
    [180, 92],
    [138, 122],
  ];
  const teeth: Pt[] = [];
  for (let i = 1; i <= 14; i++) {
    const t = i / 15;
    const [x, y] = [140 + t * 152, 124 - Math.sin(t * Math.PI * 0.6) * 24];
    teeth.push([x - 4, y - 3], [x + 2, y + 6 - t * 3]);
  }
  s.pen.form([...smooth(blade.toReversed(), false), ...teeth.toReversed()], "#d5dbe3", {
    flat: true,
    w: 2.4,
  });
  // Black robe and hood, and the vest that the safety rules ask for.
  s.pen.form(
    smooth([
      [238, 104],
      [284, 136],
      [288, 210],
      [308, 330],
      [318, 438],
      [160, 438],
      [170, 318],
      [190, 210],
      [194, 138],
    ]),
    "#1b1a21",
    { flat: true, w: 3 },
  );
  s.pen.flat(ellipse(238, 164, 31, 37), "#050507");
  for (const d of [-12, 12]) s.pen.dot(238 + d, 160, 4.4, PAPER_WHITE);
  line(
    s,
    smooth(
      [
        [224, 180],
        [238, 188],
        [252, 180],
      ],
      false,
    ),
    2.4,
    PAPER_WHITE,
  );
  s.pen.form(
    [
      [196, 214],
      [226, 210],
      [238, 252],
      [252, 210],
      [282, 214],
      [294, 326],
      [184, 326],
    ],
    "#f4b321",
  );
  for (const y of [284, 304]) rect(s, "#dfe7ea", 190, y, 100, 9);
  s.pen.form(rrect(146, 262, 56, 76, 4), "#9c6b43");
  s.pen.form(rrect(152, 272, 44, 60, 2), PAPER_WHITE, { flat: true });
  s.pen.form(rrect(162, 256, 24, 12, 3), "#c3ccd6");
  for (let y = 284; y < 326; y += 12) {
    line(
      s,
      [
        [158, y],
        [180, y],
      ],
      1.2,
      "#6d6a78",
    );
    s.pen.dot(189, y, 2.6, RED);
  }
  for (const [x, y] of [
    [196, 318],
    [304, 262],
  ] as const)
    s.pen.form(ellipse(x, y, 11), "#e9e4da", { flat: true });
  pod(s, 334, 422, 27);
  pod(s, 376, 394, 20);
  pod(s, 388, 444, 17);
  type(s, s.lines[0]!, 130, 14, 270, 62, {
    font: "monospace",
    weight: 900,
    color: RED,
    max: 72,
    align: "right",
  });
  rect(s, "#1b1a21", 0, 482, 420, 112);
  type(s, s.lines[1]!, 30, 498, 360, 74, {
    font: "serif",
    italic: true,
    color: PAPER_WHITE,
    max: 34,
  });
});

const costume = poster((s) => {
  rect(s, "#d9dccf");
  for (let y = 80, cm = 200; y < 450; y += 37, cm -= 10) {
    line(
      s,
      [
        [0, y],
        [420, y],
      ],
      1,
      "#8b8f80",
    );
    type(s, String(cm), 8, y - 16, 30, 14, { font: "monospace", max: 11, align: "left" });
  }
  type(s, "IDENTITY PARADE", 60, 24, 300, 34, { weight: 900, color: "#3a3d33", max: 28 });
  ["BILLING", "MAILER", "CONSOLE"].forEach((name, i) => {
    const x = 80 + i * 130;
    for (const d of [-22, 22]) {
      s.pen.limb(
        [
          [x + d, 366],
          [x + d, 430],
        ],
        8,
        "#6b4a2a",
      );
      s.pen.form(ellipse(x + d + 4, 434, 17, 8), "#2c2a33", { flat: true });
    }
    slice(s, x, 196, 116, 180);
    face(s.pen, x, 260, 34, i === 1 ? "worried" : "neutral");
    // The same moustache from the same shop, stuck on a little differently.
    const [my, turn] = [284 + [0, 2, -2][i]!, [-0.08, 0.02, 0.11][i]!];
    s.c.save();
    s.c.translate(x, my);
    s.c.rotate(turn);
    for (const d of [-1, 1])
      s.pen.flat(
        smooth([
          [0, -4],
          [d * 16, -9],
          [d * 28, -2],
          [d * 40, -10],
          [d * 34, 7],
          [d * 16, 9],
          [0, 4],
        ]),
        "#1d1a22",
      );
    s.c.restore();
    s.pen.form(rrect(x - 56, 312, 112, 46, 3), "#23222a", { flat: true, w: 2 });
    type(s, name, x - 50, 318, 100, 24, {
      font: "monospace",
      weight: 900,
      color: PAPER_WHITE,
      max: 22,
    });
    type(s, "app: toast", x - 50, 342, 100, 12, { font: "monospace", color: "#b9b6c0", max: 10 });
    for (const d of [-1, 1]) s.pen.form(ellipse(x + d * 56, 334, 10), "#d99f5c", { flat: true });
    type(s, String(i + 1), x - 20, 446, 40, 24, { weight: 900, max: 22 });
  });
  rect(s, "#3a3d33", 0, 480, 420, 114);
  type(s, s.text.replace(", ", ",\n"), 22, 494, 376, 84, {
    weight: 900,
    color: "#ffd45c",
    max: 36,
  });
});

/** Matte black with a white slogan and a slice that keeps its shades on. */
const darkMug = mug((s) => {
  s.pen.flat(rrect(62, 2, 116, 81, 8), "#17161d");
  const style = { weight: 900, color: "#f2f0ea" };
  type(s, "I SURVIVED", 68, 7, 104, 16, { ...style, max: 14 });
  type(s, "LIGHT MODE", 68, 62, 104, 17, { ...style, max: 15, color: "#ffd45c" });
  fig(s, "toast", 99, 21, 42, { mood: "sunglasses" });
  for (const [x, y] of [
    [76, 32],
    [163, 27],
    [80, 52],
    [159, 50],
  ] as const) {
    s.pen.dot(x, y, 1.1, "#f2f0ea");
    for (const [dx, dy] of [
      [3.4, 0],
      [0, 3.4],
    ] as const)
      line(
        s,
        [
          [x - dx, y - dy],
          [x + dx, y + dy],
        ],
        0.4,
        "#f2f0ea",
      );
  }
});

const alive = sticker(100, 70, (s) => {
  s.pen.flat(rrect(0, 0, 100, 70, 10), "#ffffff");
  s.pen.flat(rrect(2.5, 2.5, 95, 65, 8), "#1d3a33");
  speckle(s, 80, 0.5, 0.1, 0.1);
  const mono = { font: "monospace", weight: 900, color: "#8ef0a0", max: 9.4 };
  type(s, s.lines[0]!, 7, 6, 86, 11, mono);
  type(s, s.lines[1]!, 7, 17, 86, 11, mono);
  // The pulse of a probe that asks once too often.
  s.pen.line(
    [
      [7, 37],
      [26, 37],
      [31, 30],
      [37, 46],
      [42, 37],
      [57, 37],
      [62, 31],
      [68, 44],
      [72, 37],
      [93, 37],
    ],
    1.3,
    "#8ef0a0",
  );
  type(s, s.lines[2]!, 7, 49, 86, 13, { weight: 900, color: "#ff8f7a", max: 8 });
});

export const FRIDAY: Readonly<Record<string, Art>> = {
  "friday-calendar": calendar,
  "friday-track-poster": train,
  "friday-shades": shades,
  "friday-rotation": rotation,
  "friday-reaper": reaper,
  "friday-costume": costume,
  "friday-dark-mug": darkMug,
  "friday-alive-sticker": alive,
};
