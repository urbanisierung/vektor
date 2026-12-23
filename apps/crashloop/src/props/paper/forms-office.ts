/** Printed stationery: invoices, forms, tables, receipts. */
import { between } from "../random";
import type { Ctx, Random } from "../types";
import {
  autograph,
  box,
  dashed,
  disc,
  dogEar,
  fill,
  frame,
  head,
  line,
  type Look,
  pen,
  pin,
  poly,
  punched,
  ring,
  stamp,
  type,
} from "./kit";
import { blotch, coffeeRing, paper, print, scribble, shade, tape, toastMark } from "./stock";

const BLUE = "#1d3f9e";

function letterTop(c: Ctx, w: number, firm: string, sub: string) {
  toastMark(c, 12, 9, 13);
  print(c, firm, 29, 17, 6.4, { bold: true, family: "serif", colour: "#5f300c" });
  print(c, sub, 29, 22.5, 3.4, { family: "serif", italic: true, colour: "#6d5c42" });
  line(c, 12, 27, w - 12, 27, 0.6, "#a0641f");
}

/** "name ...... value" rows between rules. */
function ledger(c: Ctx, rows: readonly string[], x: number, y: number, w: number, h: number) {
  rows.forEach((row, i) => {
    const [name = row, value] = row.split(/\s*\.{3,}\s*|:\s+/);
    const base = y + i * h + h * 0.7;
    print(c, name, x + 2, base, h * 0.48, { family: "monospace", within: w * 0.64 });
    if (value !== undefined)
      print(c, value, x + w - 2, base, h * 0.48, {
        family: "monospace",
        align: "right",
        within: w * 0.5,
      });
    line(c, x, y + (i + 1) * h, x + w, y + (i + 1) * h, 0.25, "#8a8d93");
  });
}

const invoice: Look = {
  size: [148, 180],
  paint(c, text, random) {
    paper(c, 148, 180, "#f4f1e6", random);
    letterTop(c, 148, "HYPERLOAF GmbH", "Accounts receivable, and other hopes");
    const [title, rest] = head(text);
    // A thank-you behind the total is written under the table, by hand.
    const [table, thanks = ""] = rest.split(/(?<=Total: €[\d.]+)\.\s+/);
    const rows = table!.split("\n");
    print(c, title, 12, 42, 11, { bold: true });
    print(c, "No. 2026-0042", 136, 42, 4, { family: "monospace", align: "right" });
    fill(c, box(12, 49, 124, 8), "rgba(60,62,75,0.14)");
    print(c, "item", 14, 54.6, 4, { bold: true });
    print(c, "amount", 134, 54.6, 4, { bold: true, align: "right" });
    const h = Math.min(13, 92 / rows.length);
    ledger(c, rows, 12, 58, 124, h);
    frame(c, box(12, 49, 124, 9 + rows.length * h), 0.5);
    if (thanks)
      pen(c, thanks, box(14, 64 + rows.length * h, 120, 14), {
        hand: "ballpoint",
        random,
        most: 8,
        colour: BLUE,
      });
    autograph(c, 18, 163, 44, BLUE, random);
    line(c, 14, 167, 70, 167, 0.3);
    print(c, "stamp & signature", 14, 171, 3, { colour: "#55585e" });
    stamp(c, "BOOKED", { x: 108, y: 160, size: 8 }, random);
    punched(c, 5, [70, 150], 2.4);
  },
};

const wetInvoice: Look = {
  size: invoice.size,
  paint(c, text, random) {
    invoice.paint(c, text, random);
    for (let i = 0; i < 7; i++) {
      const [x, y] = [between(random, 10, 140), between(random, 100, 175)];
      blotch(c, x, y, between(random, 8, 22), { colour: "90,110,130", alpha: 0.2 });
    }
  },
};

