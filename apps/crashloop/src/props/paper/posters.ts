/** Posters, stickers and mug prints: a picture from the composer and words set around it. */
import { pick } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { compose } from "./figures/compose";
import { ellipse, HUE, INK, PAPER_WHITE, Pen, type Pt, rrect } from "./figures/ink";
import { block, type TextStyle } from "./figures/type";

const W = 420;
const H = 594;

export const POSTER_LAYOUTS = [
  "motivational",
  "meme",
  "propaganda",
  "minimal",
  "tour",
  "safety",
  "wanted",
  "diploma",
] as const;
export type PosterLayout = (typeof POSTER_LAYOUTS)[number];

/** The layout that the words ask for; without a hint one of those that suit anything. */
export function layoutOf(text: string, random: Random): PosterLayout {
  const t = text.toLowerCase();
  if (/\bdays? (since|without)\b|\bsafety\b/.test(t)) return "safety";
  if (/\bwanted\b|\breward\b/.test(t)) return "wanted";
  if (/\bcertificate\b|\bdiploma\b|\bcertified\b|\baward(ed)?\b/.test(t)) return "diploma";
  if (/\btour\b|\bconf(erence)?\b|\bsummit\b|\bfestival\b|\bmeetup\b|\blive\b/.test(t))
    return "tour";
  const lines = text.split(/\n|\|/);
  if (lines.length === 2) return "meme";
  if (/^\s*[\p{L}'-]{4,16}\s*[:\n]/u.test(text)) return "motivational";
  return pick(random, ["propaganda", "minimal", "motivational", "meme"] as const);
}

/** "TITLE: line" or two sentences or lines, as a head and the rest. */
export function headAndRest(text: string): [string, string] {
  const m = /^\s*(.+?)\s*(?:\n|\||:\s|(?<=[.!?])\s)\s*([\s\S]*)$/.exec(text);
  return m ? [m[1]!, m[2]!.replaceAll("|", " ")] : [text.trim(), ""];
}

interface Sheet {
  c: Ctx;
  random: Random;
  pen: Pen;
  text: string;
  picture: string;
}

const fill = (c: Ctx, color: string, x = 0, y = 0, w = W, h = H): void => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const frame = (c: Ctx, color: string, inset: number, width: number): void => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset);
};
const type = (
  s: Sheet,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  style: TextStyle,
) => block(s.c, text, x, y, w, h, style);
const show = (s: Sheet, x: number, y: number, width: number, height: number): void =>
  compose(s.c, s.picture, { x, y, width, height }, s.random);

/** Printed dots that grow towards the bottom. */
function halftone(c: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = color;
  for (let j = 0; j * 7 < h; j++)
    for (let i = 0; i * 7 < w; i++) {
      const r = 3.3 * ((j * 7) / h) ** 1.4;
      c.beginPath();
      c.arc(x + i * 7 + (j % 2) * 3.5, y + j * 7, r, 0, Math.PI * 2);
      c.fill();
    }
}

