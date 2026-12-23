/** Sheets behind glass, in sleeves or on a board: certificates, frames, print-outs that were kept. */
import type { Ctx, Random } from "../types";
import {
  autograph,
  box,
  disc,
  fill,
  frame,
  head,
  line,
  type Look,
  pen,
  pin,
  stamp,
  type,
} from "./kit";
import { coffeeRing, paper, print, scribble, shade, tape, toastMark } from "./stock";

const BLUE = "#1d3f9e";

/** A wooden or black frame round the sheet, with the glass in front. */
function glazed(
  c: Ctx,
  w: number,
  h: number,
  wood: string,
  random: Random,
  inside: (w: number, h: number) => void,
) {
  fill(c, box(0, 0, w, h), wood);
  shade(c, [0, 0, w, h], "255,255,255,0.18", "0,0,0,0.35", true);
  c.save();
  c.translate(12, 12);
  paper(c, w - 24, h - 24, "#f6f1e2", random);
  inside(w - 24, h - 24);
  c.restore();
  frame(c, box(12, 12, w - 24, h - 24), 1, "rgba(0,0,0,0.5)");
  c.fillStyle = "rgba(255,255,255,0.09)";
  c.beginPath();
  c.moveTo(w * 0.55, 12);
  c.lineTo(w * 0.72, 12);
  c.lineTo(w * 0.4, h - 12);
  c.lineTo(w * 0.23, h - 12);
  c.fill();
}

function seal(c: Ctx, x: number, y: number, r: number) {
  for (let i = 0; i < 28; i++)
    disc(c, x + Math.cos(i * 0.2244) * r, y + Math.sin(i * 0.2244) * r, r * 0.14, "#c99a2c");
  disc(c, x, y, r, "#c99a2c");
  disc(c, x, y, r * 0.75, "#e3bc55");
  toastMark(c, x - r * 0.5, y - r * 0.55, r, "#7a5410");
}

const certificate: Look = {
  size: [220, 170],
  paint(c, text, random) {
    glazed(c, 220, 170, "#2a211a", random, (w, h) => {
      frame(c, box(5, 5, w - 10, h - 10), 1.6, "#b08628");
      print(c, "CERTIFICATE", w / 2, 27, 14, { family: "serif", bold: true, align: "center" });
      type(c, text, box(14, 40, w - 28, 68), 12, {
        family: "monospace",
        leading: 1.7,
        align: "center",
        down: 0.5,
      });
      seal(c, w - 38, h - 30, 17);
      autograph(c, 24, h - 26, 48, BLUE, random);
      line(c, 20, h - 18, 84, h - 18, 0.4);
    });
  },
};

const serviceLevel: Look = {
  size: [240, 180],
  paint(c, text, random) {
    glazed(c, 240, 180, "#8a6a34", random, (w, h) => {
      const [title, rest] = head(text);
      type(c, title, box(14, 14, w - 28, 30), 13, { family: "serif", bold: true, align: "center" });
      line(c, 50, 48, w - 50, 48, 0.6, "#8a4b16");
      type(c, rest, box(20, 56, w - 40, 56), 12, {
        family: "serif",
        italic: true,
        align: "center",
        down: 0.5,
      });
      autograph(c, 26, h - 24, 50, BLUE, random);
      autograph(c, w - 90, h - 24, 56, "#1b1c20", random);
      print(c, "for Hyperloaf", 50, h - 10, 5, { align: "center" });
      print(c, "for the customer", w - 62, h - 10, 5, { align: "center" });
    });
  },
};

const keyShares: Look = {
  size: [240, 190],
  paint(c, text, random) {
    glazed(c, 240, 190, "#3b3f46", random, (w) => {
      const [title, rest] = head(text);
      type(c, title, box(10, 10, w - 20, 18), 10, { bold: true, align: "center" });
      line(c, 10, 32, w - 10, 32, 0.8);
      rest.split("\n").forEach((row, i) => {
        const y = 36 + i * 25;
        const [who, where = ""] = row.split(/:\s*/);
        print(c, `${who}:`, 18, y + 17, 9, { bold: true });
        pen(c, where, box(70, y + 5, w - 82, 16), {
          hand: "marker",
          random,
          most: 10,
          colour: BLUE,
        });
        line(c, 14, y + 25, w - 14, y + 25, 0.3, "#999");
      });
    });
  },
};

