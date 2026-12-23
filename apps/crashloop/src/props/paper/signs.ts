/** Signs by what they are made of: brass, laminate, card on a string, floor paint, cloth. */
import { between } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { write } from "./hand";
import { box, disc, drawn, fill, frame, head, line, type Look, pen, poly, type } from "./kit";
import { sign } from "./sign";
import { blotch, coffeeRing, paper, print, scribble, shade, tape, toastMark } from "./stock";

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

const lamina: Look = {
  size: [297, 210],
  density: 1.8,
  paint(c, text, random) {
    fill(c, box(0, 0, 297, 210), "rgba(210,225,238,0.6)");
    c.save();
    c.translate(9, 9);
    paper(c, 279, 192, "#fbfaf4", random);
    c.restore();
    const [title, rest] = head(text);
    fill(c, box(9, 9, 279, 8), "#23355e");
    // A list needs the room more than its heading does.
    const list = rest.split("\n").length > 2;
    const tall = list ? 36 : rest ? 70 : 170;
    type(c, title, box(22, 22, 253, tall), rest ? 34 : 52, {
      bold: true,
      align: "center",
      down: 0.5,
    });
    if (rest)
      type(c, rest, box(24, list ? 62 : 100, 249, list ? 108 : 78), 24, {
        align: "center",
        down: 0.5,
        leading: 1.3,
      });
    toastMark(c, 252, 172, 20);
    print(c, "Facility Management", 22, 190, 7, { colour: "#666" });
    shade(c, [120, 0, 50, 210], "255,255,255,0", "255,255,255,0.22", true);
    shade(c, [170, 0, 50, 210], "255,255,255,0.22", "255,255,255,0", true);
  },
};

/** Cardboard on a string, for wearing. */
const neck: Look = {
  size: [300, 260],
  density: 1.6,
  paint(c, text, random) {
    const string = { colour: "#d9cfb2", width: 3, wobble: 1, random };
    scribble(
      c,
      [
        [46, 72],
        [96, 24],
        [150, 4],
      ],
      string,
    );
    scribble(
      c,
      [
        [254, 72],
        [204, 24],
        [150, 4],
      ],
      string,
    );
    c.save();
    c.translate(10, 56);
    paper(c, 280, 200, "#b98d57", random);
    for (let x = 4; x < 280; x += 7) fill(c, box(x, 0, 2, 200), "rgba(90,55,20,0.08)");
    for (const x of [36, 244]) disc(c, x, 16, 6, "#4a3218");
    pen(c, text, box(22, 30, 236, 158), {
      hand: "marker",
      random,
      most: 34,
      align: "center",
      down: 0.5,
      colour: "#141416",
    });
    c.restore();
  },
};

const counter: Look = {
  size: [360, 300],
  density: 1.6,
  paint(c, text, random) {
    paper(c, 360, 300, "#eef0ec", random);
    frame(c, box(6, 6, 348, 288), 5, "#23355e");
    const rows = text.split("\n");
    const digits = rows.pop()!;
    type(c, rows.join(" "), box(24, 20, 312, 92), 34, {
      bold: true,
      align: "center",
      down: 0.5,
    });
    // Three flip cards; only the last one has ever been used.
    for (let i = 0; i < 3; i++) {
      const x = 48 + i * 90;
      fill(c, box(x + 4, 128, 84, 140), "rgba(0,0,0,0.25)");
      fill(c, box(x, 122, 84, 140), "#1b1c20");
      shade(c, [x, 122, 84, 70], "255,255,255,0.14", "255,255,255,0.02");
      if (i === 2)
        print(c, digits, x + 42, 232, 108, { bold: true, align: "center", colour: "#f4f2e8" });
      line(c, x, 192, x + 84, 192, 2, "#000");
      for (const side of [x - 3, x + 81]) fill(c, box(side, 185, 6, 14), "#8d9094");
    }
    print(c, "Hyperloaf safety programme", 180, 285, 9, { align: "center", colour: "#666" });
  },
};

