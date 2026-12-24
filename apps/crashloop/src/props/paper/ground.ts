/** What hangs in the ground floor besides the props: banners, posters and boards of the house. */
import type { Drawing } from "../types";
import { WAY_ART } from "./ground-ways";
import { artwork } from "./posters";
import {
  type Art,
  ellipse,
  fig,
  frame,
  HUE,
  line,
  note,
  PAPER_WHITE,
  poster,
  rays,
  rect,
  rrect,
  type Sheet,
  speckle,
  tape,
  type,
} from "./art/kit";
import { INKS } from "./stock";

const NAVY = "#1d2747";
const CREAM = "#f6ead0";
const NIGHT = "#141a2e";

/** Cloth, metres high, read from across the hall: few words, a coarse picture. */
const banner = (paint: (s: Sheet) => void): Art => ({
  width: 1500,
  height: 3300,
  density: 0.36,
  aged: false,
  paint(s) {
    paint(s);
    // Folds of a cloth that hangs from a rod.
    for (let i = 0; i < 9; i++) {
      const x = (i + 0.2 + s.random() * 0.6) * (s.w / 9);
      const fold = s.c.createLinearGradient(x - 70, 0, x + 70, 0);
      fold.addColorStop(0, "rgba(0,0,0,0)");
      fold.addColorStop(0.45, `rgba(0,0,0,${0.05 + s.random() * 0.06})`);
      fold.addColorStop(0.6, "rgba(255,255,255,0.07)");
      fold.addColorStop(1, "rgba(0,0,0,0)");
      s.c.fillStyle = fold;
      s.c.fillRect(x - 70, 0, 140, s.h);
    }
    rect(s, "rgba(0,0,0,0.25)", 0, 0, s.w, 26);
    rect(s, "rgba(0,0,0,0.18)", 0, s.h - 40, s.w, 40);
  },
});

const golden = banner((s) => {
  rect(s, "#e8a13a");
  rays(s, 750, 1500, "#f0b454", 32);
  s.pen.form(ellipse(750, 1500, 640), CREAM, { flat: true, w: 14 });
  fig(s, "toast", 210, 930, 1080, { mood: "happy", pose: "cheer" });
  type(s, "99.9 %", 90, 130, 1320, 420, { weight: 900, color: NAVY, max: 380 });
  type(s, "GOLDEN", 90, 540, 1320, 260, { weight: 900, color: NAVY, max: 250, spacing: 0.1 });
  rect(s, NAVY, 0, 2330, 1500, 970);
  type(s, "The other 0.1 %\nis also toast.", 110, 2410, 1280, 420, {
    weight: 800,
    color: CREAM,
    max: 170,
  });
  type(s, "HYPERLOAF", 110, 2960, 1280, 150, { weight: 900, color: "#e8a13a", spacing: 0.3 });
});

const butter = banner((s) => {
  rect(s, NAVY);
  type(s, "MOVE\nFAST", 100, 120, 1300, 760, { weight: 900, color: CREAM, max: 400, leading: 1 });
  fig(s, "toaster", 260, 960, 980, { mood: "sunglasses", pose: "run" });
  for (const [x, y, w] of [
    [60, 1240, 210],
    [20, 1420, 260],
    [90, 1610, 180],
  ] as const)
    line(
      s,
      [
        [x, y],
        [x + w, y],
      ],
      22,
      "#e8a13a",
    );
  rect(s, "#e8a13a", 0, 2050, 1500, 1250);
  type(s, "AND\nBUTTER\nTHINGS", 100, 2110, 1300, 900, {
    weight: 900,
    color: NAVY,
    max: 330,
    leading: 1.02,
  });
  type(s, "Rollbacks: ask Ute.", 100, 3060, 1300, 130, { weight: 700, color: NAVY, max: 96 });
});