/** The legal hold: a clip that holds nothing, and a note about it. */
const legalHold: Look = {
  size: [220, 270],
  density: 1.8,
  paint(c, text, random) {
    glazed(c, 220, 270, "#1c1c1f", random, (w) => {
      print(c, "LEGAL DEPARTMENT", w / 2, 24, 8, { family: "serif", bold: true, align: "center" });
      line(c, 24, 30, w - 24, 30, 0.8);
      const [title, rest] = head(text);
      type(c, title, box(20, 46, w - 40, 24), 18, { family: "serif", bold: true });
      type(c, rest, box(20, 84, w - 40, 72), 13, { family: "serif", leading: 1.6 });
      autograph(c, 26, 180, 60, BLUE, random);
      c.strokeStyle = "#8e9298";
      c.lineWidth = 1.6;
      for (const [x, y, ww, hh] of [
        [w - 36, -4, 14, 40],
        [w - 33, 2, 8, 30],
      ] as const) {
        c.beginPath();
        c.roundRect(x, y, ww, hh, ww / 2);
        c.stroke();
      }
      c.save();
      c.translate(w - 66, 205);
      c.rotate(-0.1);
      fill(c, box(-44, -22, 92, 46), "rgba(0,0,0,0.18)");
      fill(c, box(-46, -25, 92, 46), "#f7e16d");
      pen(c, "appendix is with Chad", box(-40, -20, 80, 38), {
        hand: "marker",
        random,
        most: 9,
        align: "center",
        down: 0.5,
      });
      c.restore();
    });
  },
};

const obituary: Look = {
  size: [190, 220],
  paint(c, text, random) {
    glazed(c, 190, 220, "#0d0d0f", random, (w) => {
      frame(c, box(6, 6, w - 12, 156), 2.4, "#111");
      print(c, "†", w / 2, 30, 20, { family: "serif", align: "center" });
      const [title, rest] = head(text);
      type(c, title, box(14, 36, w - 28, 24), 9, { family: "serif", bold: true, align: "center" });
      type(c, rest, box(14, 66, w - 28, 90), 9, { family: "serif", align: "center", down: 0.5 });
      pen(c, "I warned you. 412 times.", box(14, 168, w - 28, 26), {
        hand: "hurried",
        random,
        most: 10,
        colour: BLUE,
        align: "center",
      });
    });
  },
};

const licence: Look = {
  size: [190, 130],
  paint(c, text, random) {
    paper(c, 190, 130, "#e9e2c4", random);
    frame(c, box(5, 5, 180, 120), 1.2, "#2f5d46");
    const all = text.split("\n");
    fill(c, box(8, 8, 174, 20), "#2f5d46");
    print(c, all[0]!, 95, 23, 12, { bold: true, align: "center", colour: "#f4efd8" });
    type(c, all.slice(1, -1).join("\n"), box(62, 36, 118, 52), 9, { leading: 1.6 });
    // His own photo: mostly hat.
    fill(c, box(16, 38, 36, 44), "#b9b4a0");
    disc(c, 34, 62, 10, "#5a544a");
    fill(c, box(22, 50, 24, 5), "#2c2822");
    fill(c, box(27, 40, 14, 11), "#2c2822");
    fill(c, box(22, 70, 24, 12), "#3d372e");
    const last = all.at(-1)!;
    const [before = "", after = ""] = last.split("until");
    print(c, before, 16, 108, 9, {});
    print(c, "until", 58, 108, 9, {});
    print(c, after, 80, 108, 9, {});
    scribble(
      c,
      [
        [56, 105],
        [67, 104],
        [77, 106],
      ],
      { colour: BLUE, width: 1, random },
    );
    pen(c, "since", box(54, 87, 30, 10), { hand: "ballpoint", random, most: 8, colour: BLUE });
    pin(c, 95, 4, 4, "#2f6fd0");
    stamp(c, "ROOT\nCAUSE", { x: 158, y: 106, size: 5.5, colour: "rgba(60,40,150,0.7)" }, random);
  },
};

