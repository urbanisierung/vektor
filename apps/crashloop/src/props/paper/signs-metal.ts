/** Signs that somebody paid for: brass, steel, enamel and the reception panel. */
import { between } from "../random";
import type { Ctx, Random } from "../types";
import { box, disc, fill, frame, head, line, type Look, poly, type } from "./kit";
import { paper, shade, toastMark } from "./stock";

/** Brushed metal with engraved, dark-filled letters and four screws. */
function metal(c: Ctx, w: number, h: number, tone: string, random: Random) {
  fill(c, box(0, 0, w, h), tone);
  for (let i = 0; i < (w * h) / 60; i++) {
    c.fillStyle = random() < 0.5 ? "rgba(255,255,255,0.2)" : "rgba(60,40,10,0.14)";
    c.fillRect(between(random, -40, w), random() * h, between(random, 10, 70), 0.3);
  }
  shade(c, [0, 0, w * 0.45, h], "255,255,255,0", "255,255,255,0.3", true);
  shade(c, [w * 0.45, 0, w * 0.55, h], "255,255,255,0.3", "60,40,0,0.18", true);
  frame(c, box(4, 4, w - 8, h - 8), 1.2, "rgba(40,25,5,0.6)");
  for (const x of [11, w - 11])
    for (const y of [11, h - 11]) {
      disc(c, x, y, 4, "#6d5a32");
      line(c, x - 2.8, y - 1, x + 2.8, y + 1, 1, "#e8d9a8");
    }
}

function engrave(c: Ctx, text: string, x: number, y: number, w: number, h: number, most: number) {
  const o = { bold: true, family: "serif", align: "center", down: 0.5, leading: 1.2 } as const;
  type(c, text, box(x, y + 1, w, h), most, { ...o, colour: "rgba(255,250,220,0.75)" });
  type(c, text, box(x, y, w, h), most, { ...o, colour: "#2a1c08" });
}

const brass: Look = {
  size: [420, 160],
  density: 1.8,
  paint(c, text, random) {
    metal(c, 420, 160, "#c9a24a", random);
    engrave(c, text, 24, 16, 372, 128, 46);
  },
};

const wayfinding: Look = {
  size: [700, 160],
  density: 1.4,
  paint(c, text, random) {
    metal(c, 700, 160, "#c9a24a", random);
    const [left = "", right = ""] = text.split("|").map((s) => s.trim());
    engrave(c, left, 24, 20, 310, 120, 76);
    engrave(c, right, 366, 20, 310, 120, 76);
    line(c, 350, 22, 350, 138, 3, "#4a3510");
  },
};

/** Sprayed through a stencil onto a metal plate. */
const stencil: Look = {
  size: [520, 300],
  density: 1.2,
  paint(c, text, random) {
    metal(c, 520, 300, "#9aa0a4", random);
    const [title, rest] = head(text);
    const o = { bold: true, family: "monospace", align: "center", down: 0.5 } as const;
    type(c, title, box(30, 30, 460, 130), 62, { ...o, colour: "#1b1c20" });
    type(c, rest, box(30, 165, 460, 105), 32, { ...o, colour: "#1b1c20" });
    // The bridges a stencil leaves.
    for (let x = 52; x < 480; x += 37) fill(c, box(x, 34, 2.4, 124), "rgba(154,160,164,0.85)");
    for (let i = 0; i < 260; i++)
      disc(c, between(random, 20, 500), between(random, 20, 280), random() * 0.9, "#2a2c30");
  },
};

const placard: Look = {
  size: [300, 220],
  paint(c, text, random) {
    metal(c, 300, 220, "#b9bdc2", random);
    const [title, rest] = head(text);
    // An arrow, straight up.
    poly(
      c,
      [
        [150, 16],
        [186, 58],
        [163, 58],
        [163, 96],
        [137, 96],
        [137, 58],
        [114, 58],
      ],
      "#1d5a9e",
    );
    engrave(c, title, 24, 100, 252, 62, 44);
    engrave(c, rest, 24, 162, 252, 40, 24);
  },
};

const enamel: Look = {
  size: [240, 150],
  paint(c, text, random) {
    fill(c, box(0, 0, 240, 150), "#f4f1e8");
    frame(c, box(8, 8, 224, 134), 7, "#8c1512");
    type(c, text, box(20, 20, 200, 110), 100, {
      bold: true,
      family: "serif",
      colour: "#8c1512",
      align: "center",
      down: 0.5,
    });
    // Chipped to the iron at the edges.
    for (let i = 0; i < 9; i++) {
      const [x, y] = [8 + random() * 224, i % 2 ? 140 : 10];
      disc(c, x, y, 1 + random() * 2.6, "#2a2421");
    }
    shade(c, [0, 0, 240, 70], "255,255,255,0.35", "255,255,255,0");
  },
};

/** The company's panel over the reception. */
const brand: Look = {
  size: [1600, 700],
  density: 0.7,
  paint(c, text, random) {
    paper(c, 1600, 700, "#f4ead2", random);
    fill(c, box(0, 640, 1600, 60), "#7a4213");
    toastMark(c, 110, 150, 380);
    const rows = text.split("\n").filter(Boolean);
    const serif = { family: "serif", align: "center", down: 0.5 } as const;
    type(c, rows[0]!, box(560, 70, 960, 270), 190, { ...serif, bold: true, colour: "#5f300c" });
    type(c, rows[1] ?? "", box(560, 340, 960, 110), 84, { ...serif, italic: true });
    type(c, rows.slice(2).join(" "), box(560, 470, 960, 140), 110, {
      ...serif,
      bold: true,
      colour: "#b9801c",
    });
  },
};

export const METAL = { brass, wayfinding, placard, stencil, enamel, brand };
