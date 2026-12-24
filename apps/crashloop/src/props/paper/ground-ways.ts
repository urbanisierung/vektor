/** Posters for those who walk or wait: the corridor and the customers' lounge. */
import type { Drawing } from "../types";
import { artwork } from "./posters";
import {
  type Art,
  ellipse,
  fig,
  HUE,
  line,
  note,
  PAPER_WHITE,
  poster,
  rect,
  rrect,
  type,
} from "./art/kit";
import { INKS } from "./stock";

const NAVY = "#1d2747";
const CREAM = "#f6ead0";

const gap = poster((s) => {
  rect(s, NAVY);
  s.pen.form(rrect(0, 236, 168, 28, 2), HUE.brown);
  s.pen.form(rrect(262, 236, 158, 28, 2), HUE.brown);
  fig(s, "dev", 4, 74, 166, { mood: "worried", pose: "shrug" });
  fig(s, "laptop", 278, 130, 116, { mood: "smug" });
  type(s, "MIND THE GAP", 24, 296, 372, 76, { weight: 900, color: HUE.yellow, max: 58 });
  type(s, "between the docs\nand the code", 24, 384, 372, 104, {
    weight: 800,
    color: CREAM,
    max: 42,
  });
  type(s, "It has been widened for your comfort.", 24, 528, 372, 34, {
    weight: 600,
    color: "#93a0c4",
    max: 20,
  });
});

const hops = poster((s) => {
  rect(s, "#0e1512");
  const mono = { font: "monospace", align: "left", weight: 700 } as const;
  type(s, "$ traceroute kitchen", 24, 26, 372, 44, { ...mono, color: PAPER_WHITE, max: 28 });
  const rows = [
    "1  lobby           2 min",
    "2  corridor        3 min",
    "3  Bob            20 min",
    "4  corridor        3 min",
    "5  * * *",
    "6  whiteboard     45 min",
    "7  * * *",
    "8  coffee       (empty)",
  ];
  rows.forEach((row, i) =>
    type(s, row, 24, 96 + i * 40, 372, 32, {
      ...mono,
      color: row.includes("*") ? "#ffb22e" : "#4fe08a",
      max: 25,
    }),
  );
  fig(s, "snail", 150, 424, 120, { mood: "worried" });
  type(s, "destination unreachable", 24, 548, 372, 28, { ...mono, color: "#ff6a55", max: 24 });
});

const limit = poster((s) => {
  rect(s, "#dfe5ea");
  s.pen.form(ellipse(210, 206, 170), "#d3281e", { flat: true });
  s.pen.dot(210, 206, 132, PAPER_WHITE);
  type(s, "600", 90, 124, 240, 130, { weight: 900, max: 120 });
  type(s, "ms", 90, 238, 240, 50, { weight: 900, max: 46 });
  type(s, "Requests, please overtake\non the left.", 24, 410, 372, 84, { weight: 800, max: 32 });
  type(s, "Retries must hold the handrail.", 24, 520, 372, 40, { weight: 600, max: 23 });
});

const knock = poster((s) => {
  rect(s, "#f08a35");
  type(s, "SAY WHO YOU ARE", 20, 20, 380, 70, { weight: 900, color: NAVY, max: 44 });
  s.pen.form(rrect(214, 108, 156, 300, 4), "#7a4d30");
  s.pen.form(ellipse(240, 262, 8), HUE.yellow);
  s.pen.form(rrect(250, 150, 84, 26, 4), HUE.dark, { flat: true });
  for (const x of [276, 308]) s.pen.dot(x, 163, 7, PAPER_WHITE);
  for (const x of [276, 308]) s.pen.dot(x + 2, 164, 3.4);
  fig(s, "penguin", 30, 206, 200, { mood: "worried" });
  fig(s, "key", 30, 118, 90);
  type(
    s,
    "The door will say who it is.\nThen you may both be wrong,\nbut encrypted.",
    24,
    424,
    372,
    120,
    {
      weight: 800,
      color: NAVY,
      max: 29,
      leading: 1.3,
    },
  );
  type(s, "mutual trust, valid for 24 h", 24, 552, 372, 26, { weight: 600, color: NAVY, max: 19 });
});

const survey = poster((s) => {
  rect(s, "#3f9f9a");
  type(s, "HOW WAS\nYOUR TOAST?", 24, 24, 372, 124, { weight: 900, color: CREAM, max: 58 });
  const rows = [
    ["toast", "happy", "warm"],
    ["toast", "worried", "also warm"],
    ["burnt-toast", "calm", "character building"],
  ] as const;
  rows.forEach(([name, mood, words], i) => {
    const y = 168 + i * 108;
    s.pen.form(rrect(30, y, 360, 96, 14), CREAM, { flat: true });
    fig(s, name, 42, y + 4, 88, { mood });
    type(s, words, 142, y + 20, 236, 56, { align: "left", weight: 800, color: NAVY, max: 34 });
  });
  line(
    s,
    [
      [150, 455],
      [365, 450],
    ],
    4,
    INKS[2],
  );
  note(s, "it was a brick - G.", { hand: "ballpoint", x: 90, y: 500, size: 30, color: INKS[1] });
  type(s, "Results go directly into a drawer.", 24, 552, 372, 28, {
    weight: 600,
    color: CREAM,
    max: 20,
  });
});

