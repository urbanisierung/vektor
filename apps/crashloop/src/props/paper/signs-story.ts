/** Signs of the later incidents: a shop card, a policy, the platform, the post and the police. */
import type { Ctx, Random } from "../types";
import { box, disc, fill, frame, head, line, type Look, pen, poly, type, underline } from "./kit";
import { blotch, paper, print, scribble, shade, toastMark } from "./stock";

function screws(c: Ctx, w: number, h: number, inset = 14) {
  for (const x of [inset, w - inset])
    for (const y of [inset, h - inset]) {
      disc(c, x, y, 5, "#8d9094");
      line(c, x - 3, y - 2, x + 3, y + 2, 1.2, "#4a4d52");
    }
}

/** Enamel: a glossy colour, a white line inside the edge, chips down to the iron. */
function enamel(c: Ctx, w: number, h: number, colour: string, random: Random) {
  fill(c, box(0, 0, w, h), colour);
  frame(c, box(9, 9, w - 18, h - 18), 3, "#f4efe0");
  shade(c, [0, 0, w, h * 0.6], "255,255,255,0.18", "255,255,255,0");
  for (let i = 0; i < 16; i++) {
    const along = random();
    const [x, y] = random() < 0.5 ? [along * w, random() < 0.5 ? 1 : h - 1] : [1, along * h];
    blotch(c, x, y, 4 + random() * 8, { colour: "40,22,12", alpha: 0.85 });
  }
  screws(c, w, h);
}

/** The card on the door, with the clock that shops set. */
const backSoon: Look = {
  size: [300, 300],
  paint(c, text, random) {
    for (const x of [70, 230]) line(c, x, 56, 150, 6, 2.5, "#b9a77e");
    disc(c, 150, 8, 7, "#6d6f74");
    c.save();
    c.translate(10, 50);
    paper(c, 280, 248, "#fbf6e8", random);
    frame(c, box(8, 8, 264, 232), 4, "#b3231b");
    const [title, since] = head(text);
    type(c, title, box(22, 18, 236, 78), 34, {
      bold: true,
      colour: "#b3231b",
      align: "center",
      down: 0.5,
    });
    disc(c, 140, 147, 46, "#23232a");
    disc(c, 140, 147, 42, "#ffffff");
    for (let i = 0; i < 12; i++)
      disc(c, 140 + Math.sin(i * 0.5236) * 35, 147 - Math.cos(i * 0.5236) * 35, 2, "#23232a");
    // Hands at 09:35.
    line(c, 140, 147, 116, 143, 5, "#23232a");
    line(c, 140, 147, 158, 176, 3, "#23232a");
    pen(c, since, box(30, 200, 220, 36), {
      hand: "marker",
      random,
      most: 24,
      align: "center",
      colour: "#1d3f9e",
    });
    c.restore();
  },
};

const policy: Look = {
  size: [297, 230],
  paint(c, text, random) {
    fill(c, box(0, 0, 297, 230), "#2a211a");
    shade(c, [0, 0, 297, 230], "255,255,255,0.2", "0,0,0,0.4", true);
    c.save();
    c.translate(12, 12);
    paper(c, 273, 206, "#f6f1e2", random);
    frame(c, box(8, 8, 257, 190), 0.8, "#8a6a2a");
    toastMark(c, 126, 16, 22);
    const [title, rest] = head(text);
    type(c, title, box(18, 44, 237, 24), 17, { bold: true, family: "serif", align: "center" });
    line(c, 70, 74, 203, 74, 0.8, "#8a6a2a");
    type(c, rest, box(22, 86, 229, 92), 13, { family: "serif", leading: 2, down: 0.4 });
    print(c, "approved by the Change Advisory Board (both of them)", 136, 191, 5.5, {
      family: "serif",
      italic: true,
      align: "center",
      colour: "#6d5c42",
    });
    c.restore();
    c.fillStyle = "rgba(255,255,255,0.09)";
    c.beginPath();
    c.moveTo(170, 12);
    c.lineTo(216, 12);
    c.lineTo(120, 218);
    c.lineTo(74, 218);
    c.fill();
  },
};

/** Like a baggage belt at an airport. */
const beltSign: Look = {
  size: [520, 220],
  density: 1.5,
  paint(c, text, random) {
    enamel(c, 520, 220, "#f2bd10", random);
    fill(c, box(36, 52, 92, 66), "#1b1c20");
    fill(c, box(72, 52, 20, 66), "#8a6a3a");
    for (let x = 30; x < 140; x += 22) disc(c, x + 8, 144, 10, "#1b1c20");
    line(c, 28, 132, 140, 132, 5, "#1b1c20");
    const [title, rest] = head(text);
    type(c, title, box(160, 30, 336, 100), 42, { bold: true, align: "center", down: 0.5 });
    line(c, 164, 138, 492, 138, 2.5, "#1b1c20");
    type(c, rest, box(160, 146, 336, 62), 27, { align: "center", down: 0.5 });
  },
};

