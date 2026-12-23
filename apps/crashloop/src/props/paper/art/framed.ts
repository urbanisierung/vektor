/** Framed things: stitched cloth, a photo print, certificates and a calendar. */
import { motif, ROSE, stitched, cross } from "./stitch";
import {
  type Art,
  ellipse,
  fig,
  frame,
  HUE,
  line,
  note,
  PAPER_WHITE,
  poster,
  type Pt,
  rect,
  rrect,
  type Sheet,
  smooth,
  speckle,
  tape,
  type,
} from "./kit";
import { potato } from "./shapes";

const FLOSS = { r: "#c7384a", R: "#f07a8c", g: "#4f8a46", G: "#7fb45a" };

function linen(s: Sheet, color: string): void {
  rect(s, color);
  for (let x = 0; x < s.w; x += 2.2) rect(s, "rgba(120,95,60,0.09)", x, 0, 0.8, s.h);
  for (let y = 0; y < s.h; y += 2.2) rect(s, "rgba(255,255,255,0.14)", 0, y, s.w, 0.8);
}

/** A gilded frame around whatever is inside; returns nothing, paints over the edge. */
function gilt(s: Sheet, width: number): void {
  for (const [inset, w, color] of [
    [width / 2, width, "#b8892f"],
    [width * 0.22, width * 0.2, "#f0d27a"],
    [width * 0.6, width * 0.12, "#7a5416"],
    [width * 0.92, width * 0.18, "#e8c25c"],
  ] as const)
    frame(s, color, inset, w);
  for (const [x, y] of [
    [width / 2, width / 2],
    [s.w - width / 2, width / 2],
    [width / 2, s.h - width / 2],
    [s.w - width / 2, s.h - width / 2],
  ] as const)
    s.pen.form(ellipse(x, y, width * 0.42), "#d9ab44", { w: 1.5 });
}

function seal(s: Sheet, x: number, y: number, r: number, color: string, text: string): void {
  for (const d of [-1, 1])
    s.pen.form(
      [
        [x + d * r * 0.1, y],
        [x + d * r * 0.9, y + r * 1.9],
        [x + d * r * 0.5, y + r * 1.6],
        [x + d * r * 0.2, y + r * 2],
        [x - d * r * 0.4, y + r * 0.4],
      ],
      "#a8322a",
    );
  const star: Pt[] = ellipse(x, y, r).map(([a, b], i) =>
    i % 2 ? [x + (a - x) * 0.88, y + (b - y) * 0.88] : [a, b],
  );
  s.pen.form(star, color, { w: 1.6 });
  s.pen.line(ellipse(x, y, r * 0.66), 1.2, "#7a5416", true);
  type(s, text, x - r * 0.6, y - r * 0.5, r * 1.2, r, {
    font: "serif",
    weight: 900,
    color: "#5a3c10",
    max: r * 0.34,
  });
}

function signature(s: Sheet, x: number, y: number, w: number): void {
  const p: Pt[] = Array.from({ length: 30 }, (_, i) => [
    x + (i / 30) * w,
    y - 4 - Math.sin(i * 1.1) * 9 * s.random() - i * 0.2,
  ]);
  line(s, smooth(p, false, 3), 1.4, "#2b3f8c");
  line(
    s,
    [
      [x - 6, y + 4],
      [x + w + 6, y + 4],
    ],
    1,
    "#4a4350",
  );
}