/** A printed form; boxes and blanks come from the words themselves. */
function formSheet(c: Ctx, text: string, random: Random, w: number, h: number) {
  const [title, rest] = head(text);
  frame(c, box(8, 8, w - 16, h - 16), 0.7);
  fill(c, box(8, 8, w - 16, 26), "rgba(60,62,75,0.13)");
  type(c, title, box(13, 11, w - 26, 20), 9, { bold: true, down: 0.5, align: "center" });
  line(c, 8, 34, w - 8, 34, 0.7);
  const rows = rest.split("\n").filter(Boolean);
  const step = Math.min(24, (h - 62) / rows.length);
  rows.forEach((row, i) => {
    const y = 36 + i * step;
    line(c, 8, y + step, w - 8, y + step, 0.25, "#8a8d93");
    const tick = /^([☐☒])\s*(.*)$/.exec(row);
    if (tick) {
      frame(c, box(14, y + step / 2 - 4, 8, 8), 0.6);
      type(c, tick[2]!, box(27, y, w - 40, step), 6.4, { down: 0.5 });
      return;
    }
    const blank = /^(.*?)\s*(?:\.{4,}|_{3,})\s*(.*)$/.exec(row);
    if (blank) {
      print(c, blank[1]!, 14, y + step * 0.68, Math.min(6.4, step * 0.36), { bold: true });
      dashed(c, w * 0.45, y + step * 0.74, w - 16, y + step * 0.74);
      return;
    }
    type(c, row, box(14, y, w - 28, step), 6.4, { down: 0.5 });
  });
  print(c, "Please print. Then print it again.", 10, h - 3.5, 3, { colour: "#55585e" });
  print(c, `HL-${Math.floor(between(random, 100, 999))}/b`, w - 10, h - 3.5, 3, {
    family: "monospace",
    align: "right",
  });
}

const form: Look = {
  size: [148, 190],
  paint(c, text, random) {
    paper(c, 148, 190, "#f2f0e8", random);
    formSheet(c, text, random, 148, 190);
  },
};

const carbonForm: Look = {
  size: [160, 210],
  paint(c, text, random) {
    // The duplicate peeps out beneath, in pink.
    fill(c, box(8, 8, 152, 202), "#eeb9c4");
    c.save();
    paper(c, 152, 202, "#f3f0e4", random);
    formSheet(c, text, random, 152, 202);
    c.restore();
    punched(c, 4, [60, 140], 2.2);
  },
};

const orderForm: Look = {
  size: [148, 170],
  paint(c, text, random) {
    paper(c, 148, 170, "#f4f2ea", random);
    const [title, rest] = head(text);
    print(c, title, 74, 20, 10, { bold: true, align: "center", within: 130 });
    line(c, 12, 26, 136, 26, 1);
    rest.split("\n").forEach((row, i) => {
      const y = 48 + i * 27;
      const [key, value = ""] = row.split(/:\s*/);
      print(c, `${key}:`, 14, y, 6.4, { bold: true });
      line(c, 46, y + 3, 134, y + 3, 0.3);
      const options = value.split(/\s(?=[☐☒])/);
      if (options.length > 1)
        options.forEach((o, k) => {
          const x = 14 + k * 40;
          frame(c, box(x, y + 8, 7, 7), 0.6);
          print(c, o.slice(2), x + 10, y + 14, 6, { bold: o.startsWith("☒"), within: 28 });
          if (o.startsWith("☒")) {
            const biro = { colour: BLUE, width: 0.9, random };
            scribble(
              c,
              [
                [x - 2, y + 7],
                [x + 4, y + 12],
                [x + 10, y + 19],
              ],
              biro,
            );
            scribble(
              c,
              [
                [x + 10, y + 6],
                [x + 3, y + 12],
                [x - 2, y + 18],
              ],
              biro,
            );
          }
        });
      else pen(c, value, box(50, y - 10, 84, 12), { hand: "ballpoint", random, most: 8 });
    });
    stamp(c, "IN PROGRESS\nsince ever", { x: 108, y: 152, size: 5.4 }, random);
  },
};

const checklist: Look = {
  size: [210, 250],
  paint(c, text, random) {
    paper(c, 210, 250, "#f6f4ec", random);
    letterTop(c, 210, "HYPERLOAF GmbH", "People & Culture & Crumbs");
    const [title, rest] = head(text);
    type(c, title, box(16, 32, 178, 16), 9, { bold: true });
    const all = rest.split("\n\n");
    const items = all[0]!.split("\n");
    const step = 156 / items.length;
    items.forEach((item, i) => {
      const y = 52 + i * step;
      frame(c, box(18, y + step / 2 - 4, 8, 8), 0.6);
      type(c, item, box(32, y, 160, step), 8, { down: 0.5 });
      line(c, 32, y + step, 192, y + step, 0.2, "#a5a8ad");
    });
    pen(c, all.slice(1).join("\n"), box(20, 213, 170, 28), {
      hand: "ballpoint",
      random,
      most: 8,
    });
    tape(c, 105, 3, 40, between(random, -0.05, 0.05));
  },
};