const running = poster((s) => {
  rect(s, "#e2543f");
  s.pen.form(rrect(24, 24, 372, 362, 16), PAPER_WHITE, { flat: true });
  fig(s, "toaster", 78, 74, 264, { mood: "panicking", pose: "run" });
  line(
    s,
    [
      [60, 60],
      [360, 350],
    ],
    20,
    "#c7322a",
  );
  type(s, "NO RUNNING", 20, 398, 380, 84, { weight: 900, color: CREAM, max: 62 });
  type(s, "Pending is not permitted either.", 20, 494, 380, 36, {
    weight: 700,
    color: CREAM,
    max: 24,
  });
  type(s, "Completed? Then please leave.", 20, 536, 380, 34, {
    weight: 600,
    color: "#ffd9cf",
    max: 22,
  });
});

const balance = poster((s) => {
  rect(s, "#8a67b0");
  type(s, "LOAD BALANCING", 20, 24, 380, 76, { weight: 900, color: CREAM, max: 46 });
  s.pen.flat(
    [
      [210, 452],
      [172, 500],
      [248, 500],
    ],
    NAVY,
  );
  s.pen.limb(
    [
      [52, 446],
      [368, 420],
    ],
    15,
    "#d9ab44",
  );
  fig(s, "elephant", 26, 236, 200, { mood: "happy" });
  fig(s, "duck", 280, 308, 110, { mood: "surprised" });
  type(s, "Round robin.", 20, 112, 380, 60, { weight: 800, color: "#e6d8f5", max: 36 });
  type(s, "The next one is for you.", 20, 524, 380, 44, { weight: 700, color: CREAM, max: 29 });
});

const twice = poster((s) => {
  rect(s, "#bcd3ee");
  type(s, "PLEASE KEEP THIS\nCORRIDOR IDEMPOTENT", 20, 22, 380, 100, {
    weight: 900,
    color: NAVY,
    max: 36,
  });
  s.pen.form(rrect(0, 400, 420, 20, 1), HUE.grey);
  fig(s, "colleague", 10, 204, 200, { mood: "happy", pose: "walk" });
  fig(s, "colleague", 206, 204, 200, { mood: "happy", pose: "walk" });
  type(s, "Walking it twice\nmust change nothing.", 24, 436, 372, 92, {
    weight: 800,
    color: NAVY,
    max: 34,
  });
  note(s, "found 5 EUR on the 2nd try!", {
    hand: "marker",
    x: 44,
    y: 540,
    size: 20,
    color: INKS[2],
  });
});

/** Eight customers in one large frame. The ninth has cancelled. */
const fame: Art = {
  width: 1900,
  height: 950,
  density: 0.9,
  aged: false,
  paint(s) {
    rect(s, "#2a1c14");
    rect(s, "#efe6d2", 28, 28, 1844, 894);
    type(s, "OUR HAPPIEST CUSTOMERS", 60, 44, 1780, 96, { font: "serif", max: 84, spacing: 0.06 });
    const faces = [
      ["grandma", "happy", "Gertrud", "since 2019. Knows Bruno."],
      ["ceo", "smug", "MegaCorp", "40,000 toasters, 6 eaters"],
      ["rocket", "happy", "Orbit", "600 ms away"],
      ["duck", "calm", "The duck", "pays in bread"],
      ["ghost", "worried", "Kevin", "account not found"],
      ["robot", "happy", "A script", "calls every 5 s"],
      ["cat", "sleeping", "Mittens", "walked over the form"],
      ["burnt-toast", "calm", "Table 4", "wanted it dark"],
    ] as const;
    faces.forEach(([name, mood, who, why], i) => {
      const [x, y] = [70 + (i % 4) * 448, 156 + Math.floor(i / 4) * 378];
      rect(s, "#b98a3a", x, y, 416, 270);
      rect(
        s,
        [HUE.teal, HUE.orange, NAVY, HUE.green, HUE.violet, HUE.blue, HUE.pink, HUE.tan][i]!,
        x + 12,
        y + 12,
        392,
        246,
      );
      fig(s, name, x + 88, y + 18, 236, { mood });
      type(s, who, x, y + 276, 416, 44, { weight: 900, max: 40 });
      type(s, why, x, y + 318, 416, 34, { weight: 600, color: "#6a5a44", max: 27 });
    });
  },
};

const tariff = poster((s) => {
  rect(s, "#22352c");
  type(s, "PRICE LIST", 24, 22, 372, 70, { weight: 900, color: CREAM, max: 58 });
  const rows = [
    ["Toast", "1.00"],
    ["Toast, enterprise", "call us"],
    ["Toast, serverless", "0.00000016"],
    ["  (per crumb)", ""],
    ["Butter", "add-on"],
    ["99.9 % golden", "included"],
    ["the other 0.1 %", "included too"],
    ["Goodbye", "90 days' notice"],
  ] as const;
  rows.forEach(([what, price], i) => {
    const y = 116 + i * 48;
    type(s, what, 28, y, 214, 36, { align: "left", weight: 700, color: CREAM, max: 23 });
    type(s, price, 232, y, 160, 36, { align: "right", weight: 800, color: HUE.yellow, max: 23 });
    if (i !== 2)
      line(
        s,
        [
          [28, y + 41],
          [392, y + 41],
        ],
        1.5,
        "#4d6a5b",
      );
  });
  type(s, "Prices are eventually consistent.", 24, 536, 372, 30, {
    weight: 600,
    color: "#8fb09f",
    max: 21,
  });
});

export const WAY_ART: Readonly<Record<string, Drawing>> = Object.fromEntries(
  Object.entries({ gap, hops, limit, knock, survey, fame, tariff, running, balance, twice }).map(
    ([name, art]) => [name, artwork(art, "")],
  ),
);
