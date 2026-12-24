/** Pictures for the boards, the sign and the screen that others draw: they call `artFor(id).scene`. */
import type { Ctx, Random } from "../../types";
import type { Art, Box, Sheet } from "./kit";
import { ellipse, line, note, type Pt, rrect, sheetOf, smooth, type } from "./kit";

const INK = "#23252c";
const RED = "#b3231b";
const BLUE = "#1f4bb0";

/** Draws in a space of 300 x 360, fitted into the box that the board gives. */
function scene(paint: (s: Sheet) => void, w = 300, h = 360): Art {
  return {
    width: w,
    height: h,
    density: 2,
    scene(c: Ctx, box: Box, random: Random) {
      const k = Math.min(box.width / w, box.height / h);
      c.save();
      c.translate(box.x + (box.width - w * k) / 2, box.y + (box.height - h * k) / 2);
      c.scale(k, k);
      paint(sheetOf(c, random, "", w, h, 3));
      c.restore();
    },
  };
}

const arrow = (s: Sheet, a: Pt, b: Pt, color: string, w = 3): void => {
  line(s, [a, b], w, color);
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (const d of [2.6, -2.6])
    line(s, [b, [b[0] + 12 * Math.cos(t + d), b[1] + 12 * Math.sin(t + d)]], w, color);
};
const hand = (s: Sheet, text: string, x: number, y: number, size: number, color = INK): void => {
  note(s, text, { hand: "marker", x, y, size, color, align: "center" });
};

/** A robot of five lines. */
function bot(s: Sheet, x: number, y: number, k: number): void {
  line(s, rrect(x - 9 * k, y, 18 * k, 14 * k, 3), 2, INK);
  for (const d of [-4, 4]) s.pen.dot(x + d * k, y + 6 * k, 1.8 * k);
  line(
    s,
    [
      [x, y],
      [x, y - 5 * k],
    ],
    2,
    INK,
  );
  s.pen.dot(x, y - 6 * k, 2 * k, RED);
  line(s, rrect(x - 6 * k, y + 16 * k, 12 * k, 9 * k, 2), 2, INK);
}