/** An envelope that did not make it, above the words. */
const postal: Look = {
  size: [360, 250],
  paint(c, text, random) {
    enamel(c, 360, 250, "#7d1c1c", random);
    fill(c, box(135, 26, 90, 56), "#f4efe0");
    line(c, 135, 26, 180, 58, 2, "#7d1c1c");
    line(c, 225, 26, 180, 58, 2, "#7d1c1c");
    for (const x of [158, 202])
      for (const d of [-1, 1]) line(c, x - 6, 66 - d * 6, x + 6, 66 + d * 6, 2.6, "#1b1c20");
    const [title, rest] = head(text);
    const o = { family: "serif", colour: "#f4efe0", align: "center", down: 0.5 } as const;
    type(c, title, box(24, 94, 312, 62), 44, { ...o, bold: true });
    line(c, 90, 164, 270, 164, 2, "#d8b354");
    type(c, rest, box(30, 174, 300, 58), 21, { ...o, italic: true });
  },
};

const capacity: Look = {
  size: [300, 300],
  paint(c, text, random) {
    enamel(c, 300, 300, "#f1efe8", random);
    frame(c, box(9, 9, 282, 282), 8, "#b3231b");
    const [title, rest] = head(text);
    type(c, title, box(28, 26, 244, 80), 30, { bold: true, align: "center", down: 0.5 });
    // Nine of them, squeezed, none of them happy.
    for (let i = 0; i < 9; i++) {
      const [x, y] = [66 + (i % 5) * 42 + (i > 4 ? 21 : 0), i > 4 ? 172 : 132];
      disc(c, x, y, 18, "#3f9f9a");
      for (const d of [-6, 6]) disc(c, x + d, y - 3, 2.6, "#10302e");
      line(c, x - 6, y + 8, x + 6, y + 8, 2, "#10302e");
    }
    type(c, rest, box(26, 204, 248, 68), 18, { align: "center", down: 0.5, leading: 1.5 });
  },
};

/** Chalk on slate; a plan that nobody has is struck through. */
const chalk: Look = {
  size: [240, 300],
  paint(c, text, random) {
    fill(c, box(0, 0, 240, 300), "#8a6036");
    shade(c, [0, 0, 240, 300], "255,220,170,0.25", "30,15,0,0.35", true);
    fill(c, box(14, 14, 212, 272), "#242b28");
    for (let i = 0; i < 14; i++)
      blotch(c, 30 + random() * 180, 30 + random() * 240, 20 + random() * 40, {
        colour: "230,235,230",
        alpha: 0.05,
      });
    const rows = text.split("\n");
    const white = "#eef0e8";
    rows.forEach((row, i) => {
      const gone = row.includes("\u0336");
      const words = row.replaceAll("\u0336", "");
      const y = i === 0 ? 30 : 96 + (i - 1) * 56;
      const made = pen(c, words, box(30, y, 180, i === 0 ? 46 : 40), {
        hand: i === 0 ? "capitals" : "neat",
        random,
        most: i === 0 ? 30 : 24,
        align: "center",
        colour: gone ? "#b9bdb4" : white,
      });
      const word = made.words[0]!;
      if (i === 0) underline(c, word, made.size, white, random);
      // Only the plan is struck out, not the remark about it.
      else if (gone)
        scribble(
          c,
          [
            [word.x - 4, word.baseline - made.size * 0.25],
            [word.x + word.width + 4, word.baseline - made.size * 0.45],
          ],
          { colour: "#e8806a", width: 2.2, random },
        );
    });
  },
};

const police: Look = {
  size: [320, 270],
  paint(c, text, random) {
    enamel(c, 320, 270, "#1d3f86", random);
    poly(
      c,
      [
        [160, 20],
        [198, 32],
        [192, 76],
        [160, 96],
        [128, 76],
        [122, 32],
      ],
      "#d8b354",
    );
    toastMark(c, 138, 30, 44, "#5a3a10");
    const [title, rest] = head(text);
    const o = { colour: "#f4f6fa", align: "center", down: 0.5 } as const;
    type(c, title, box(22, 104, 276, 62), 46, { ...o, bold: true });
    fill(c, box(22, 174, 276, 3), "#f4f6fa");
    type(c, rest, box(26, 184, 268, 70), 22, { ...o, leading: 1.5 });
  },
};

export const STORY_SIGNS = { backSoon, policy, beltSign, postal, capacity, chalk, police };
