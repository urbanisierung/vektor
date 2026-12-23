/** What people wrote, folded, framed, taped up or fed to the shredder. */
import { between, pick } from "../random";
import type { Ctx } from "../types";
import type { Hand } from "./hand";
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
  poly,
  punched,
  stamp,
  type,
} from "./kit";
import { blotch, coffeeRing, paper, print, scribble, shade, tape, toastMark } from "./stock";

const BLUE = "#1d3f9e";
const PENCIL = "#43444b";

function ruled(c: Ctx, x: number, y: number, w: number, h: number, step: number) {
  for (let at = y + step; at < y + h; at += step) line(c, x, at, x + w, at, 0.25, "#9db6d6");
}

const lined: Look = {
  size: [148, 165],
  paint(c, text, random) {
    paper(c, 148, 165, "#f6f3e6", random);
    ruled(c, 0, 8, 148, 154, 11);
    line(c, 17, 0, 17, 165, 0.4, "#d88b8b");
    punched(c, 7, [40, 120]);
    pen(c, text, box(22, 18, 116, 136), { hand: "neat", random, most: 9, colour: "#1b2f8f" });
    dogEar(c, 148, 165, 13);
  },
};

const phoneList: Look = {
  size: [150, 105],
  paint(c, text, random) {
    paper(c, 150, 105, "#f7efd8", random);
    frame(c, box(4, 4, 142, 97), 0.6, "#a0641f");
    pen(c, text, box(11, 11, 128, 84), { hand: "grandma", random, most: 10, down: 0.4 });
  },
};

/** A letter lying on the envelope it came in. */
const enveloped: Look = {
  size: [240, 180],
  paint(c, text, random) {
    c.save();
    c.translate(8, 22);
    c.rotate(-0.05);
    paper(c, 220, 140, "#d9c9a3", random);
    poly(
      c,
      [
        [0, 0],
        [110, 66],
        [220, 0],
      ],
      "rgba(90,60,20,0.14)",
    );
    line(c, 0, 0, 110, 66, 0.5, "rgba(90,60,20,0.4)");
    line(c, 220, 0, 110, 66, 0.5, "rgba(90,60,20,0.4)");
    c.restore();
    c.save();
    c.translate(34, 6);
    c.rotate(0.025);
    fill(c, box(2, 3, 172, 164), "rgba(0,0,0,0.18)");
    paper(c, 172, 164, "#f6f2e6", random);
    toastMark(c, 75, 9, 22);
    line(c, 0, 82, 172, 82, 0.3, "rgba(90,70,40,0.25)");
    type(c, text, box(16, 40, 140, 96), 11, { family: "serif", align: "center", down: 0.5 });
    autograph(c, 100, 148, 44, BLUE, random);
    c.restore();
  },
};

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

const farewell: Look = {
  size: [240, 170],
  paint(c, text, random) {
    paper(c, 240, 170, "#f7f1df", random);
    line(c, 120, 0, 120, 170, 0.8, "rgba(90,60,20,0.3)");
    shade(c, [100, 0, 20, 170], "90,60,20,0", "90,60,20,0.14", true);
    const [greeting, rest] = head(text);
    pen(c, greeting, box(126, 26, 108, 96), {
      hand: "marker",
      random,
      most: 19,
      align: "center",
      down: 0.5,
      colour: "#9a2a1c",
    });
    pen(c, rest, box(126, 132, 108, 30), { hand: "ballpoint", random, most: 8, align: "center" });
    // Thirty-one signatures, one each.
    for (let i = 0; i < 31; i++) {
      const [col, row] = [i % 4, Math.floor(i / 4)];
      const x = 9 + col * 26 + between(random, -3, 3);
      const y = 16 + row * 20 + between(random, -5, 5);
      const ink = pick(random, ["#1d3f9e", "#1b1c20", "#19713a", "#b3231b", "#6a2a8a"]);
      autograph(c, x, y, between(random, 17, 25), ink, random);
    }
    for (let i = 0; i < 46; i++)
      disc(
        c,
        between(random, 128, 234),
        between(random, 6, 24),
        1.4,
        pick(random, ["#e86a3a", "#2f8fd0", "#ffd21f", "#2fa45a"]),
      );
  },
};

const sealed: Look = {
  size: [160, 200],
  paint(c, text, random) {
    paper(c, 160, 200, "#f4ebd3", random);
    line(c, 0, 66, 160, 66, 0.3, "rgba(90,70,40,0.2)");
    line(c, 0, 134, 160, 134, 0.3, "rgba(90,70,40,0.2)");
    pen(c, text, box(18, 22, 126, 116), { hand: "grandma", random, most: 12 });
    // Wax, pressed with her thimble.
    disc(c, 42, 166, 17, "#8c1f1a");
    for (let i = 0; i < 9; i++)
      disc(c, 42 + Math.cos(i * 0.7) * 15, 166 + Math.sin(i * 0.7) * 15, 5, "#8c1f1a");
    disc(c, 42, 166, 10, "#a32d24");
    print(c, "G", 42, 171, 13, { family: "serif", bold: true, align: "center", colour: "#6d1510" });
    // A pressed forget-me-not.
    const leaf = { colour: "#6a7a3a", width: 1, random };
    scribble(
      c,
      [
        [92, 188],
        [108, 168],
        [130, 154],
      ],
      leaf,
    );
    scribble(
      c,
      [
        [106, 171],
        [118, 176],
        [126, 174],
      ],
      leaf,
    );
    for (const [x, y] of [
      [132, 150],
      [120, 154],
      [129, 164],
    ] as const) {
      for (let i = 0; i < 5; i++)
        disc(c, x + Math.cos(i * 1.26) * 3.6, y + Math.sin(i * 1.26) * 3.6, 2.8, "#7d8fc4");
      disc(c, x, y, 1.6, "#d8b13c");
    }
  },
};