export const FRAMED: Readonly<Record<string, Art>> = {
  "ada-where-tattoo": poster(
    (s) => {
      // A wooden hoop with cloth in it; round, so the corners stay clear.
      s.pen.flat(ellipse(150, 154, 144), "#9a6b3c");
      s.pen.flat(ellipse(150, 154, 137), "#c99a62");
      s.c.save();
      s.c.beginPath();
      s.c.arc(150, 154, 130, 0, Math.PI * 2);
      s.c.clip();
      linen(s, "#efe6d0");
      stitched(s.c, s.random, s.lines[0]!, 150, 100, 2.9, "#2f416b");
      stitched(s.c, s.random, s.lines[1]!, 150, 138, 3.1, "#a8324a");
      for (const [x, y] of [
        [54, 62],
        [136, 40],
        [220, 62],
        [62, 188],
        [138, 218],
      ] as const)
        motif(s.c, s.random, ROSE, x, y, 3.2, FLOSS);
      // One rose has been deleted: its holes and a loose thread are left.
      ROSE.forEach((row, j) =>
        [...row].forEach((k, i) => {
          if (k !== ".") s.pen.dot(212 + i * 3.2, 188 + j * 3.2, 0.6, "#a8997c");
        }),
      );
      line(
        s,
        smooth(
          [
            [226, 208],
            [244, 222],
            [232, 236],
            [252, 250],
          ],
          false,
        ),
        1.1,
        "#c7384a",
      );
      s.c.restore();
      s.pen.line(ellipse(150, 154, 130), 1.2, "#5a3a22", true);
      s.pen.form(rrect(136, 2, 28, 18, 3), HUE.steel);
    },
    { width: 300, height: 300, density: 2, aged: false },
  ),

  "customers-grandma-sampler": poster(
    (s) => {
      linen(s, "#f1e8d2");
      // The border is eleven years of uptime, with one bad day.
      const d = 6.2;
      const [nx, ny] = [58, 40];
      const path: [number, number][] = [];
      for (let i = 0; i < nx; i++) path.push([i, 0]);
      for (let j = 1; j < ny; j++) path.push([nx - 1, j]);
      for (let i = nx - 2; i >= 0; i--) path.push([i, ny - 1]);
      for (let j = ny - 2; j > 0; j--) path.push([0, j]);
      path.forEach(([i, j], n) => {
        const bad = n === 37;
        cross(s.c, s.random, 30 + i * d, 36 + j * d, d, bad ? "#d1202c" : "#4f8a46");
      });
      stitched(s.c, s.random, s.lines[0]!, 210, 74, 3.9, "#2f416b");
      stitched(s.c, s.random, s.lines[1]!, 210, 124, 3.9, "#a8324a");
      for (const x of [62, 180, 298]) motif(s.c, s.random, ROSE, x, 184, 6.6, FLOSS);
      // Two slices, popped.
      const slice = [
        ".bbbbbb.",
        "bttttttb",
        "bttttttb",
        ".bttttb.",
        ".bttttb.",
        ".bttttb.",
        ".bbbbbb.",
      ];
      for (const x of [133, 250])
        motif(s.c, s.random, slice, x, 200, 4.6, { b: "#8a5a2a", t: "#e8b25c" });
      gilt(s, 22);
    },
    { width: 420, height: 320, density: 2, aged: false },
  ),

  "ada-grandma-photo": poster(
    (s) => {
      rect(s, "#f3ecdc");
      // The sitter, lit like an old master.
      const g = s.c.createRadialGradient(92, 82, 10, 100, 110, 120);
      g.addColorStop(0, "#8a6238");
      g.addColorStop(1, "#1c120c");
      s.c.fillStyle = g;
      s.c.fillRect(28, 28, 130, 184);
      fig(s, "toaster", 33, 62, 120, { mood: "calm" });
      // A lace doily on its head.
      for (let i = 0; i <= 10; i++)
        s.pen.form(ellipse(64 + i * 5.8, 103 + Math.abs(i - 5) * 1.6, 5), PAPER_WHITE, { w: 0.6 });
      s.pen.form(
        smooth([
          [62, 102],
          [72, 92],
          [93, 88],
          [114, 92],
          [124, 102],
          [93, 98],
        ]),
        PAPER_WHITE,
        { w: 0.8 },
      );
      for (let i = 0; i < 9; i++) s.pen.dot(72 + i * 5.3, 98 - Math.sin((i / 8) * 3.14) * 5, 1.3);
      const serif = { font: "serif", color: "#3a2a18" };
      type(s, s.lines[0]!.replace("of ", "of\n"), 166, 34, 108, 62, {
        ...serif,
        weight: 900,
        max: 19,
      });
      const months = `${s.lines[1]!} ${s.lines[2]!}`.split(" ");
      // Every month a winner. There is one customer.
      months.forEach((m, i) => {
        const [x, y] = [168 + (i % 3) * 36, 104 + Math.floor(i / 3) * 27];
        type(s, m, x, y, 34, 14, { ...serif, max: 12, weight: 700 });
        s.pen.form(ellipse(x + 17, y + 19, 5), "#d9b354", { w: 0.7 });
        s.pen.dot(x + 17, y + 19, 2, "#a8322a");
      });
      gilt(s, 22);
    },
    { width: 300, height: 240, density: 2.4, aged: false },
  ),

  "potato-certificate": poster(
    (s) => {
      rect(s, "#f6eed6");
      speckle(s, 900, 1.6, 0.08, 0.2);
      frame(s, "#8a6a2a", 20, 12);
      frame(s, "#8a6a2a", 34, 1.6);
      for (let x = 44; x < 560; x += 13) for (const y of [20, 400]) s.pen.dot(x, y, 2.4, "#f0d27a");
      const serif = { font: "serif", color: "#2c2438" };
      type(s, s.lines[0]!, 50, 46, 494, 64, {
        ...serif,
        weight: 700,
        spacing: 0.14,
        max: 52,
      });
      type(s, s.lines[1]!, 190, 126, 350, 34, { ...serif, italic: true, weight: 400, max: 25 });
      type(s, s.lines[2]!, 190, 166, 350, 74, { ...serif, weight: 900, color: "#7a3b1e", max: 66 });
      type(s, s.lines[3]!, 190, 246, 350, 36, { ...serif, italic: true, weight: 400, max: 27 });
      s.pen.form(ellipse(115, 210, 70, 88), "#8a6a2a");
      s.pen.form(ellipse(115, 210, 60, 78), "#4b5f76", { flat: true });
      potato(s, 115, 214, 56);
      // Its best tie, for the photo.
      s.pen.form(
        [
          [96, 258],
          [115, 266],
          [134, 258],
          [134, 276],
          [115, 268],
          [96, 276],
        ],
        "#a8322a",
      );
      signature(s, 76, 356, 150);
      type(s, s.lines[4]!, 56, 362, 200, 28, { ...serif, weight: 700, max: 18 });
      seal(s, 505, 326, 44, "#d9b354", "OFFICIAL\nSPUD");
    },
    { width: 594, height: 420, density: 1.2 },
  ),

  "td-toast-yaml": poster(
    (s) => {
      rect(s, "#fbf6ea");
      frame(s, "#c08a9a", 12, 10);
      frame(s, "#c08a9a", 24, 1.4);
      const [kind, meta, name, spec, side] = s.lines as [string, string, string, string, string];
      const mono = { font: "monospace", weight: 700, align: "left" as const, color: "#2c2438" };
      type(s, kind, 44, 36, 330, 40, { ...mono, max: 30, weight: 900 });
      [meta, name, spec, side].forEach((row, i) =>
        type(s, row, i % 2 ? 62 : 42, 94 + i * 34, 232, 30, { ...mono, max: 19 }),
      );
      // The newborn, in its bonnet.
      s.pen.form(ellipse(348, 134, 50, 62), "#f4c6cf", { flat: true });
      fig(s, "toast", 298, 90, 100, { mood: "sleeping" });
      s.pen.form(
        smooth([
          [314, 106],
          [324, 82],
          [348, 74],
          [372, 82],
          [382, 106],
          [348, 94],
        ]),
        PAPER_WHITE,
      );
      s.pen.form(ellipse(348, 76, 8), "#f4a9bb");
      signature(s, 52, 262, 140);
      note(s, "mum & dad: the toaster", {
        hand: "neat",
        x: 52,
        y: 265,
        size: 8,
        color: "#2b3f8c",
      });
      seal(s, 330, 230, 34, "#d9b354", "No.\n4117");
      fig(s, "donut", 232, 224, 44, { mood: "happy" });
    },
    { width: 420, height: 297, density: 1.6 },
  ),

  "season-calendar": poster((s) => {
    rect(s, "#f7f5ee");
    for (let x = 30; x < 400; x += 24) {
      s.pen.dot(x, 18, 5, "#4a4350");
      s.pen.limb(
        [
          [x, 18],
          [x + 3, 2],
        ],
        3,
        HUE.steel,
      );
    }
    // Four little pictures for four passwords and one half hour of freedom.
    const rows = s.lines.map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 2)]);
    const tones = ["#8cc265", "#f2b134", "#d9713c", "#c7322a"];
    rows.forEach(([date, what], i) => {
      const y = 36 + i * 137;
      const [day, ...month] = date!.split(" ");
      s.pen.form(rrect(24, y, 100, 122, 8), PAPER_WHITE, { flat: true });
      rect(s, tones[i]!, 27, y + 3, 94, 34);
      type(s, month.join(" "), 28, y + 5, 92, 30, { weight: 900, color: PAPER_WHITE, max: 24 });
      type(s, day!, 28, y + 42, 92, 74, { weight: 900, max: 68 });
      type(
        s,
        what!.replace(/ \(/, "\n(").replace(", ", ",\n").replace(" to ", "\nto "),
        140,
        y + 6,
        160,
        110,
        {
          weight: 800,
          align: "left",
          max: 27,
          leading: 1.2,
        },
      );
    });
    fig(s, "umbrella", 312, 52, 84);
    fig(s, "sun", 310, 188, 92, { mood: "sunglasses" });
    fig(s, "mug", 312, 326, 84, { mood: "calm", color: "#d9713c" });
    fig(s, "balloon", 310, 456, 96, { mood: "panicking" });
    line(
      s,
      smooth(
        [
          [22, 460],
          [120, 444],
          [134, 510],
          [110, 572],
          [20, 560],
          [12, 500],
          [34, 456],
        ],
        false,
      ),
      4,
      "#c7322a",
    );
    note(s, "!!!", { hand: "marker", x: 132, y: 452, size: 20, color: "#c7322a" });
    tape(s, 210, 30, 60, 0.05);
  }),
};
