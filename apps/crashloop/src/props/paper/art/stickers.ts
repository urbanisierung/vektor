/** Stickers, labels and tags. Transparent around their cut. */
import {
  type Art,
  ellipse,
  fig,
  HUE,
  INK,
  line,
  note,
  PAPER_WHITE,
  type Pt,
  rect,
  rrect,
  type Sheet,
  sticker,
  tape,
  type,
} from "./kit";

/** White die-cut border and a coloured face inside it. */
function cut(s: Sheet, points: (inset: number) => Pt[], color: string, edge = 2.6): void {
  s.pen.flat(points(0), "#ffffff");
  s.pen.flat(points(edge), color);
  s.pen.line(points(edge), s.pen.w, INK, true);
  s.pen.line(points(0.2), 0.3, "#c9c5bd", true);
}
const box =
  (w: number, h: number, r: number) =>
  (k: number): Pt[] =>
    rrect(k, k, w - 2 * k, h - 2 * k, Math.max(0.5, r - k));
const disc =
  (d: number) =>
  (k: number): Pt[] =>
    ellipse(d / 2, d / 2, d / 2 - k - 0.3);

const tick = (s: Sheet, x: number, y: number, size: number, color: string): void =>
  s.pen.limb(
    [
      [x, y],
      [x + size * 0.35, y + size * 0.35],
      [x + size, y - size * 0.55],
    ],
    size * 0.16,
    color,
  );

/** A paper tag on a string, tied through its hole. */
function tag(s: Sheet, color: string): void {
  const p: Pt[] = [
    [14, 3],
    [s.w - 2, 3],
    [s.w - 2, s.h - 3],
    [14, s.h - 3],
    [2, s.h - 14],
    [2, 14],
  ];
  s.pen.flat(p, color);
  s.pen.line(p, 0.5, "#8a7750", true);
  s.pen.dot(10, s.h / 2, 3, "#5a4a30");
  line(
    s,
    [
      [10, s.h / 2],
      [4, s.h / 2 - 8],
      [0, 2],
    ],
    0.6,
    "#8a5a34",
  );
}

