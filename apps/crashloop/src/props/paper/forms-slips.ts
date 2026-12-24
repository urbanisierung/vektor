/** The later letters: savings slips, a pencilled request, a long mail, a birth and a checklist. */
import type { Ctx } from "../types";
import { box, disc, dogEar, fill, frame, head, line, type Look, pen, pin, poly, type } from "./kit";
import { paper, print, scribble, shade, tape, toastMark } from "./stock";

function scissors(c: Ctx, x: number, y: number) {
  c.strokeStyle = "#1f7a4d";
  c.lineWidth = 1.8;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.arc(x, y + d * 5, 3.4, 0, Math.PI * 2);
    c.moveTo(x + 3, y + d * 3);
    c.lineTo(x + 18, y - d * 4);
    c.stroke();
  }
}

/** What the cost cutter prints after each success: thermal paper, torn off with pride. */
const saving: Look = {
  size: [105, 150],
  paint(c, text, random) {
    paper(c, 105, 150, "#f6f5ee", random);
    for (let x = 0; x < 105; x += 6)
      poly(
        c,
        [
          [x, 150],
          [x + 3, 146],
          [x + 6, 150],
        ],
        "#77777a",
      );
    const rows = text.split("\n");
    const title = rows.shift()!;
    const take = (start: string) => {
      const i = rows.findIndex((r) => r.startsWith(start));
      return i < 0 ? "" : rows.splice(i, 1)[0]!;
    };
    const maker = take("Cost Cutter");
    const [amount = "", ...per] = take("€").split(" ");
    scissors(c, 46, 13);
    const mono = { family: "monospace", align: "center" } as const;
    type(c, title, box(8, 23, 89, 12), 9, { ...mono, bold: true });
    line(c, 8, 38, 97, 38, 0.5);
    type(c, rows.join("\n"), box(9, 43, 87, 38), 6.2, { ...mono, down: 0.5, leading: 1.4 });
    fill(c, box(8, 85, 89, 34), "#dff0e2");
    type(c, amount, box(10, 87, 85, 21), 19, { ...mono, bold: true, colour: "#145c38" });
    type(c, per.join(" "), box(10, 108, 85, 9), 5.6, mono);
    line(c, 8, 124, 97, 124, 0.5);
    type(c, maker || "THANK YOU FOR SAVING", box(8, 128, 89, 14), 4.4, mono);
  },
};

const PENCIL = "#55565e";

/** Typed by Ute, answered in pencil underneath. */
const pencilled: Look = {
  size: [180, 190],
  paint(c, text, random) {
    paper(c, 180, 190, "#f7f4ea", random);
    const [asked = "", answer = ""] = text.split("\n\n");
    type(c, asked, box(18, 20, 146, 96), 8.6, { family: "serif", leading: 1.75 });
    const words = answer.replace("(in pencil:) ", "").replace(/\s*🚀/u, "");
    pen(c, words, box(30, 130, 120, 34), {
      hand: "hurried",
      random,
      most: 14,
      colour: PENCIL,
    });
    // The rocket, in the same pencil.
    const o = { colour: PENCIL, width: 0.9, random };
    scribble(
      c,
      [
        [138, 170],
        [146, 150],
        [160, 136],
        [158, 156],
        [146, 172],
        [138, 170],
      ],
      o,
    );
    scribble(
      c,
      [
        [142, 162],
        [132, 162],
        [138, 170],
      ],
      o,
    );
    scribble(
      c,
      [
        [146, 172],
        [148, 182],
        [154, 164],
      ],
      o,
    );
    for (const d of [0, 5])
      scribble(
        c,
        [
          [136 - d, 174 + d * 0.4],
          [126 - d, 182 + d],
        ],
        o,
      );
    disc(c, 152, 147, 2.4, PENCIL);
    dogEar(c, 180, 190, 14);
  },
};

/** The first page of very many, held by one magnet. */
const thread: Look = {
  size: [220, 290],
  density: 1.8,
  paint(c, text, random) {
    for (let i = 7; i > 0; i--) {
      c.save();
      c.translate(110 + i * 0.9, 145 + i * 1.4);
      c.rotate(((i * 7) % 5) * 0.008 - 0.016);
      fill(c, box(-102, -138, 204, 276), i % 2 ? "#e3e1da" : "#efede6");
      frame(c, box(-102, -138, 204, 276), 0.4, "#b9b6ac");
      c.restore();
    }
    c.save();
    c.translate(8, 7);
    paper(c, 204, 276, "#fbfaf5", random);
    print(c, "Hyperloaf Mail", 16, 30, 6, { bold: true });
    line(c, 16, 35, 188, 35, 1.2);
    const [subject = "", ...rest] = text.split("\n\n");
    const more = rest.pop()!;
    type(c, subject, box(16, 46, 172, 34), 11, { bold: true });
    type(c, rest.join("\n\n"), box(16, 92, 172, 112), 9.6, { leading: 1.6 });
    type(c, more, box(16, 230, 172, 18), 10, { align: "center", italic: true, colour: "#55585e" });
    c.restore();
    pin(c, 110, 14, 7, "#2f6fd0");
  },
};

const birth: Look = {
  size: [230, 270],
  density: 1.8,
  paint(c, text, random) {
    fill(c, box(0, 0, 230, 270), "#a8842c");
    shade(c, [0, 0, 230, 270], "255,245,200,0.4", "60,40,0,0.35", true);
    c.save();
    c.translate(11, 11);
    paper(c, 208, 248, "#fdf4e4", random);
    frame(c, box(7, 7, 194, 234), 2.4, "#c98a9a");
    frame(c, box(11, 11, 186, 226), 0.6, "#c98a9a");
    const rows = text.split("\n");
    const title = rows.shift()!;
    const born = rows.pop()!;
    type(c, title, box(18, 22, 172, 20), 14, { bold: true, family: "serif", align: "center" });
    toastMark(c, 89, 44, 30);
    // Line by line: in YAML the indent is the meaning.
    rows.forEach((row, i) => {
      const y = 92 + i * 13.5;
      print(c, row.trimStart(), 30 + (row.length - row.trimStart().length) * 6, y, 9.5, {
        family: "monospace",
        within: 160,
      });
    });
    type(c, born, box(18, 200, 172, 16), 9, { family: "serif", italic: true, align: "center" });
    // A very small footprint: it is a loaf, so it is a crumb.
    for (const [x, y, r] of [
      [168, 222, 7],
      [162, 210, 2.2],
      [169, 209, 2.4],
      [176, 212, 2],
    ] as const)
      disc(c, x, y, r, "rgba(90,50,20,0.55)");
    c.restore();
  },
};

const onboarding: Look = {
  size: [150, 210],
  paint(c, text, random) {
    paper(c, 150, 210, "#f8f6ee", random);
    const [title, rest] = head(text);
    toastMark(c, 14, 20, 15);
    type(c, title, box(34, 22, 104, 14), 12, { bold: true });
    line(c, 14, 42, 136, 42, 0.8);
    rest.split("\n").forEach((row, i) => {
      pen(c, row, box(16, 52 + i * 23, 122, 18), {
        hand: "ballpoint",
        random,
        most: 11.5,
        colour: "#1d3f9e",
      });
    });
    tape(c, 75, 7, 40, 0.03);
  },
};

export const SLIPS = { saving, pencilled, thread, birth, onboarding };
