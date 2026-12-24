/** Bound things: books, notebooks, the visitors' book, the inflight magazine. */
import { between, pick } from "../random";
import type { Hand } from "./hand";
import {
  box,
  dashed,
  disc,
  fill,
  head,
  line,
  type Look,
  pen,
  poly,
  punched,
  ruled,
  type,
} from "./kit";
import { coffeeRing, paper, print, shade, toastMark } from "./stock";

const magazine: Look = {
  size: [200, 260],
  paint(c, text, random) {
    paper(c, 200, 260, "#f8f6f0", random);
    fill(c, box(0, 0, 200, 78), "#e86a3a");
    print(c, "ABOVE THE CRUMBS · the inflight magazine", 12, 13, 5, { colour: "#fff" });
    // A sunny piece of toast in the sky.
    disc(c, 168, 44, 22, "#ffd86b");
    toastMark(c, 153, 29, 30);
    const [title, ...rest] = text.split("\n");
    type(c, title!, box(12, 20, 128, 54), 19, { bold: true, colour: "#fff", leading: 1.1 });
    type(c, rest.join(" "), box(12, 84, 176, 24), 9, { italic: true, family: "serif" });
    const asked = ["is it toast?", "whose toast?", "how brown?", "but why?", "may we land?"];
    asked.forEach((q, i) => {
      const y = 120 + i * 23;
      print(c, `${i + 1}.`, 14, y + 8, 11, { bold: true, colour: "#e86a3a" });
      print(c, q, 28, y + 8, 8, { family: "serif" });
      for (const k of [13, 17])
        fill(c, box(28, y + k, between(random, 90, 155), 1.6), "rgba(40,40,45,0.25)");
    });
    print(c, "34", 188, 252, 7, { bold: true, align: "right" });
    // A boarding pass, laid across question four.
    c.save();
    c.translate(108, 194);
    c.rotate(-0.13);
    fill(c, box(-62, -15, 150, 34), "rgba(0,0,0,0.2)");
    fill(c, box(-64, -18, 150, 34), "#e9f1f7");
    fill(c, box(-64, -18, 150, 9), "#23507a");
    print(c, "BOARDING PASS", -60, -11, 5.5, { bold: true, colour: "#fff" });
    print(c, "C. HYPER   LOAF → ORBIT", -60, 0, 5.6, { family: "monospace" });
    print(c, "SEAT 1A   GATE 404", -60, 9, 5.6, { family: "monospace" });
    dashed(c, 48, -18, 48, 16);
    for (let x = 53; x < 82; x += 2.4) fill(c, box(x, -5, between(random, 0.5, 1.6), 17), "#222");
    c.restore();
    shade(c, [0, 0, 18, 260], "40,30,10,0.3", "40,30,10,0", true);
  },
};

const BLUE = "#1d3f9e";
const PENCIL = "#43444b";

/** An open book: two pages, the words on the right one. */
const openBook: Look = {
  size: [320, 220],
  density: 1.8,
  paint(c, text, random) {
    fill(c, box(0, 0, 320, 220), "#4a2a1a");
    c.save();
    c.translate(7, 6);
    paper(c, 306, 208, "#f2ead6", random);
    c.restore();
    shade(c, [130, 6, 30, 208], "80,60,30,0", "80,60,30,0.3", true);
    shade(c, [160, 6, 30, 208], "80,60,30,0.3", "80,60,30,0", true);
    for (let y = 36; y < 190; y += 9)
      fill(c, box(24, y, y % 54 === 36 ? 80 : 120, 2), "rgba(40,35,25,0.28)");
    const [title, rest] = head(text);
    type(c, title, box(178, 30, 122, 50), 14, {
      bold: true,
      family: "serif",
      align: "center",
      down: 1,
    });
    line(c, 200, 88, 280, 88, 0.6, "#8a4b16");
    type(c, rest, box(178, 100, 122, 92), 11, { family: "serif", leading: 1.5 });
    print(c, "1", 239, 205, 6, { family: "serif", align: "center" });
    print(c, "ii", 80, 205, 6, { family: "serif", align: "center" });
  },
};