export const STICKERS: Readonly<Record<string, Art>> = {
  "ada-green-light": sticker(100, 64, (s) => {
    cut(s, box(100, 64, 9), "#eaf6dd");
    // The lamp is delighted. The machine behind it is not asked.
    fig(s, "server-rack", 62, 4, 36, { mood: "panicking" });
    fig(s, "fire", 76, 17, 20);
    fig(s, "fire", 60, 24, 14);
    for (const [r, a] of [
      [22, 0.18],
      [17, 0.3],
    ] as const)
      s.pen.flat(ellipse(27, 23, r), `rgba(80,220,90,${a})`);
    s.pen.form(rrect(19, 29, 16, 9, 2), HUE.steel);
    s.pen.form(ellipse(27, 21, 12), "#5fd25f");
    s.pen.dot(23, 19, 1.6);
    s.pen.dot(31, 19, 1.6);
    line(
      s,
      [
        [22, 24],
        [27, 27.5],
        [32, 24],
      ],
      1,
    );
    type(s, s.text, 6, 43, 88, 15, { weight: 900, color: "#1f6b2c", outline: PAPER_WHITE, max: 9 });
  }),

  "ada-hello-badges": sticker(90, 62, (s) => {
    cut(s, box(90, 62, 7), "#d8402f", 2);
    type(s, s.lines[0]!, 6, 3, 78, 13, { weight: 900, color: PAPER_WHITE, max: 14, spacing: 0.1 });
    type(s, s.lines[1]!, 6, 16, 78, 7, { color: PAPER_WHITE, max: 6, weight: 500 });
    rect(s, PAPER_WHITE, 2.4, 25, 85.2, 29);
    note(s, s.lines[2]!.replace("console-backend", "console-\nbackend"), {
      hand: "marker",
      x: 45,
      y: 26.5,
      size: 7.6,
      width: 82,
      align: "center",
      color: "#1c2340",
    });
  }),

  "ada-keep-labels": sticker(72, 30, (s) => {
    cut(s, box(72, 30, 4), "#1f1d24", 1.6);
    // Label tape: raised letters, a light edge above and a dark one below.
    for (const [dy, color] of [
      [-0.6, "#6d6a78"],
      [0.8, "#000000"],
      [0, "#f4f2ec"],
    ] as const)
      type(s, s.text, 6, 4 + dy, 60, 22, {
        weight: 900,
        font: "monospace",
        color,
        spacing: 0.22,
        max: 21,
      });
    tape(s, 66, 3, 14, 0.7);
  }),

  "ada-green-sticker": sticker(64, 64, (s) => {
    cut(s, disc(64), "#3f9a55");
    s.pen.flat(ellipse(32, 32, 22), "#f4f2e6");
    // Punched months, as on a real inspection badge.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      s.pen.dot(32 + Math.cos(a) * 25.5, 32 + Math.sin(a) * 25.5, i === 3 ? 2.2 : 1, "#f4f2e6");
    }
    const [word] = s.lines[0]!.split(" ");
    type(s, word!, 15, 14.5, 34, 10, { weight: 900, color: "#1f5b30", max: 7.4 });
    tick(s, 24, 30, 16, "#2f8a47");
    note(s, s.lines[1]!, {
      hand: "ballpoint",
      x: 32,
      y: 38,
      size: 6.4,
      align: "center",
      color: "#1c2f7a",
    });
  }),

  "chair-labels": sticker(84, 28, (s) => {
    cut(s, box(84, 28, 5), "#f4f2ea", 1.4);
    // A tiny chair, so that nobody takes it for a plant.
    s.pen.limb(
      [
        [9, 5],
        [9, 23],
      ],
      1.8,
      HUE.brown,
    );
    s.pen.limb(
      [
        [9, 15],
        [19, 15],
        [19, 23],
      ],
      1.8,
      HUE.brown,
    );
    type(s, s.text, 23, 5, 57, 18, { font: "monospace", weight: 800, max: 11 });
  }),

  "good-night-tag": sticker(96, 46, (s) => {
    tag(s, "#e9dcb8");
    note(s, s.text, {
      hand: "neat",
      x: 54,
      y: 13,
      size: 11,
      align: "center",
      color: "#2b3566",
    });
    tape(s, 84, 6, 20, 0.5);
  }),

  "good-night-tags": sticker(100, 52, (s) => {
    tag(s, "#dfe3ee");
    fig(s, "moon", 66, 3, 30, { mood: "sleeping" });
    note(s, s.text, { hand: "neat", x: 16, y: 26, size: 9.5, color: "#2b3566" });
    fig(s, "server-rack", 17, 4, 22, { mood: "sleeping" });
    type(s, "z z z", 38, 6, 26, 10, { italic: true, color: "#5a6390", max: 8 });
  }),

  "desk-sticker": sticker(130, 52, (s) => {
    cut(s, box(130, 52, 8), "#26222e", 2.4);
    for (const [x, size] of [
      [1, 30],
      [18, 17],
      [99, 30],
      [90, 18],
    ] as const)
      fig(s, "fire", x, 50 - size, size);
    type(s, s.lines[0]!, 8, 6, 114, 15, {
      weight: 900,
      color: PAPER_WHITE,
      outline: INK,
      max: 11,
    });
    type(s, s.lines[1]!, 8, 23, 114, 22, {
      weight: 900,
      italic: true,
      color: "#ffd45c",
      outline: INK,
      max: 12,
    });
  }),

  "noc-green": sticker(170, 66, (s) => {
    cut(s, box(170, 66, 6), "#14202a", 2.4);
    for (let i = 0; i < 9; i++) {
      s.pen.flat(rrect(8 + i * 17.4, 7, 14, 11, 1.5), "#38c26a");
      tick(s, 11.5 + i * 17.4, 13, 7, "#0d3b1f");
    }
    type(s, s.text, 8, 22, 122, 38, {
      weight: 800,
      color: PAPER_WHITE,
      align: "left",
      max: 12,
      leading: 1.3,
    });
    // The cable, very unplugged.
    s.pen.limb(
      [
        [144, 19],
        [142, 36],
        [150, 45],
        [146, 52],
      ],
      3,
      HUE.grey,
    );
    s.pen.form(rrect(140, 51, 11, 9, 1.5), HUE.steel);
    s.pen.form(rrect(154, 46, 11, 14, 1.5), HUE.dark);
    for (const y of [50, 55]) s.pen.dot(159.5, y, 1.4);
  }),

  "operator-robot-badge": sticker(100, 68, (s) => {
    cut(s, box(100, 68, 7), "#2f6fc4", 2);
    type(s, s.lines[0]!, 6, 5, 88, 15, { weight: 900, color: PAPER_WHITE, max: 8.6 });
    rect(s, PAPER_WHITE, 2.4, 22, 95.2, 36);
    type(s, s.lines[1]!, 7, 26, 86, 28, { font: "monospace", weight: 800, max: 14 });
    for (const x of [8, 92]) s.pen.form(ellipse(x, 63, 2.2), HUE.steel, { w: 0.5 });
  }),

  "platform-latest": sticker(86, 56, (s) => {
    cut(s, box(86, 56, 6), "#f7c53d", 2.4);
    s.c.save();
    s.c.beginPath();
    s.c.rect(3, 42, 80, 11);
    s.c.clip();
    for (let x = -6; x < 90; x += 10)
      s.pen.flat(
        [
          [x, 54],
          [x + 5, 54],
          [x + 16, 42],
          [x + 11, 42],
        ],
        INK,
      );
    s.c.restore();
    type(s, s.text, 6, 9, 56, 28, { font: "monospace", weight: 900, max: 22 });
    // One of the nine ticks.
    fig(s, "clock", 61, 8, 22, { mood: "smug" });
  }),

  "storage-retain": sticker(130, 56, (s) => {
    cut(s, box(130, 56, 5), "#f6e7c1", 2);
    // Elephants never forget either.
    fig(s, "elephant", 4, 4, 48, { mood: "calm" });
    const [key, value] = s.text.split(" ");
    type(s, key!, 54, 8, 70, 16, { font: "monospace", weight: 700, align: "left", max: 11 });
    type(s, value!, 54, 25, 70, 24, {
      font: "monospace",
      weight: 900,
      align: "left",
      color: "#a8322a",
      max: 19,
    });
  }),

  "nodes-someone-else": sticker(140, 84, (s) => {
    cut(s, box(140, 84, 14), "#9fd4e0", 2.6);
    // The cloud, and what hangs out of it.
    s.pen.form(rrect(108, 30, 22, 48, 1), PAPER_WHITE);
    for (let y = 46; y < 72; y += 5)
      line(
        s,
        [
          [111, y],
          [121 + (y % 3) * 2, y],
        ],
        0.8,
        "#8b8794",
      );
    type(s, "€", 110, 68, 18, 9, { weight: 900, max: 9 });
    fig(s, "cloud", 94, 2, 44, { mood: "smug" });
    type(s, s.lines[0]!, 8, 10, 86, 20, { weight: 900, align: "left", max: 9 });
    type(s, s.lines[1]!.replace("ONLY ", "ONLY\n"), 8, 34, 96, 42, {
      weight: 900,
      align: "left",
      color: "#8c2a22",
      max: 11,
      leading: 1.25,
    });
  }),

  "legacy-machine-label": sticker(170, 118, (s) => {
    // A riveted rating plate from when things were made to last.
    s.pen.form(rrect(1, 1, 168, 116, 7), "#c9cdd2", { flat: true, w: 1.2 });
    for (let i = 0; i < 150; i++)
      rect(s, "rgba(255,255,255,0.35)", s.random() * 150 + 6, s.random() * 108 + 4, 14, 0.3);
    s.pen.line(rrect(6, 6, 158, 106, 4), 0.7, "#4a4a55", true);
    for (const [x, y] of [
      [11, 11],
      [159, 11],
      [11, 107],
      [159, 107],
    ] as const)
      s.pen.form(ellipse(x, y, 3), HUE.steel, { w: 0.6 });
    rect(s, "#232228", 18, 9, 134, 21);
    const serif = { font: "serif", color: "#24222a" };
    type(s, s.lines[0]!, 20, 10, 130, 19, {
      ...serif,
      weight: 900,
      color: "#e9e6da",
      max: 14,
    });
    const left = { ...serif, weight: 700, align: "left" as const, max: 9.6 };
    type(s, s.lines[1]!, 16, 34, 140, 15, left);
    type(s, s.lines[2]!, 16, 50, 140, 15, left);
    note(s, "?", { hand: "marker", x: 118, y: 46, size: 9, color: "#1c2340" });
    type(s, `${s.lines[3]!}\n${s.lines[4]!}`, 18, 70, 134, 36, {
      ...serif,
      weight: 900,
      color: "#8c2a22",
      max: 12,
    });
  }),
};