const costSheet: Look = {
  size: [190, 130],
  paint(c, text, random) {
    paper(c, 190, 130, "#f5f3ea", random);
    const all = text.split("\n");
    const rows = all.slice(1, 4);
    type(c, all[0]!, box(12, 12, 166, 18), 9, { bold: true });
    ledger(c, rows, 12, 34, 140, 17);
    frame(c, box(12, 34, 166, 51), 0.5);
    line(c, 152, 34, 152, 85, 0.4);
    // One is done; the other two are for today.
    scribble(
      c,
      [
        [157, 42],
        [161, 47],
        [172, 37],
      ],
      { colour: BLUE, width: 1.1, random },
    );
    for (const y of [56, 73])
      pen(c, "23.12.", box(154, y, 23, 9), { hand: "ballpoint", random, most: 5.5 });
    type(c, all.slice(4).join("\n"), box(12, 94, 166, 28), 7, { family: "monospace" });
    tape(c, 20, 5, 30, -0.5);
    tape(c, 170, 5, 30, 0.5);
  },
};

const roster: Look = {
  size: [190, 210],
  paint(c, text, random) {
    paper(c, 190, 210, "#f4f2e9", random);
    const all = text.split("\n");
    const rows = all.slice(1, -1);
    type(c, all[0]!, box(12, 12, 166, 22), 14, { bold: true, align: "center" });
    fill(c, box(14, 40, 162, 12), "rgba(60,62,75,0.14)");
    print(c, "day", 20, 48.5, 5.5, { bold: true });
    print(c, "who", 62, 48.5, 5.5, { bold: true });
    rows.forEach((row, i) => {
      const y = 52 + i * 24;
      const [day = "", ...who] = row.split(" ");
      line(c, 14, y + 24, 176, y + 24, 0.4);
      print(c, day, 20, y + 16, 9, { bold: true });
      pen(c, who.join(" "), box(62, y + 4, 110, 16), { hand: "marker", random, most: 10 });
    });
    frame(c, box(14, 40, 162, 12 + rows.length * 24), 0.8);
    line(c, 52, 40, 52, 52 + rows.length * 24, 0.4);
    pen(c, all.at(-1)!, box(16, 182, 158, 20), {
      hand: "hurried",
      random,
      most: 8,
      colour: "#b3231b",
    });
    tape(c, 14, 6, 26, -0.7);
    tape(c, 176, 6, 26, 0.7);
  },
};

const clipboard: Look = {
  size: [180, 245],
  paint(c, text, random) {
    // The board, the sheet, then the clip over both.
    fill(c, box(0, 0, 180, 245), "#8a5a2d");
    shade(c, [0, 0, 180, 245], "255,220,170,0.2", "40,20,0,0.3", true);
    c.save();
    c.translate(10, 16);
    paper(c, 160, 220, "#f5f3ea", random);
    const [title, rest] = head(text);
    type(c, title, box(12, 16, 136, 22), 10, { bold: true, align: "center" });
    line(c, 10, 42, 150, 42, 0.9);
    const rows = rest.split("\n");
    const step = Math.min(34, 140 / rows.length);
    rows.forEach((row, i) => {
      const y = 48 + i * step;
      type(c, row, box(14, y, 132, step), 8, { family: "monospace", down: 0.5 });
      line(c, 12, y + step, 148, y + step, 0.25, "#8a8d93");
    });
    print(c, "inspector:", 14, 204, 5, { colour: "#55585e" });
    autograph(c, 48, 202, 50, BLUE, random);
    line(c, 42, 207, 146, 207, 0.3);
    c.restore();
    fill(c, box(60, 4, 60, 20), "#9da2a8");
    shade(c, [60, 4, 60, 20], "255,255,255,0.5", "40,44,50,0.35");
    disc(c, 90, 10, 3.4, "#53575d");
    fill(c, box(54, 22, 72, 5), "#7d828a");
  },
};

const receipt: Look = {
  size: [80, 150],
  density: 3,
  paint(c, text, random) {
    paper(c, 80, 150, "#f7f6f1", random);
    // Torn off at both ends.
    c.save();
    c.globalCompositeOperation = "destination-out";
    for (let x = 0; x < 80; x += 5) {
      poly(
        c,
        [
          [x, 0],
          [x + 2.5, 3],
          [x + 5, 0],
        ],
        "#000",
      );
      poly(
        c,
        [
          [x, 150],
          [x + 2.5, 146],
          [x + 5, 150],
        ],
        "#000",
      );
    }
    c.restore();
    const [title, rest] = head(text);
    toastMark(c, 32, 7, 16, "#333");
    const mono = { family: "monospace", align: "center" } as const;
    print(c, "OFFICE & SERVER OUTLET", 40, 29, 4.4, { ...mono, bold: true, within: 72 });
    print(c, title, 40, 40, 7, { ...mono, bold: true });
    dashed(c, 5, 45, 75, 45);
    type(c, rest, box(5, 50, 70, 62), 4.8, { family: "monospace", leading: 1.6 });
    dashed(c, 5, 116, 75, 116);
    print(c, "no returns, no refunds", 40, 122, 3.4, mono);
    for (let x = 14; x < 66; x += between(random, 1, 2.2))
      fill(c, box(x, 127, between(random, 0.3, 1), 14), "#222");
  },
};