const LAYOUTS: Record<PosterLayout, (s: Sheet) => void> = {
  motivational(s) {
    const [head, rest] = headAndRest(s.text);
    fill(s.c, "#14131a");
    fill(s.c, PAPER_WHITE, 36, 40, 348, 374);
    show(s, 40, 44, 340, 366);
    s.c.strokeStyle = "#8d8894";
    s.c.lineWidth = 1.4;
    s.c.strokeRect(29, 33, 362, 388);
    const serif = { font: "serif", color: "#f4efe2" };
    type(s, head.toUpperCase(), 30, 438, 360, 62, {
      ...serif,
      weight: 400,
      spacing: 0.14,
      max: 52,
    });
    fill(s.c, "#8d8894", 130, 510, 160, 1);
    type(s, rest, 48, 520, 324, 48, { ...serif, weight: 400, italic: true, max: 19, leading: 1.3 });
  },
  meme(s) {
    const lines = s.text.split(/\n|\|/);
    const [top, bottom] =
      lines.length > 1 ? [lines[0]!, lines.slice(1).join(" ")] : headAndRest(s.text);
    fill(s.c, "#9fd4e0");
    show(s, 10, 120, 400, 360);
    const heavy = { weight: 900, color: "#ffffff", outline: INK, max: 58, leading: 1.05 };
    type(s, top.toUpperCase(), 18, 14, 384, 104, { ...heavy, valign: bottom ? "middle" : "top" });
    type(s, bottom.toUpperCase(), 18, 476, 384, 104, heavy);
  },
  propaganda(s) {
    const [head, rest] = headAndRest(s.text);
    fill(s.c, "#c7402d");
    s.c.fillStyle = "#e8a23a";
    for (let i = 0; i < 24; i += 2) {
      s.c.beginPath();
      s.c.moveTo(210, 250);
      for (const k of [i, i + 1])
        s.c.lineTo(
          210 + 800 * Math.cos((k * Math.PI) / 12),
          250 + 800 * Math.sin((k * Math.PI) / 12),
        );
      s.c.fill();
    }
    halftone(s.c, "#7c1f24", 0, 260, W, 200);
    s.pen.form(ellipse(210, 254, 176), "#f6e7c1", { flat: true, w: 6 });
    show(s, 82, 126, 256, 256);
    fill(s.c, "#26222e", 0, 446, W, 148);
    const style = { weight: 900, color: "#f6e7c1" };
    type(s, head.toUpperCase(), 22, 20, 376, 70, {
      ...style,
      max: 56,
      outline: "#26222e",
      leading: 1,
    });
    type(s, rest.toUpperCase(), 24, 458, 372, 118, { ...style, max: 40, color: "#f2c04c" });
    frame(s.c, "#f6e7c1", 9, 3);
  },
  minimal(s) {
    const [head, rest] = headAndRest(s.text);
    fill(s.c, pick(s.random, ["#f3efe4", "#e9eee6", "#f4e9e1"]));
    const accent = pick(s.random, [HUE.red, HUE.blue, HUE.teal, HUE.orange]);
    s.c.fillStyle = accent;
    s.c.beginPath();
    s.c.arc(232, 232, 148, 0, Math.PI * 2);
    s.c.fill();
    show(s, 72, 92, 276, 276);
    const style = { align: "left" as const, valign: "bottom" as const, color: "#211f28" };
    type(s, head, 40, 388, 340, 120, {
      ...style,
      weight: 800,
      max: 50,
      leading: 1.05,
      spacing: -0.02,
    });
    fill(s.c, accent, 40, 522, 44, 6);
    type(s, rest, 40, 532, 340, 34, { ...style, valign: "top", weight: 400, max: 17 });
  },
  tour(s) {
    const [head, ...rows] = s.text.split(/\n|\|/);
    const dates =
      rows.length > 0
        ? rows
        : ["MON  staging", "TUE  staging again", "WED  rollback", "FRI  production"];
    fill(s.c, "#211d35");
    halftone(s.c, "#3a3163", 0, 0, W, 330);
    type(s, head!.toUpperCase(), 24, 18, 372, 112, {
      weight: 900,
      color: "#ffd45c",
      max: 62,
      leading: 1,
    });
    s.pen.form(rrect(70, 142, 280, 216, 12), "#f6e7c1", { flat: true, w: 4 });
    show(s, 76, 146, 268, 208);
    const row = Math.min(34, 200 / dates.length);
    dates.forEach((line, i) => {
      const y = 376 + i * row;
      const [when, ...where] = line.trim().split(/\s{2,}|\s+[-–]\s+/);
      fill(s.c, "#5b4f8f", 40, y, 340, 1);
      const style = { max: row * 0.55, color: PAPER_WHITE };
      if (where.length === 0) type(s, when!, 40, y + 2, 340, row - 4, style);
      else {
        type(s, when!, 40, y + 2, 108, row - 4, {
          ...style,
          align: "left",
          color: "#ff8f7a",
          weight: 900,
        });
        type(s, where.join(" "), 156, y + 2, 224, row - 4, {
          ...style,
          align: "right",
          weight: 500,
        });
      }
    });
  },
  safety(s) {
    const days = /\b\d+\b/.exec(s.text)?.[0] ?? "0";
    const words = s.text
      .replace(/\b\d+\b/, "")
      .replace(/^\W+/, "")
      .trim();
    const [head, rest] = headAndRest(words);
    fill(s.c, "#f4f2ea");
    fill(s.c, "#1f7a4d", 0, 0, W, 92);
    type(s, "SAFETY THIRD", 20, 14, 380, 64, { weight: 900, color: PAPER_WHITE, max: 34 });
    type(s, head.toUpperCase(), 30, 104, 360, 80, { weight: 900, max: 36 });
    s.pen.form(rrect(110, 192, 200, 148, 10), PAPER_WHITE, { flat: true, w: 6 });
    type(s, days, 120, 200, 180, 132, {
      weight: 900,
      font: "monospace",
      color: "#c7402d",
      max: 150,
    });
    show(s, 100, 348, 220, 170);
    type(s, rest, 30, 520, 360, 40, { max: 18, weight: 500 });
    s.c.save();
    s.c.beginPath();
    s.c.rect(0, 566, W, 28);
    s.c.clip();
    fill(s.c, "#f5c93c", 0, 566, W, 28);
    for (let x = -30; x < W + 30; x += 36)
      s.pen.flat(
        [
          [x, 594],
          [x + 18, 594],
          [x + 46, 566],
          [x + 28, 566],
        ],
        INK,
      );
    s.c.restore();
  },
  wanted(s) {
    const [head, rest] = headAndRest(s.text.replace(/^\s*wanted\b[:!.]?\s*/i, ""));
    fill(s.c, "#e8d3a0");
    frame(s.c, "#5a3a22", 16, 6);
    frame(s.c, "#5a3a22", 26, 1.5);
    const style = { font: "serif", weight: 900, color: "#4a2a18" };
    type(s, "WANTED", 40, 34, 340, 92, { ...style, max: 90, spacing: 0.04 });
    type(s, "DEAD OR RUNNING", 60, 126, 300, 26, { ...style, max: 22, spacing: 0.2 });
    s.c.fillStyle = "#f4e6bd";
    s.c.fillRect(62, 162, 296, 254);
    show(s, 68, 168, 284, 242);
    s.c.strokeStyle = "#5a3a22";
    s.c.lineWidth = 3;
    s.c.strokeRect(62, 162, 296, 254);
    type(s, head, 40, 428, 340, 66, { ...style, max: 32 });
    type(s, rest, 48, 500, 324, 66, { ...style, weight: 400, max: 21 });
  },
  diploma(s) {
    const [head, rest] = headAndRest(s.text);
    fill(s.c, "#f5edd6");
    frame(s.c, "#8a6a2a", 18, 9);
    frame(s.c, "#8a6a2a", 32, 1.5);
    for (const x of [32, W - 32])
      for (const y of [32, H - 32]) s.pen.form(ellipse(x, y, 9), "#d9b354", { w: 2 });
    const serif = { font: "serif", color: "#2c2438" };
    type(s, "Hyperloaf GmbH", 50, 48, 320, 30, { ...serif, italic: true, weight: 400, max: 22 });
    type(s, head, 50, 84, 320, 112, { ...serif, weight: 700, max: 44, leading: 1.05 });
    type(s, rest, 62, 202, 296, 86, { ...serif, weight: 400, max: 21, leading: 1.3 });
    show(s, 105, 294, 210, 180);
    fill(s.c, "#2c2438", 52, 522, 150, 1);
    type(s, "the Management", 52, 526, 150, 20, { ...serif, weight: 400, italic: true, max: 14 });
    s.c.strokeStyle = "#2b3f8c";
    s.c.lineWidth = 1.6;
    s.c.beginPath();
    for (let i = 0; i <= 60; i++)
      s.c.lineTo(64 + i * 2, 510 + Math.sin(i * 0.9) * 9 * s.random() - i * 0.1);
    s.c.stroke();
    const seal: Pt[] = ellipse(322, 512, 40).map(([x, y], i) =>
      i % 3 === 0 ? [x, y] : [322 + (x - 322) * 0.9, 512 + (y - 512) * 0.9],
    );
    s.pen.form(seal, "#c23b2e", { w: 2 });
    type(s, "REAL\nSEAL", 297, 492, 50, 40, { weight: 900, color: "#f8e1c8", max: 15 });
  },
};