const memo: Look = {
  size: [160, 190],
  paint(c, text, random) {
    paper(c, 160, 190, "#f4f3ee", random);
    print(c, "INTERNAL MEMO", 16, 22, 10, { bold: true });
    print(c, "distribution: in theory", 144, 22, 3.6, { align: "right", colour: "#55585e" });
    line(c, 16, 28, 144, 28, 1.2);
    type(c, text, box(16, 40, 128, 132), 8.4, { family: "monospace", leading: 1.55 });
    stamp(c, "NOT SENT", { x: 116, y: 174, size: 7 }, random);
  },
};

const proposal: Look = {
  size: [170, 160],
  paint(c, text, random) {
    paper(c, 170, 160, "#f5f4ee", random);
    const [title, rest] = head(text);
    fill(c, box(12, 16, 146, 18), "#23355e");
    type(c, title, box(16, 18, 138, 14), 8, { bold: true, colour: "#fff", down: 0.5 });
    type(c, rest, box(14, 44, 142, 102), 8, { family: "monospace", leading: 1.55 });
    tape(c, 85, 5, 44, -0.03);
    tape(c, 85, 156, 44, 0.04);
  },
};

const redDraft: Look = {
  size: [170, 190],
  paint(c, text, random) {
    paper(c, 170, 190, "#f5f2e8", random);
    print(c, "DRAFT 14", 154, 16, 5, { bold: true, align: "right", colour: "#999" });
    const [hello, rest] = head(text);
    type(c, hello, box(18, 30, 134, 14), 9, { family: "serif" });
    type(c, rest, box(18, 58, 134, 100), 10, { family: "serif", leading: 2.1 });
    const red = { colour: "#c0271c", width: 0.9, random };
    // Red ink: a comma, "valued" again, and the heart.
    scribble(
      c,
      [
        [104, 36],
        [102, 41],
        [99, 44],
      ],
      red,
    );
    scribble(
      c,
      [
        [46, 45],
        [62, 46],
        [78, 44],
      ],
      red,
    );
    pen(c, "valued!!", box(52, 19, 50, 9), { hand: "hurried", random, most: 7, colour: "#c0271c" });
    scribble(
      c,
      [
        [132, 158],
        [120, 148],
        [118, 138],
        [126, 134],
        [132, 141],
        [139, 133],
        [147, 138],
        [144, 149],
        [132, 158],
      ],
      red,
    );
  },
};

const webPrint: Look = {
  size: [180, 200],
  paint(c, text, random) {
    paper(c, 180, 200, "#f8f8f5", random);
    print(c, "https://blog.example/zero-trust", 10, 10, 4, { colour: "#777" });
    print(c, "1/1", 170, 10, 4, { colour: "#777", align: "right" });
    const all = text.split("\n");
    const end = type(c, all[0]!, box(16, 22, 148, 36), 14, { bold: true, family: "serif" });
    type(c, all.slice(1).join("\n"), box(16, end + 8, 148, 44), 10, { leading: 2 });
    // The rest fades into the paywall.
    for (let y = 112; y < 156; y += 7) {
      const grey = `rgba(40,40,45,${0.3 - (y - 112) / 160})`;
      fill(c, box(16, y, between(random, 120, 148), 2.4), grey);
    }
    fill(c, box(30, 150, 120, 30), "#1f2430");
    print(c, "SUBSCRIBE TO READ", 90, 165, 8, { bold: true, align: "center", colour: "#fff" });
    print(c, "from €9 a month, per paragraph", 90, 174, 4.6, { align: "center", colour: "#fc9" });
  },
};

const lectern: Look = {
  size: [170, 190],
  paint(c, text, random) {
    paper(c, 170, 190, "#f6f1e0", random);
    frame(c, box(8, 8, 154, 174), 1.4, "#8a2d1c");
    const [title, rest] = head(text);
    type(c, title, box(16, 18, 138, 30), 11, { bold: true, family: "serif", align: "center" });
    line(c, 40, 54, 130, 54, 0.8, "#8a2d1c");
    type(c, rest, box(22, 66, 130, 70), 10, { family: "serif", leading: 1.8 });
    pen(c, "and how do we find them? - w.", box(20, 146, 132, 32), {
      hand: "hurried",
      random,
      most: 8,
      colour: PENCIL,
    });
  },
};