const ship = poster((s) => {
  rect(s, "#9ccfd8");
  rect(s, "#2c6f86", 0, 330, 420, 264);
  type(s, "SHIP IT.", 20, 16, 380, 100, { weight: 900, color: NAVY, max: 88 });
  fig(s, "ship", 14, 130, 240, { mood: "happy" });
  fig(s, "iceberg", 236, 170, 190);
  for (let i = 0; i < 7; i++)
    line(
      s,
      [
        [20 + i * 58, 372 + (i % 2) * 14],
        [52 + i * 58, 368 + (i % 2) * 14],
      ],
      4,
      "#8fc4d2",
    );
  type(s, "The ship is a metaphor.\nThe iceberg is in the backlog.", 24, 430, 372, 120, {
    weight: 800,
    color: PAPER_WHITE,
    max: 31,
    leading: 1.4,
  });
});

const again = poster((s) => {
  rect(s, "#e2543f");
  type(s, "HAVE YOU TRIED\nTURNING IT ON", 24, 26, 372, 112, {
    weight: 900,
    color: CREAM,
    max: 46,
  });
  s.pen.form(ellipse(210, 290, 132), CREAM, { flat: true, w: 5 });
  fig(s, "button", 100, 176, 220, { mood: "smug" });
  type(s, "AND ON\nAGAIN?", 24, 440, 372, 104, { weight: 900, color: CREAM, max: 56 });
  type(s, "Three times is a strategy.", 24, 552, 372, 26, { weight: 600, color: CREAM, max: 19 });
});

const meeting = poster((s) => {
  rect(s, "#f7c53d");
  rect(s, NIGHT, 0, 0, 420, 150);
  type(s, "THIS MEETING\nCOULD HAVE BEEN", 20, 14, 380, 122, {
    weight: 900,
    color: CREAM,
    max: 44,
  });
  fig(s, "manager", 6, 236, 180, { mood: "happy", pose: "point" });
  fig(s, "sloth", 254, 262, 160, { mood: "sleeping" });
  fig(s, "toast", 132, 188, 156, { mood: "smug" });
  s.pen.form(rrect(40, 400, 340, 24, 6), "#7a4d30");
  type(s, "A TOAST", 20, 436, 380, 104, { weight: 900, color: NIGHT, max: 92 });
  type(s, "4 minutes. Everybody leaves happy.", 20, 548, 380, 28, { weight: 700, max: 20 });
});

const docs = poster((s) => {
  rect(s, "#6cab5a");
  rect(s, CREAM, 26, 26, 368, 542);
  type(s, "READ THE DOCS", 40, 44, 340, 64, { weight: 900, color: "#2f5a2a", max: 44 });
  fig(s, "sloth", 70, 120, 280, { mood: "sleeping" });
  type(s, "Last updated: soon", 40, 410, 340, 40, { font: "monospace", weight: 700, max: 27 });
  note(s, "who has written them?", { hand: "marker", x: 50, y: 470, size: 21, color: INKS[1] });
  note(s, "- we thought YOU", { hand: "hurried", x: 150, y: 514, size: 21, color: INKS[2] });
});

const cache = poster((s) => {
  rect(s, "#2b2150");
  speckle(s, 160, 2, 0, 0.5);
  s.pen.form(ellipse(312, 120, 58), "#f0e6b4", { flat: true });
  fig(s, "ghost", 84, 110, 260, { mood: "crying" });
  type(s, "THE CACHE REMEMBERS", 22, 384, 376, 76, { weight: 900, color: "#d9ccff", max: 60 });
  type(s, "what you deleted on Tuesday.\nIt is stale. It is still here.", 26, 482, 368, 78, {
    weight: 600,
    color: "#b7a6ea",
    max: 24,
    leading: 1.4,
  });
});

const hug = poster((s) => {
  rect(s, "#f0a9b8");
  rays(s, 210, 300, "#f5bccb");
  type(s, "HUG A SERVER", 20, 20, 380, 84, { weight: 900, color: "#5c1730", max: 58 });
  fig(s, "server-rack", 78, 112, 200, { mood: "happy" });
  fig(s, "dev", 196, 128, 200, { mood: "happy", pose: "cheer", flip: true });
  type(s, "It is warm.\nIt is lonely.\nIt has 412 days of uptime.", 24, 350, 372, 130, {
    weight: 800,
    color: "#5c1730",
    max: 32,
    leading: 1.3,
  });
  rect(s, "#5c1730", 0, 508, 420, 86);
  type(s, "Do not hug node-5. It is sticky.", 20, 522, 380, 58, {
    weight: 700,
    color: "#f7d3dc",
    max: 24,
  });
});