/** A clear sleeve with a punched edge. */
function sleeve(c: Ctx, w: number, h: number) {
  fill(c, box(0, 0, w, h), "rgba(200,215,230,0.16)");
  frame(c, box(1, 1, w - 2, h - 2), 0.8, "rgba(150,170,190,0.8)");
  for (let y = 24; y < h; y += 34) disc(c, 6, y, 2.6, "rgba(90,100,110,0.6)");
  shade(c, [w * 0.6, 0, w * 0.14, h], "255,255,255,0.22", "255,255,255,0", true);
}

function blankForm(c: Ctx, text: string, random: Random) {
  paper(c, 170, 210, "rgba(225,232,238,1)", random);
  c.save();
  c.translate(14, 8);
  paper(c, 148, 194, "#f4f2e8", random);
  const [title, rest] = head(text);
  type(c, title, box(10, 8, 128, 30), 11, { bold: true, align: "center" });
  line(c, 8, 42, 140, 42, 1);
  const rows = rest.split("\n").filter(Boolean);
  rows.forEach((row, i) =>
    type(c, row, box(10, 50 + i * (120 / rows.length), 128, 120 / rows.length - 3), 9, {
      leading: 1.5,
      down: 0.5,
      family: "monospace",
    }),
  );
  c.restore();
}

const evidence: Look = {
  size: [170, 210],
  paint(c, text, random) {
    blankForm(c, text, random);
    sleeve(c, 170, 210);
    stamp(c, "EVIDENCE", { x: 115, y: 180, size: 13, angle: -0.18 }, random);
  },
};

const approved: Look = {
  size: [170, 210],
  paint(c, text, random) {
    blankForm(c, text, random);
    stamp(c, "APPROVED", { x: 108, y: 188, size: 11, angle: -0.14 }, random);
    autograph(c, 28, 190, 40, BLUE, random);
    sleeve(c, 170, 210);
  },
};

const laminated: Look = {
  size: [210, 148],
  paint(c, text, random) {
    fill(c, box(0, 0, 210, 148), "rgba(215,228,238,0.55)");
    c.save();
    c.translate(7, 7);
    paper(c, 196, 134, "#fbfaf5", random);
    c.restore();
    const [title, rest] = head(text);
    fill(c, box(7, 7, 196, 30), "#b3231b");
    type(c, title, box(14, 11, 182, 22), 14, { bold: true, colour: "#fff", down: 0.5 });
    type(c, rest, box(18, 48, 176, 86), 14, { leading: 1.5, down: 0.4 });
    coffeeRing(c, 168, 112, 18, random);
    shade(c, [110, 0, 40, 148], "255,255,255,0.3", "255,255,255,0", true);
  },
};

const press: Look = {
  size: [210, 250],
  density: 1.8,
  paint(c, text, random) {
    paper(c, 210, 250, "#f6f5f0", random);
    toastMark(c, 18, 14, 20);
    print(c, "HYPERLOAF · for the press", 44, 28, 8, { bold: true });
    line(c, 18, 40, 192, 40, 1.4);
    const [title, rest] = head(text);
    type(c, title, box(18, 52, 174, 22), 14, { bold: true });
    const [body, embargo = ""] = rest.split(/\n(?=EMBARGO)/);
    const end = type(c, body!, box(18, 86, 174, 60), 13, { family: "serif", leading: 1.5 });
    for (let y = end + 8; y < 190; y += 8)
      fill(c, box(18, y, 120 + ((y * 37) % 54), 2.2), "rgba(40,40,45,0.22)");
    stamp(c, embargo, { x: 112, y: 214, size: 9, angle: -0.07 }, random);
  },
};