/** Paper that has hung on a wall for a while. */
function age(c: Ctx, random: Random): void {
  c.fillStyle = "rgba(236,214,160,0.1)";
  c.fillRect(0, 0, W, H);
  const sun = c.createLinearGradient(0, 0, W, H);
  sun.addColorStop(0, "rgba(255,252,235,0.14)");
  sun.addColorStop(0.55, "rgba(255,252,235,0)");
  sun.addColorStop(1, "rgba(60,40,20,0.1)");
  c.fillStyle = sun;
  c.fillRect(0, 0, W, H);
  // Folded twice: each crease has a lit and a shaded side.
  for (const [x, y, w, h] of [
    [0, H / 2, W, 1.4],
    [W / 2, 0, 1.4, H],
  ] as const) {
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.fillRect(x, y, w, h);
    c.fillStyle = "rgba(40,25,10,0.14)";
    c.fillRect(x + (w < h ? 1.4 : 0), y + (w < h ? 0 : 1.4), w, h);
  }
  for (let i = 0; i < 700; i++) {
    c.fillStyle = random() < 0.5 ? "rgba(90,60,30,0.14)" : "rgba(255,255,255,0.2)";
    c.fillRect(random() * W, random() * H, 1, 1);
  }
}

/** A poster for the wall; `picture` is a description for the composer. */
export function poster(
  text: string,
  picture: string,
  random: Random,
  layout: PosterLayout = layoutOf(text, random),
): Drawing {
  return {
    width: W,
    height: H,
    density: 1.2,
    paint(c, r) {
      c.save();
      LAYOUTS[layout]({ c, random: r, pen: new Pen(c, r, 3), text, picture });
      age(c, r);
      c.restore();
    },
  };
}