/** The colours of the little lamps, as explained by nobody who has built one. */
const lamps = poster((s) => {
  rect(s, NIGHT);
  frame(s, "#e8a13a", 14, 5);
  type(s, "WHAT THE LIGHTS MEAN", 34, 34, 352, 64, { weight: 900, color: CREAM, max: 40 });
  const rows = [
    ["#4fe08a", "steady", "it works"],
    ["#4fe08a", "blinking", "it works on something"],
    ["#ffb22e", "steady", "it is thinking"],
    ["#ffb22e", "blinking", "it is thinking about you"],
    ["#ff4a35", "steady", "ask Ute"],
    ["#ff4a35", "blinking", "Ute knows"],
    ["#5aa7ff", "any", "for show"],
  ] as const;
  rows.forEach(([colour, how, what], i) => {
    const y = 134 + i * 60;
    s.c.save();
    s.c.shadowColor = colour;
    s.c.shadowBlur = 24;
    s.pen.dot(62, y + 14, 14, colour);
    s.c.restore();
    type(s, how, 92, y, 100, 28, { align: "left", weight: 600, color: "#93a0c4", max: 22 });
    type(s, what, 194, y, 196, 28, { align: "left", weight: 800, color: CREAM, max: 22 });
  });
});

const crumbs = poster((s) => {
  rect(s, "#f7c53d");
  rect(s, NIGHT, 0, 0, 420, 24);
  for (let x = -20; x < 440; x += 48)
    s.pen.flat(
      [
        [x, 0],
        [x + 24, 0],
        [x, 24],
        [x - 24, 24],
      ],
      "#f7c53d",
    );
  type(s, "BEYOND THIS POINT", 24, 40, 372, 46, { weight: 900, max: 38 });
  for (const [i, [name, words]] of (
    [
      ["mug", "NO COFFEE"],
      ["toast", "NO CRUMBS"],
      ["ceo", "NO PITCHES"],
      ["fire", "NO FRIDAYS"],
    ] as const
  ).entries()) {
    const [x, y] = [34 + (i % 2) * 190, 104 + Math.floor(i / 2) * 218];
    s.pen.form(ellipse(x + 80, y + 80, 76), PAPER_WHITE, { flat: true });
    fig(s, name, x + 30, y + 28, 100);
    s.pen.line(ellipse(x + 80, y + 80, 76), 13, "#c7322a", true);
    line(
      s,
      [
        [x + 28, y + 28],
        [x + 132, y + 132],
      ],
      13,
      "#c7322a",
    );
    type(s, words, x - 10, y + 164, 180, 30, { weight: 900, max: 25 });
  }
  type(s, "The machines are eating.", 24, 548, 372, 28, { weight: 700, max: 22 });
});

/** Yes, that kind of space. */
const space = poster((s) => {
  rect(s, "#0b1030");
  speckle(s, 260, 2, 0, 0.8);
  type(s, "SPACE", 20, 20, 380, 104, { weight: 900, color: CREAM, max: 100, spacing: 0.1 });
  s.pen.form(ellipse(330, 440, 150), "#3f7fc0");
  fig(s, "rocket", 70, 130, 250, { mood: "happy" });
  s.pen.line(
    [
      [30, 158],
      [30, 330],
    ],
    2,
    "#6f86c8",
  );
  for (const y of [158, 200, 242, 284, 330]) s.pen.dot(30, y, 4, "#e8a13a");
  rect(s, "rgba(6,9,28,0.78)", 0, 424, 420, 170);
  type(s, "THE FINAL INDENTATION", 20, 432, 380, 66, { weight: 900, color: "#e8a13a", max: 34 });
  type(s, "Two of them. Never a tab.", 20, 506, 380, 46, {
    font: "monospace",
    weight: 700,
    color: CREAM,
    max: 24,
  });
});