const glassLetter: Look = {
  size: [210, 250],
  density: 1.8,
  paint(c, text, random) {
    paper(c, 210, 250, "#f7f6f1", random);
    print(c, "HYPERLOAF · FINANCE", 20, 24, 8, { bold: true, colour: "#23355e" });
    print(c, "every crumb counted", 20, 32, 4.6, { italic: true, family: "serif" });
    line(c, 20, 37, 190, 37, 1, "#23355e");
    type(c, text, box(20, 58, 170, 130), 11, { family: "serif", leading: 1.8 });
    autograph(c, 24, 208, 52, BLUE, random);
    for (const [x, y, a] of [
      [20, 8, -0.7],
      [190, 8, 0.7],
      [105, 246, 0],
    ] as const)
      tape(c, x, y, 36, a);
  },
};

const lawFirm: Look = {
  size: [180, 220],
  paint(c, text, random) {
    paper(c, 180, 220, "#f3ead2", random);
    const serif = { family: "serif", align: "center" } as const;
    print(c, "BROWN, BROWN, BROWN, BURNT & PARTNERS", 90, 24, 6.4, {
      ...serif,
      bold: true,
      within: 156,
    });
    print(c, "attorneys at toast", 90, 33, 5, { ...serif, italic: true });
    line(c, 30, 40, 150, 40, 0.7, "#7a5410");
    type(c, text, box(22, 62, 136, 110), 10, { family: "serif", leading: 1.7 });
    autograph(c, 100, 182, 52, "#1b1c20", random);
    stamp(c, "BY HAND", { x: 46, y: 195, size: 7 }, random);
  },
};

const stained: Look = {
  size: [210, 180],
  paint(c, text, random) {
    paper(c, 210, 180, "#f5f4ef", random);
    const [title, rest] = head(text);
    print(c, title, 16, 24, 10, { family: "monospace", bold: true, within: 178 });
    line(c, 16, 30, 194, 30, 0.7);
    type(c, rest, box(16, 40, 178, 124), 9, { family: "monospace", leading: 2 });
    // It is on the line that would explain it.
    disc(c, 140, 120, 19, "rgba(120,70,25,0.2)");
    coffeeRing(c, 140, 120, 24, random);
  },
};

const yamlPrint: Look = {
  size: [160, 170],
  paint(c, text, random) {
    paper(c, 160, 170, "#f4f5f2", random);
    for (let x = 10; x < 160; x += 10) line(c, x, 0, x, 170, 0.2, "rgba(70,140,160,0.25)");
    for (let y = 10; y < 170; y += 10) line(c, 0, y, 160, y, 0.2, "rgba(70,140,160,0.25)");
    text.split("\n").forEach((row, i) =>
      print(c, row, 16, 40 + i * 17, 9, {
        family: "monospace",
        within: 136,
        bold: i === 0,
        colour: row.includes("#") ? "#777b80" : "#15161a",
      }),
    );
    fill(c, box(52, 0, 56, 14), "#2b2d31");
    fill(c, box(66, -4, 28, 12), "#9da2a8");
  },
};

const mailReply: Look = {
  size: [190, 180],
  paint(c, text, random) {
    paper(c, 190, 180, "#f4f3ee", random);
    print(c, "Hyperloaf Mail", 14, 18, 6, { bold: true });
    print(c, "undeliverable, twice", 176, 18, 4.4, { align: "right", colour: "#666" });
    line(c, 14, 23, 176, 23, 1);
    const [top = "", quote = ""] = text.split("\n\n");
    type(c, top, box(14, 34, 162, 50), 10, { leading: 1.6 });
    fill(c, box(14, 96, 2, 58), "#2f6fd0");
    type(c, quote, box(22, 98, 154, 56), 9, { colour: "#1d3f9e", leading: 1.7 });
  },
};

export const FRAMED = {
  certificate,
  serviceLevel,
  keyShares,
  legalHold,
  obituary,
  licence,
  evidence,
  approved,
  laminated,
  press,
  glassLetter,
  lawFirm,
  stained,
  yamlPrint,
  mailReply,
};