/** Yellow floor tape around what it says. Transparent beyond. */
const floor: Look = {
  size: [600, 420],
  density: 1,
  paint(c, text, random) {
    c.strokeStyle = "#f2bd10";
    c.lineWidth = 34;
    c.setLineDash([70, 26]);
    c.strokeRect(22, 22, 556, 376);
    c.setLineDash([]);
    fill(c, box(56, 56, 488, 308), "#f2bd10");
    const [title, rest] = head(text);
    type(c, title, box(76, 72, 448, rest ? 110 : 270), 68, {
      bold: true,
      align: "center",
      down: 0.5,
    });
    if (rest) type(c, rest, box(76, 196, 448, 150), 46, { bold: true, align: "center", down: 0.5 });
    // Trodden on.
    for (let i = 0; i < 60; i++)
      blotch(c, random() * 600, random() * 420, between(random, 8, 45), {
        colour: "70,60,45",
        alpha: between(random, 0.05, 0.16),
      });
  },
};

const sag = (x: number) => 20 + Math.sin((x / 6000) * Math.PI) * 45;
const wave = (x: number) => Math.sin(x / 70) * 22 * (x / 600);

const banner: Look = {
  size: [6000, 700],
  density: 0.34,
  paint(c, text, random) {
    // Bunting of small toasts on a sagging cord.
    for (let x = 0; x < 6000; x += 40) line(c, x, sag(x), x + 40, sag(x + 40), 7, "#7a5a30");
    for (let i = 0; i < 40; i++) {
      const x = 40 + i * 150;
      toastMark(c, x, sag(x), 90);
    }
    // The right end has come loose and hangs.
    poly(
      c,
      [
        [120, 150],
        [4900, 170],
        [5900, 320],
        [5860, 690],
        [4800, 600],
        [120, 610],
      ],
      "#f6ecd2",
    );
    for (let i = 0; i < 40; i++)
      blotch(c, between(random, 200, 5600), between(random, 200, 550), between(random, 80, 260), {
        colour: "140,100,40",
        alpha: 0.07,
      });
    const [title, rest] = head(text);
    type(c, title, box(300, 180, 4600, 280), 260, {
      bold: true,
      colour: "#c8341d",
      align: "center",
    });
    pen(c, rest, box(600, 470, 4000, 120), {
      hand: "marker",
      random,
      most: 90,
      align: "center",
      colour: "#23507a",
    });
    for (const x of [140, 4880]) disc(c, x, 185, 22, "#6b6e73");
  },
};

const flag: Look = {
  size: [600, 380],
  density: 1,
  paint(c, text) {
    const top: [number, number][] = [];
    for (let x = 0; x <= 600; x += 25) top.push([x, 30 + wave(x)]);
    const low = top.map(([x, y]): [number, number] => [x, y + 300]).toReversed();
    poly(c, [...top, ...low], "#1e2a52");
    for (let x = 0; x < 600; x += 50)
      poly(
        c,
        [
          [x, 30 + wave(x)],
          [x + 25, 30 + wave(x + 25)],
          [x + 25, 330 + wave(x + 25)],
          [x, 330 + wave(x)],
        ],
        `rgba(${Math.sin(x / 70) > 0 ? "255,255,255,0.09" : "0,0,0,0.2"})`,
      );
    for (const y of [40, 320]) disc(c, 14, y, 9, "#c9ccd0");
    toastMark(c, 255, 60, 90, "#d8a45c");
    type(c, text, box(40, 180, 520, 110), 58, {
      bold: true,
      family: "monospace",
      colour: "#fbf3da",
      align: "center",
      down: 0.5,
    });
    print(c, "half mast is a release strategy", 300, 310, 13, {
      align: "center",
      colour: "#9aa7d0",
      italic: true,
    });
  },
};