const queue = poster((s) => {
  rect(s, "#4a7fc4");
  type(s, "YOUR CALL IS\nIMPORTANT", 22, 22, 376, 118, { weight: 900, color: CREAM, max: 58 });
  fig(s, "phone", 34, 160, 170, { mood: "sleeping" });
  fig(s, "snail", 206, 214, 190, { mood: "happy" });
  s.pen.form(rrect(34, 366, 352, 78, 12), CREAM, { flat: true });
  type(s, "You are number 48,211", 48, 378, 324, 54, { weight: 900, color: NAVY, max: 31 });
  type(s, "to our metrics.", 22, 456, 376, 62, { weight: 900, color: CREAM, max: 48 });
  type(s, "(It went to voicemail. The voicemail is full.)", 22, 530, 376, 40, {
    weight: 600,
    color: "#d5e3f7",
    max: 19,
  });
});

const vision = poster((s) => {
  rect(s, "#d9ab44");
  rect(s, "#191512", 16, 16, 388, 562);
  type(s, "VISION 2031", 34, 34, 352, 60, {
    font: "serif",
    weight: 700,
    color: "#e9c871",
    max: 52,
    spacing: 0.08,
  });
  fig(s, "graph-up", 40, 104, 340);
  fig(s, "ceo", 176, 150, 190, { mood: "smug", pose: "cheer" });
  const gold = { font: "serif", color: "#f2e2b4" };
  type(s, "A toaster in every boardroom.", 34, 452, 352, 66, { ...gold, italic: true, max: 32 });
  type(s, "A boardroom in every toaster.", 34, 522, 352, 38, { ...gold, weight: 400, max: 22 });
});

/** The house from above, drawn by somebody who takes the lift. */
const youAreHere: Art = {
  width: 900,
  height: 620,
  density: 1.2,
  paint(s) {
    rect(s, "#fbfaf4");
    rect(s, NAVY, 0, 0, 900, 92);
    type(s, "YOU ARE HERE", 30, 10, 560, 72, { align: "left", weight: 900, color: CREAM, max: 62 });
    type(s, "(eventually consistent)", 520, 26, 356, 44, {
      align: "right",
      weight: 600,
      color: "#e8a13a",
      max: 27,
    });
    const rooms = [
      ["CUSTOMERS\nplease wait", 30, 360, 230, 210, "#f3c7a6"],
      ["LOBBY\neverybody\nstarts here", 270, 360, 200, 210, "#f7dc8a"],
      ["CONSOLE\nsmells of launch", 480, 360, 390, 210, "#bcd3ee"],
      ["NODES\nloud, warm", 30, 120, 230, 170, "#c3d9c0"],
      ["STAIRS\n(up)\n(down)", 270, 120, 90, 170, "#dcdcd6"],
      ["PLATFORM\n(platfrom)", 370, 120, 170, 170, "#e8d48e"],
      ["ROBOT\ndo not feed", 550, 120, 140, 170, "#bfe0c8"],
      ["?", 700, 120, 60, 170, "#5a5a5a"],
      ["the brain", 770, 120, 100, 170, "#e9b1a8"],
    ] as const;
    for (const [text, x, y, w, h, colour] of rooms) {
      s.pen.form(rrect(x, y, w, h, 4), colour, { flat: true, w: 3 });
      type(s, text, x + 8, y + 12, w - 16, h - 24, { weight: 800, max: 29, leading: 1.3 });
    }
    rect(s, "#eeeadc", 30, 296, 840, 58);
    type(s, "SERVICE MESH CORRIDOR", 330, 304, 300, 40, { weight: 700, color: "#8a8674", max: 22 });
    for (const [x, y] of [
      [130, 324],
      [300, 545],
      [806, 330],
    ] as const) {
      s.pen.form(ellipse(x, y, 17), "#d8342a");
      s.pen.dot(x, y, 6, PAPER_WHITE);
    }
    s.pen.line(ellipse(806, 330, 48, 38), 5, INKS[1], true);
    const hand = { hand: "marker", color: INKS[1] } as const;
    note(s, "or here", { ...hand, x: 660, y: 304, size: 24 });
    note(s, "or here??", { ...hand, x: 322, y: 528, size: 22 });
    note(s, "it was DNS (you are upstairs)", { ...hand, x: 40, y: 576, size: 25, color: INKS[2] });
    tape(s, 450, 6, 90, 0.04);
  },
};