const SHAPES: Record<string, (inset: number) => Pt[]> = {
  round: (k) => ellipse(35, 35, 34.5 - k),
  square: (k) => rrect(0.5 + k, 0.5 + k, 69 - 2 * k, 69 - 2 * k, 13 - k * 0.6),
  hexagon: (k) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      return [35 + Math.cos(a) * (35 - k * 1.15), 35 + Math.sin(a) * (35 - k * 1.15)] as const;
    }),
};
const GROUNDS = ["#ffd45c", "#9fd4e0", "#f6a6bb", "#b9dd92", "#c6b4e6", "#ffb27a"];

/** A die-cut sticker; outside its shape it is transparent. */
export function sticker(text: string, picture: string, random: Random): Drawing {
  const shape = pick(random, Object.keys(SHAPES));
  const ground = pick(random, GROUNDS);
  return {
    width: 70,
    height: 70,
    density: 3,
    paint(c, r) {
      const pen = new Pen(c, r, 0.7);
      pen.flat(SHAPES[shape]!(0), "#ffffff");
      c.save();
      pen.flat(SHAPES[shape]!(3.2), ground);
      c.clip();
      // Round and hexagon are narrow at the bottom: their words stand higher.
      const low = shape === "square";
      const h = text ? (low ? 52 : 47) : 62;
      compose(c, picture, { x: 35 - h / 2, y: text ? (low ? 2 : 3) : 5, width: h, height: h }, r);
      if (text)
        block(c, text.toUpperCase(), low ? 9 : 12, low ? 46 : 42, low ? 52 : 46, low ? 17 : 14, {
          weight: 900,
          color: "#ffffff",
          outline: INK,
          max: 8.5,
          leading: 1.05,
        });
      c.restore();
      pen.line(SHAPES[shape]!(3.2), 0.8, INK, true);
      pen.line(SHAPES[shape]!(0.2), 0.3, "#c9c5bd", true);
    },
  };
}