const shredded: Look = {
  size: [190, 200],
  paint(c, text, random) {
    paper(c, 190, 120, "#f5f3ea", random);
    const all = text.split("\n");
    type(c, all[0]!, box(12, 12, 166, 26), 13, { bold: true, align: "center" });
    type(c, all.slice(1).join("\n"), box(20, 46, 150, 64), 13, { leading: 2 });
    // Below the middle it is already strips.
    c.save();
    for (let x = 1; x < 188; x += 7) {
      const long = between(random, 45, 76);
      c.save();
      c.translate(x, 120);
      c.rotate(between(random, -0.05, 0.05));
      fill(c, box(0, 0, 5.6, long), "#efede3");
      for (let y = 3; y < long - 3; y += between(random, 4, 9))
        fill(c, box(1, y, between(random, 1, 4), 1.2), "rgba(30,30,35,0.55)");
      c.restore();
    }
    c.restore();
    fill(c, box(0, 114, 190, 9), "#2b2d31");
    fill(c, box(0, 117, 190, 2), "#111");
  },
};

const tag: Look = {
  size: [180, 96],
  paint(c, text, random) {
    poly(
      c,
      [
        [26, 0],
        [180, 0],
        [180, 96],
        [26, 96],
        [0, 70],
        [0, 26],
      ],
      "#d8b47a",
    );
    for (let i = 0; i < 900; i++)
      fill(c, box(between(random, 8, 176), between(random, 2, 94), 0.7, 0.4), "#b8925a");
    disc(c, 17, 48, 8, "#8a6a3c");
    disc(c, 17, 48, 4.4, "#4a3a22");
    scribble(
      c,
      [
        [0, 30],
        [9, 40],
        [16, 48],
        [8, 66],
        [0, 76],
      ],
      {
        colour: "#e8e2d0",
        width: 1.3,
        random,
      },
    );
    type(c, text, box(34, 8, 138, 80), 10, { family: "monospace", bold: true, down: 0.5 });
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

const notices: Look = {
  size: [180, 190],
  paint(c, text, random) {
    for (const [a, x, y] of [
      [-0.09, 6, 22],
      [0.07, 24, 4],
    ] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      paper(c, 140, 160, "#ddd2ae", random);
      c.restore();
    }
    c.save();
    c.translate(18, 16);
    paper(c, 146, 166, "#e8dfbf", random);
    const all = text.split("\n\n");
    type(c, all[0]!, box(12, 14, 122, 50), 11, { bold: true, align: "center" });
    line(c, 14, 66, 132, 66, 0.6);
    const later = all.slice(1).join("\n").split("\n");
    later.forEach((row, i) =>
      type(c, row, box(12, 74 + i * 26, 122, 24), 10, { bold: true, align: "center", down: 0.5 }),
    );
    stamp(c, "UNREAD", { x: 104, y: 150, size: 9 }, random);
    blotch(c, 40, 140, 40, { colour: "110,80,30", alpha: 0.25 });
    c.restore();
  },
};

const returned: Look = {
  size: [220, 150],
  paint(c, text, random) {
    paper(c, 220, 150, "#e3d5b0", random);
    frame(c, box(170, 10, 38, 30), 0.6, "#666");
    toastMark(c, 178, 12, 24);
    const [to, rest] = head(text);
    const [first, last] = rest.split("\n\n");
    type(c, `${to}\n${first ?? ""}`, box(24, 26, 130, 56), 12, { family: "monospace" });
    stamp(c, last ?? "", { x: 110, y: 112, size: 10, angle: -0.08 }, random);
    for (let i = 0; i < 4; i++)
      scribble(
        c,
        [
          [120, 14 + i * 5],
          [145, 19 + i * 5],
          [175, 13 + i * 5],
        ],
        {
          colour: "rgba(30,30,40,0.5)",
          width: 0.9,
          random,
        },
      );
  },
};

const flyer: Look = {
  size: [170, 200],
  paint(c, text, random) {
    paper(c, 170, 200, "#fff3d6", random);
    const [title, rest] = head(text);
    fill(c, box(0, 0, 170, 50), "#c8341d");
    type(c, title, box(8, 8, 154, 34), 18, {
      bold: true,
      colour: "#fff6e0",
      align: "center",
      down: 0.5,
    });
    for (let i = 0; i < 11; i++)
      poly(
        c,
        [
          [i * 16, 50],
          [i * 16 + 8, 63],
          [i * 16 + 16, 50],
        ],
        i % 2 ? "#e8a02c" : "#2f7d5a",
      );
    toastMark(c, 64, 70, 42);
    type(c, rest, box(14, 122, 142, 70), 9, { align: "center", family: "serif" });
  },
};

export const HANDMADE = {
  lined,
  phoneList,
  enveloped,
  magazine,
  openBook,
  jotter,
  visitors,
  farewell,
  sealed,
  memo,
  proposal,
  redDraft,
  webPrint,
  lectern,
  shredded,
  tag,
  logbook,
  notices,
  returned,
  flyer,
};