const bingo: Look = {
  size: [190, 190],
  paint(c, text, random) {
    paper(c, 190, 190, "#fbf3d6", random);
    const [title, rest] = head(text);
    type(c, title, box(10, 8, 170, 24), 16, { bold: true, align: "center", colour: "#9a2a1c" });
    rest.split("\n").forEach((row, i) => {
      const y = 36 + i * 29;
      frame(c, box(10, y, 170, 29), 0.8);
      frame(c, box(16, y + 8, 13, 13), 0.8);
      type(c, row.replace(/^\[.\]\s*/, ""), box(36, y + 3, 138, 23), 10, { down: 0.5 });
      if (row.startsWith("[x]")) {
        const o = { colour: "#c0271c", width: 1.6, random };
        scribble(
          c,
          [
            [14, y + 6],
            [23, y + 15],
            [32, y + 24],
          ],
          o,
        );
        scribble(
          c,
          [
            [31, y + 5],
            [22, y + 15],
            [13, y + 23],
          ],
          o,
        );
      }
    });
  },
};

const tally: Look = {
  size: [180, 130],
  paint(c, text, random) {
    paper(c, 180, 130, "#f3f1e8", random);
    const [title, rest] = head(text);
    type(c, title, box(10, 10, 160, 20), 14, { bold: true, align: "center" });
    line(c, 12, 34, 168, 34, 1);
    // One line per drinker, the strokes never wrap.
    const rows = rest.split("\n");
    rows.forEach((row, i) => {
      const [who = "", ...strokes] = row.split(/\s+/);
      const y = 40 + (i * 82) / rows.length;
      const o = { hand: "marker" as const, random, most: 13 };
      pen(c, who, box(14, y, 44, 22), o);
      pen(c, strokes.join(" "), box(62, y, 112, 22), o);
    });
    coffeeRing(c, 148, 100, 16, random);
    tape(c, 90, 3, 34, 0.03);
  },
};

const badgeLog: Look = {
  size: [200, 170],
  paint(c, text, random) {
    paper(c, 200, 170, "#f4f4ee", random);
    for (let y = 30; y < 160; y += 22) fill(c, box(16, y, 168, 11), "rgba(90,160,110,0.18)");
    punched(c, 7, [12, 34, 56, 78, 100, 122, 144, 162], 2.4);
    punched(c, 193, [12, 34, 56, 78, 100, 122, 144, 162], 2.4);
    dashed(c, 14, 0, 14, 170);
    dashed(c, 186, 0, 186, 170);
    const [title, rest] = head(text);
    print(c, title, 24, 20, 9, { family: "monospace", bold: true, within: 156 });
    type(c, rest, box(24, 34, 154, 124), 8, { family: "monospace", leading: 1.8 });
  },
};

const phishingReport: Look = {
  size: [180, 150],
  paint(c, text, random) {
    paper(c, 180, 150, "#f5f4ef", random);
    fill(c, box(0, 0, 180, 30), "#23355e");
    const [title, rest] = head(text);
    type(c, title, box(10, 5, 160, 20), 11, { bold: true, colour: "#fff", down: 0.5 });
    const rows = rest.split("\n");
    rows.forEach((row, i) => {
      const y = 40 + i * 30;
      type(c, row, box(14, y, 152, 18), 9.5, { down: 0.5 });
      fill(c, box(14, y + 20, [140, 6, 22][i % 3]!, 5), ["#b3231b", "#19713a", "#c99a1c"][i % 3]!);
    });
    pin(c, 90, 4, 4);
    ring(c, { x: 45, y: 79, rx: 40, ry: 10 }, { colour: "#19713a", width: 0.9, random });
  },
};

const report: Look = {
  size: [148, 180],
  paint(c, text, random) {
    paper(c, 148, 180, "#f4f2ea", random);
    formSheet(c, text, random, 148, 180);
    coffeeRing(c, 122, 150, 16, random);
    dogEar(c, 148, 180, 14);
  },
};

export const OFFICE = {
  invoice,
  wetInvoice,
  form,
  carbonForm,
  orderForm,
  checklist,
  costSheet,
  roster,
  clipboard,
  receipt,
  bingo,
  tally,
  badgeLog,
  phishingReport,
  report,
};