/** The wrap-around print of a mug: the motif faces front at x = 120, the rest is left clear. */
export function mugPrint(text: string, picture: string, _random: Random): Drawing {
  return {
    width: 240,
    height: 85,
    density: 1.6,
    paint(c, r) {
      const h = text ? 70 : 80;
      compose(c, picture, { x: 120 - h / 2, y: text ? 0 : 2, width: h, height: h }, r);
      if (text)
        block(c, text, 81, 61, 78, 23, {
          weight: 900,
          max: 11,
          leading: 1.08,
          outline: PAPER_WHITE,
        });
    },
  };
}

const POSTERS: readonly [PosterLayout, string, string][] = [
  [
    "motivational",
    "PATIENCE: The DNS change will propagate. So will your retirement.",
    "a skeleton waiting at a desk",
  ],
  [
    "meme",
    "one does simply edit prod|with kubectl edit, at 5 pm, on a Friday",
    "a smug cat on a keyboard",
  ],
  ["propaganda", "COMRADE! | Label your resources before they label you", "a toaster saluting"],
  ["minimal", "It's not DNS. There is no way it's DNS. It was DNS.", "a crying duck"],
  [
    "tour",
    "YAML WORLD TOUR\nMON  Indentation Hell\nTUE  Norway = false\nWED  Tabs: The Reckoning\nTHU  anchors & aliases\nFRI  CANCELLED (deploy)",
    "a robot cheering",
  ],
  [
    "safety",
    "0 days since someone ran delete on the wrong context. Current record: 4.",
    "a toaster panicking",
  ],
  [
    "wanted",
    "WANTED: The Friday Deployer. Last seen saying 'it's just a config change'.",
    "a smug dev",
  ],
  [
    "diploma",
    "Certified Turner Off And On Again: awarded for courage in restarting the pod without reading a single log.",
    "a trophy",
  ],
];
const STICKERS: readonly [string, string][] = [
  ["it works on my cluster", "a smug toaster with sunglasses"],
  ["I survived the standup", "a sleeping sloth"],
  ["crumb loop back-off", "a crying burnt toast"],
  ["ask me about YAML. don't.", "an angry dinosaur"],
  ["on call, send snacks", "a panicking donut"],
  ["this could have been an email", "a neutral cat"],
  ["kubectl apply hope", "a happy unicorn"],
  ["0/3 nodes available", "a sad pod"],
];
const MUGS: readonly [string, string][] = [
  ["DON'T DEPLOY BEFORE COFFEE", "a sleeping toaster"],
  ["this is fine-grained access control", "a calm dog"],
  ["World's Okayest SRE", "a sweating person"],
  ["MEETING SURVIVOR", "a skeleton"],
];

const named = (prefix: string, i: number): string => `${prefix}-${i + 1}`;
/** Fixed seeds for the choices made before painting. */
const fixed =
  (i: number): Random =>
  () =>
    (i * 0.37 + 0.13) % 1;

export const POSTER_SAMPLES: Readonly<Record<string, Drawing>> = Object.fromEntries([
  ...POSTERS.map(([layout, text, pic], i) => [
    `poster-${layout}`,
    poster(text, pic, fixed(i), layout),
  ]),
  ...STICKERS.map(([text, pic], i) => [named("sticker", i), sticker(text, pic, fixed(i))]),
  ...MUGS.map(([text, pic], i) => [named("mugprint", i), mugPrint(text, pic, fixed(i))]),
]);