const prohibition: Look = {
  size: [520, 200],
  density: 1.4,
  paint(c, text, random) {
    paper(c, 520, 200, "#f5f4f0", random);
    fill(c, box(0, 0, 520, 200), "rgba(190,20,20,0.92)");
    frame(c, box(10, 10, 500, 180), 5, "#fff");
    disc(c, 92, 100, 62, "#fff");
    print(c, "FRI", 92, 120, 54, { bold: true, align: "center", colour: "#b3231b" });
    c.strokeStyle = "#b3231b";
    c.lineWidth = 14;
    c.beginPath();
    c.arc(92, 100, 66, 0, Math.PI * 2);
    c.moveTo(46, 54);
    c.lineTo(138, 146);
    c.stroke();
    type(c, text, box(180, 30, 310, 140), 56, {
      bold: true,
      colour: "#fff",
      align: "center",
      down: 0.5,
    });
  },
};

/** The dishwasher's magnet, which turns. */
const magnet: Look = {
  size: [150, 90],
  paint(c, text) {
    c.fillStyle = "#2c8a57";
    c.beginPath();
    c.roundRect(0, 0, 150, 90, 14);
    c.fill();
    disc(c, 75, 14, 4, "#d8e6dc");
    type(c, text, box(14, 24, 122, 54), 38, {
      bold: true,
      colour: "#fff",
      align: "center",
      down: 0.5,
    });
    shade(c, [0, 0, 150, 45], "255,255,255,0.3", "255,255,255,0");
  },
};