export const BOARDS: Readonly<Record<string, Art>> = {
  "suspects-board": scene((s) => {
    // Index cards, red wool, and all of it leads to one card.
    const cards: [string, number, number][] = [
      ["MARVIN", 56, 40],
      ["PRIYA", 150, 26],
      ["BOB", 246, 44],
      ["OLAF", 40, 130],
      ["UTE", 262, 134],
      ["CHAD", 44, 232],
      ["BOTTY", 258, 236],
      ["DANA", 70, 318],
    ];
    const card = (text: string, x: number, y: number, w = 68) => {
      s.pen.form(rrect(x - w / 2, y - 22, w, 44, 2), "#fbf6e2", { flat: true, w: 1.6 });
      hand(s, text, x, y - 6, 13);
      s.pen.dot(x, y - 17, 5, RED);
    };
    for (const [, x, y] of cards)
      line(
        s,
        [
          [x, y - 17],
          [150, 164],
        ],
        2,
        RED,
      );
    for (const [name, x, y] of cards) card(name, x, y);
    card("DNS", 150, 180, 92);
    s.pen.line(ellipse(150, 178, 66, 40), 4, RED, true);
    card("?", 226, 320, 50);
  }),

  "warroom-strategy": scene((s) => {
    hand(s, "step 3:", 150, 4, 18, RED);
    const cloud = smooth([
      [80, 190],
      [66, 150],
      [102, 130],
      [130, 100],
      [176, 112],
      [218, 108],
      [236, 150],
      [228, 196],
      [190, 222],
      [146, 214],
      [110, 226],
    ]);
    line(s, [...cloud, cloud[0]!], 5, INK);
    hand(s, "???", 154, 150, 34);
    for (const [a, b] of [
      [
        [20, 60],
        [84, 128],
      ],
      [
        [150, 40],
        [150, 96],
      ],
      [
        [284, 66],
        [230, 122],
      ],
      [
        [10, 170],
        [56, 172],
      ],
      [
        [290, 190],
        [246, 180],
      ],
      [
        [36, 280],
        [90, 226],
      ],
    ] as const)
      arrow(s, a, b, BLUE, 4);
    // One thing comes out.
    arrow(s, [186, 228], [226, 290], INK, 4);
    hand(s, "?", 246, 286, 40, RED);
    hand(s, "DO NOT WIPE\n(2019)", 104, 294, 15, RED);
  }),

  "td-org-chart": scene((s) => {
    for (let i = 0; i < 3; i++) bot(s, 90 + i * 60, 12, 1.4);
    for (let i = 0; i < 6; i++) bot(s, 40 + i * 44, 98, 1.1);
    for (let i = 0; i < 9; i++) bot(s, 22 + i * 32, 184, 0.85);
    // Everything points upwards.
    for (const x of [62, 150, 238]) {
      arrow(s, [x, 176], [x, 140], BLUE);
      arrow(s, [x + 14, 90], [x + 6, 58], BLUE);
      arrow(s, [x, 290], [x + (150 - x) * 0.2, 224], BLUE);
    }
    // The bread, untouched.
    const slice = smooth([
      [126, 350],
      [124, 320],
      [116, 310],
      [130, 298],
      [150, 295],
      [170, 298],
      [184, 310],
      [176, 320],
      [174, 350],
    ]);
    line(s, [...slice, slice[0]!], 4, "#8a5a2a");
  }),

  "ada-queue-rope": scene(
    (s) => {
      // A velvet rope, and two engines waiting politely behind it.
      for (const x of [116, 232]) {
        s.pen.form(rrect(x - 40, 46, 80, 96, 8), "#565866");
        s.pen.form(ellipse(x, 36, 26, 18), "#3c3e4a");
        for (const d of [-13, 13]) {
          s.pen.form(ellipse(x + d, 80, 8), "#fffdf6", { flat: true });
          s.pen.dot(x + d - 2, 82, 4);
        }
        line(
          s,
          [
            [x - 14, 108],
            [x + 14, 108],
          ],
          3,
          "#fffdf6",
        );
        type(s, x === 116 ? "1" : "2", x - 16, 52, 32, 22, { color: "#fffdf6", max: 22 });
      }
      for (const x of [26, 274]) {
        s.pen.form(ellipse(x, 184, 22, 7), "#b8892f");
        s.pen.form(rrect(x - 5, 88, 10, 96, 3), "#d9ab44");
        s.pen.form(ellipse(x, 86, 11), "#f0d27a");
      }
      s.pen.limb(
        smooth(
          [
            [26, 98],
            [90, 146],
            [150, 156],
            [210, 146],
            [274, 98],
          ],
          false,
        ),
        11,
        "#a8243a",
      );
    },
    300,
    200,
  ),

  "td-countdown": scene(
    (s) => {
      // The sun rises; it is a slice of toast.
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI + (i / 12) * Math.PI;
        line(
          s,
          [
            [150 + Math.cos(a) * 92, 160 + Math.sin(a) * 92],
            [150 + Math.cos(a) * 146, 160 + Math.sin(a) * 146],
          ],
          7,
          "#f7c53d",
        );
      }
      s.pen.form(
        smooth([
          [92, 176],
          [88, 114],
          [72, 92],
          [104, 70],
          [150, 64],
          [196, 70],
          [228, 92],
          [212, 114],
          [208, 176],
        ]),
        "#f0a840",
      );
      for (const x of [126, 174]) s.pen.dot(x, 116, 6);
      line(
        s,
        smooth(
          [
            [128, 138],
            [150, 154],
            [172, 138],
          ],
          false,
        ),
        5,
      );
      s.pen.form(rrect(0, 162, 300, 18, 2), "#e2543f", { flat: true });
    },
    300,
    180,
  ),

  "td-banner": scene(
    (s) => {
      // Bunting of small triangular toasts; one end has come loose.
      const rope: Pt[] = smooth(
        [
          [0, 10],
          [130, 38],
          [260, 30],
          [420, 8],
          [520, 46],
          [560, 120],
        ],
        false,
      );
      line(s, rope, 3, "#8a6a44");
      for (let i = 4; i < rope.length - 3; i += 4) {
        const [x, y] = rope[i]!;
        s.pen.form(
          [
            [x - 16, y],
            [x + 16, y],
            [x + 1, y + 34],
          ],
          "#b9702e",
        );
        s.pen.flat(
          [
            [x - 10, y + 4],
            [x + 10, y + 4],
            [x + 1, y + 26],
          ],
          "#f6d68f",
        );
        s.pen.dot(x - 3, y + 10, 1.8);
        s.pen.dot(x + 5, y + 10, 1.8);
      }
    },
    580,
    130,
  ),
};