const jotter: Look = {
  size: [300, 200],
  density: 1.8,
  paint(c, text, random) {
    fill(c, box(0, 0, 300, 200), "#24558a");
    c.save();
    c.translate(6, 6);
    paper(c, 288, 188, "#f4f3ea", random);
    c.restore();
    ruled(c, 6, 14, 288, 176, 12);
    line(c, 150, 6, 150, 194, 0.8, "#777");
    for (let y = 30; y < 190; y += 38) line(c, 146, y, 154, y + 6, 0.8, "#999");
    const all = text.split("\n");
    const table = all.filter((l) => l.includes("|"));
    if (table.length) {
      pen(c, all[0]!, box(18, 20, 120, 24), { hand: "neat", random, most: 12, colour: PENCIL });
      line(c, 18, 40, 130, 40, 0.5, PENCIL);
      table.forEach((row, i) => {
        const y = 52 + i * 33;
        const [who = "", level = "", came = ""] = row.split(" | ");
        const o = { hand: "neat" as const, random, colour: PENCIL };
        pen(c, who, box(16, y, 126, 14), { ...o, most: 8 });
        pen(c, `level ${level}`, box(162, y, 50, 14), { ...o, most: 8 });
        pen(c, came, box(216, y, 72, 14), { ...o, most: 8 });
        line(c, 14, y + 22, 140, y + 22, 0.4, PENCIL);
        line(c, 160, y + 22, 290, y + 22, 0.4, PENCIL);
      });
      line(c, 212, 46, 212, 182, 0.4, PENCIL);
      coffeeRing(c, 95, 170, 18, random);
    } else {
      // Her log runs over both pages.
      const o = { hand: "grandma" as const, random, most: 15, colour: "#1b2f8f" };
      pen(c, all.slice(0, 1).join("\n"), box(16, 22, 126, 164), o);
      pen(c, all.slice(1).join("\n"), box(162, 22, 122, 164), o);
    }
    // The pencil in the fold.
    c.save();
    c.translate(150, 100);
    c.rotate(0.04);
    fill(c, box(-3, -70, 6, 130), "#e7b21f");
    fill(c, box(-1, -70, 2, 130), "#f6cc4a");
    poly(
      c,
      [
        [-3, 60],
        [3, 60],
        [0, 72],
      ],
      "#d9b48a",
    );
    poly(
      c,
      [
        [-1, 68],
        [1, 68],
        [0, 72],
      ],
      "#222",
    );
    fill(c, box(-3, -78, 6, 8), "#d9707c");
    c.restore();
  },
};

const visitors: Look = {
  size: [280, 190],
  density: 1.8,
  paint(c, text, random) {
    fill(c, box(0, 0, 280, 190), "#5a1f1f");
    c.save();
    c.translate(6, 6);
    paper(c, 268, 178, "#f3ecd8", random);
    c.restore();
    shade(c, [126, 6, 14, 178], "80,60,30,0", "80,60,30,0.25", true);
    shade(c, [140, 6, 14, 178], "80,60,30,0.25", "80,60,30,0", true);
    const all = text.split("\n");
    print(c, "VISITORS", 20, 22, 9, { bold: true, family: "serif", colour: "#5a1f1f" });
    print(c, "please sign in, and also out", 150, 22, 5, { family: "serif", italic: true });
    line(c, 16, 28, 264, 28, 0.8, "#5a1f1f");
    const step = 150 / Math.max(4, all.length);
    for (let y = 30 + step; y < 180; y += step) line(c, 16, y, 264, y, 0.25, "#9d9276");
    all.forEach((row, i) => {
      const hand: Hand = i === 0 ? "capitals" : pick(random, ["neat", "ballpoint"] as const);
      const b = box(20, 32 + i * step, 240, step - 3);
      const cells = row.split(/\s{2,}/);
      const o = { hand, random, most: 13, colour: i ? BLUE : "#222" };
      if (cells.length < 2) pen(c, row, b, o);
      else {
        pen(c, cells[0]!, { ...b, width: 112 }, o);
        pen(c, cells[1]!, box(152, b.y, 108, b.height), o);
      }
    });
  },
};

const logbook: Look = {
  size: [240, 170],
  paint(c, text, random) {
    paper(c, 240, 170, "#eee8d4", random);
    const [title, rest] = head(text);
    print(c, title, 26, 24, 12, { bold: true, family: "serif" });
    print(c, "date · name · reason · returned", 232, 24, 5, { align: "right", colour: "#666" });
    line(c, 20, 30, 232, 30, 1);
    for (let y = 50; y < 165; y += 20) line(c, 20, y, 232, y, 0.3, "#8d8570");
    const [entry = "", back = ""] = rest.split("\n");
    pen(c, entry, box(26, 35, 204, 13), { hand: "ballpoint", random, most: 9, colour: BLUE });
    pen(c, back, box(130, 55, 100, 13), { hand: "ballpoint", random, most: 8, colour: BLUE });
    // Holes, a chain, and the pen that never wrote.
    punched(c, 11, [40, 130]);
    c.lineWidth = 1.4;
    c.strokeStyle = "#8e9298";
    for (let i = 0; i < 17; i++) {
      c.beginPath();
      c.ellipse(14 + i * 6.4, 130 + Math.sin(i / 5) * 24, 4, 2.4, Math.cos(i / 5) * 0.6, 0, 7);
      c.stroke();
    }
    fill(c, box(122, 130, 78, 7), "#1d2a55");
    fill(c, box(196, 130, 10, 7), "#b9bdc3");
    poly(
      c,
      [
        [206, 130],
        [216, 133.5],
        [206, 137],
      ],
      "#8e9298",
    );
  },
};

export const BOOKS = { openBook, jotter, visitors, logbook, magazine };