/** A brown paper tag, tied to the cable, a line for every year. */
const cableTag: Look = {
  size: [150, 220],
  paint(c, text, random) {
    scribble(
      c,
      [
        [75, 2],
        [66, 20],
        [75, 34],
        [86, 16],
        [75, 2],
      ],
      {
        colour: "#d9cfb2",
        width: 1.6,
        random,
      },
    );
    poly(
      c,
      [
        [30, 16],
        [120, 16],
        [148, 46],
        [148, 220],
        [2, 220],
        [2, 46],
      ],
      "#d8b47a",
    );
    disc(c, 75, 34, 8, "#8a6a3c");
    disc(c, 75, 34, 4, "#4a3a22");
    const [title, rest] = head(text);
    pen(c, title, box(12, 50, 126, 38), {
      hand: "capitals",
      random,
      most: 12,
      align: "center",
      colour: "#141416",
    });
    line(c, 12, 92, 138, 92, 0.5, "#6a4a20");
    rest.split("\n").forEach((row, i) => {
      const hand = (["ballpoint", "hurried", "marker"] as const)[i % 3]!;
      pen(c, row, box(12, 98 + i * 40, 128, 38), { hand, random, most: 10 });
    });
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

const tent: Look = {
  size: [200, 120],
  paint(c, text, random) {
    paper(c, 200, 120, "#f7f5ec", random);
    shade(c, [0, 0, 200, 20], "90,70,40,0.25", "90,70,40,0");
    const [title, rest] = head(text);
    type(c, title, box(12, 18, 176, 52), 32, { bold: true, align: "center", down: 0.5 });
    type(c, rest, box(12, 72, 176, 34), 15, { align: "center", family: "serif", italic: true });
  },
};

const ropeCard: Look = {
  size: [280, 200],
  paint(c, text, random) {
    paper(c, 280, 200, "#f3ead4", random);
    frame(c, box(9, 9, 262, 182), 2.2, "#a8842c");
    frame(c, box(15, 15, 250, 170), 0.7, "#a8842c");
    const [title, rest] = head(text);
    type(c, title, box(26, 30, 228, 48), 24, { bold: true, family: "serif", align: "center" });
    type(c, rest, box(30, 88, 220, 84), 22, { family: "serif", align: "center", down: 0.4 });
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

/** A laminated sheet with coffee where it says not to. */
const ringed: Look = {
  size: lamina.size,
  density: 1.8,
  paint(c, text, random) {
    lamina.paint(c, text, random);
    for (const [x, y] of [
      [52, 46],
      [238, 60],
      [70, 158],
      [214, 150],
    ] as const)
      coffeeRing(c, x + between(random, -8, 8), y, 24, random);
  },
};

/** A note taped over whatever was there. */
const taped: Look = {
  size: [297, 210],
  density: 1.6,
  paint(c, text, random) {
    paper(c, 297, 210, "#f7f5ee", random);
    const [title, rest] = head(text);
    pen(c, title, box(22, 26, 253, 90), {
      hand: "marker",
      random,
      most: 62,
      align: "center",
      down: 0.5,
    });
    pen(c, rest, box(22, 126, 253, 66), {
      hand: "marker",
      random,
      most: 30,
      align: "center",
      colour: "#1d3f9e",
    });
    for (const [x, y, a] of [
      [14, 12, -0.75],
      [283, 12, 0.75],
    ] as const)
      tape(c, x, y, 44, a);
  },
};

export const SIGN_LOOKS = {
  brass,
  wayfinding,
  lamina,
  neck,
  counter,
  floor,
  banner,
  flag,
  prohibition,
  magnet,
  cableTag,
  stencil,
  placard,
  enamel,
  tent,
  ropeCard,
  brand,
  ringed,
  taped,
};

export const SIGN_OF: Readonly<Record<string, keyof typeof SIGN_LOOKS>> = {
  "ada-platfrom-sign": "brass",
  "ada-moved-sign": "floor",
  "ada-bob-rules": "lamina",
  "ada-phone-rule": "lamina",
  "ada-days-since": "counter",
  "ada-queue-rope": "ropeCard",
  "ada-policy-sign": "wayfinding",
  "door-8081": "taped",
  "bob-noun": "ropeCard",
  "days-since-dns": "counter",
  "front-row-sign": "brass",
  "towel-rules": "lamina",
  "node-5-sign": "ringed",
  "robot-sign": "neck",
  "lobby-welcome": "brand",
  "lobby-days": "counter",
  "desk-chair": "lamina",
  "kitchen-dishwasher": "magnet",
  "warroom-blameless": "brass",
  "console-feature-flag": "flag",
  "console-friday": "prohibition",
  "customers-megacorp-nda": "brass",
  "operator-moved-chair": "floor",
  "platform-redis-fridge": "taped",
  "vault-rotate": "brass",
  "storage-logs": "stencil",
  "customers-orbit-crumbs": "stencil",
  "nodes-node-5-spill": "stencil",
  "nodes-cable": "cableTag",
  "controlplane-hush": "brass",
  "security-password-rules": "lamina",
  "legacy-no": "enamel",
  "rooftop-uplink": "stencil",
  "rooftop-cloud": "placard",
  "td-banner": "banner",
  "td-operator-sign": "neck",
  "td-reserved": "tent",
};

/** "+ " lines, written by somebody on a strip of tape under the official words. */
function scrawled(look: Look, text: string): Drawing {
  const added = text.split("\n").filter((l) => l.startsWith("+ "));
  const official = text
    .split("\n")
    .filter((l) => !l.startsWith("+ "))
    .join("\n");
  const made = drawn(look, official);
  if (!added.length) return made;
  const [w, h] = look.size;
  return {
    ...made,
    paint(c, random, time) {
      made.paint(c, random, time);
      const size = h / 22;
      fill(c, box(w * 0.3, h - size * 3, w * 0.68, size * 2.6), "rgba(240,230,190,0.95)");
      write(c, added.map((l) => l.slice(2)).join(" "), {
        hand: "hurried",
        random,
        x: w * 0.64,
        y: h - size * 2.6,
        size,
        width: w * 0.64,
        align: "center",
        color: "#1d3f9e",
      });
    },
  };
}

export function signFor(id: string, text: string, random: Random): Drawing {
  const kind = Object.hasOwn(SIGN_OF, id) ? SIGN_OF[id] : undefined;
  return kind ? scrawled(SIGN_LOOKS[kind], text) : sign(text, random);
}