const stairs = poster((s) => {
  rect(s, "#3f9f9a");
  type(s, "THE LIFT\nIS IN BETA", 20, 20, 380, 130, { weight: 900, color: CREAM, max: 66 });
  s.pen.form(rrect(112, 172, 196, 248, 6), HUE.steel);
  line(
    s,
    [
      [210, 176],
      [210, 416],
    ],
    4,
  );
  fig(s, "coworker", 66, 206, 214, { mood: "worried" });
  fig(s, "sweating-face", 252, 188, 92);
  type(s, "Please take the stairs.\nThey are stable since 1974.", 20, 440, 380, 90, {
    weight: 800,
    color: CREAM,
    max: 29,
    leading: 1.35,
  });
  type(s, "v0.9.0-rc.41", 20, 548, 380, 26, {
    font: "monospace",
    weight: 700,
    color: "#d2efe9",
    max: 20,
  });
});

/** Sepia, from when toasters had two settings. */
const ancestor = (name: "toaster" | "grandma", words: string): Art => ({
  width: 260,
  height: 330,
  density: 1.6,
  aged: false,
  paint(s) {
    rect(s, "#e6d9bd");
    rect(s, "#8d7450", 20, 20, 220, 236);
    s.pen.flat(ellipse(130, 140, 96, 108), "#cdb48a");
    fig(s, name, 42, 58, 176, { mood: "happy" });
    s.c.fillStyle = "rgba(120,80,30,0.42)";
    s.c.fillRect(20, 20, 220, 236);
    speckle(s, 220, 2, 0.12, 0.14);
    note(s, words, { hand: "ballpoint", x: 130, y: 272, size: 15, width: 236, align: "center" });
  },
});

/** A strip of washi tape with flags of toast: for above a door. */
const garland: Art = {
  width: 1800,
  height: 260,
  density: 1,
  aged: false,
  paint(s) {
    rect(s, "#23315c");
    const words = "TOAST  AS  A  SERVICE";
    for (let i = 0; i < 12; i++) {
      const x = 20 + i * 148;
      s.pen.flat(
        [
          [x, 30],
          [x + 132, 30],
          [x + 66, 210],
        ],
        [HUE.yellow, HUE.red, CREAM, HUE.teal][i % 4]!,
      );
    }
    line(
      s,
      [
        [0, 30],
        [1800, 30],
      ],
      9,
    );
    type(s, words, 60, 60, 1680, 110, { weight: 900, color: NAVY, max: 104, outline: CREAM });
  },
};

const hung = (art: Art): Drawing => artwork(art, "");
/** By the names that `stage-ground.ts` puts up. */
export const GROUND_ART: Readonly<Record<string, Drawing>> = {
  ...WAY_ART,
  golden: hung(golden),
  butter: hung(butter),
  ship: hung(ship),
  again: hung(again),
  meeting: hung(meeting),
  docs: hung(docs),
  cache: hung(cache),
  hug: hung(hug),
  lamps: hung(lamps),
  crumbs: hung(crumbs),
  space: hung(space),
  queue: hung(queue),
  vision: hung(vision),
  youAreHere: hung(youAreHere),
  stairs: hung(stairs),
  ancestor: hung(ancestor("toaster", "Great-grandfather, 1962")),
  cousin: hung(ancestor("grandma", "Aunt Hilde (two slots)")),
  garland: hung(garland),
};
