/** Which board each one of the game is: some are not for markers at all. */
import { between, pick } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { write } from "./hand";
import { box, disc, drawn, fill, type Look, pen, pin, poly } from "./kit";
import * as sketches from "./sketches";
import { INKS, paper, print, scribble, shade } from "./stock";
import { arrow, heading, rows, type Sketch, surface, whiteboard } from "./whiteboard";

const [BLACK, BLUE, RED, GREEN] = INKS;

function planks(c: Ctx, w: number, h: number, random: Random) {
  fill(c, box(0, 0, w, h), "#8a6036");
  for (let i = 0; i < 260; i++) {
    const y = random() * h;
    fill(c, box(random() * w, y, between(random, 100, 600), between(random, 1, 5)), "#6d4724");
  }
  shade(c, [0, 0, w, h], "255,220,170,0.18", "30,15,0,0.3", true);
}

const hook = (c: Ctx, x: number, y: number) => {
  disc(c, x, y, 16, "#5b5e63");
  c.strokeStyle = "#c9ccd0";
  c.lineWidth = 9;
  c.beginPath();
  c.arc(x, y + 24, 18, -Math.PI / 2, Math.PI * 0.85);
  c.stroke();
};

/** A printed strip of card with a word in marker. */
function label(c: Ctx, text: string, x: number, y: number, w: number, h: number, random: Random) {
  fill(c, box(x + 6, y + 8, w, h), "rgba(0,0,0,0.25)");
  fill(c, box(x, y, w, h), "#f4efdc");
  pen(c, text, box(x + 14, y + 8, w - 28, h - 16), {
    hand: "marker",
    random,
    most: 60,
    align: "center",
    down: 0.5,
    colour: BLACK,
  });
}

/** Lanyards on hooks, each with the badge of somebody who left. */
const badgeWall: Look = {
  size: [2000, 1200],
  density: 0.7,
  paint(c, text, random) {
    planks(c, 2000, 1200, random);
    const [title = "", ...names] = text.split("\n");
    label(c, title, 400, 50, 1200, 150, random);
    names.forEach((name, i) => {
      const x = 260 + i * 493;
      hook(c, x, 280);
      const card = 540 + between(random, -40, 60);
      scribble(
        c,
        [
          [x - 4, 320],
          [x - 70, card - 60],
          [x - 30, card],
        ],
        {
          colour: "#23507a",
          width: 16,
          random,
        },
      );
      scribble(
        c,
        [
          [x + 4, 320],
          [x + 76, card - 90],
          [x + 30, card],
        ],
        {
          colour: "#23507a",
          width: 16,
          random,
        },
      );
      c.save();
      c.translate(x, card);
      c.rotate(between(random, -0.08, 0.08));
      fill(c, box(-190, 8, 400, 500), "rgba(0,0,0,0.25)");
      fill(c, box(-200, 0, 400, 500), "#f5f3ea");
      fill(c, box(-200, 0, 400, 90), "#7a4213");
      print(c, "HYPERLOAF", 0, 62, 46, { bold: true, align: "center", colour: "#fbeed4" });
      disc(c, 0, 190, 60, "#b9b4a8");
      disc(c, 0, 300, 90, "#b9b4a8");
      fill(c, box(-200, 310, 400, 190), "#f5f3ea");
      pen(c, name, box(-180, 320, 360, 160), {
        hand: "marker",
        random,
        most: 56,
        align: "center",
        down: 0.5,
      });
      c.restore();
    });
  },
};

/** A row of hooks per key; what is out has only its label left. */
const keyBoard: Look = {
  size: [1600, 1200],
  density: 0.8,
  paint(c, text, random) {
    planks(c, 1600, 1200, random);
    const [title = "", ...keys] = text.split("\n");
    label(c, title, 500, 40, 600, 160, random);
    keys.forEach((row, i) => {
      const y = 290 + i * 215;
      hook(c, 180, y);
      // Only the returned one is there.
      if (row.includes("returned")) {
        c.strokeStyle = "#d8b13c";
        c.lineWidth = 22;
        c.beginPath();
        c.arc(180, y + 76, 34, 0, Math.PI * 2);
        c.moveTo(180, y + 110);
        c.lineTo(180, y + 190);
        c.lineTo(212, y + 190);
        c.moveTo(180, y + 158);
        c.lineTo(208, y + 158);
        c.stroke();
      }
      label(c, row, 310, y - 20, 1200, 150, random);
    });
  },
};

/** A snapshot with a grey somebody on it. */
function photo(c: Ctx, x: number, y: number, random: Random) {
  fill(c, box(x, y, 150, 180), "#fbfaf4");
  fill(c, box(x + 12, y + 12, 126, 130), pick(random, ["#8fa3b0", "#a89f8c", "#8c9a86"]));
  disc(c, x + 75, y + 68, 30, "#3d3f46");
  poly(
    c,
    [
      [x + 24, y + 142],
      [x + 45, y + 104],
      [x + 105, y + 104],
      [x + 126, y + 142],
    ],
    "#3d3f46",
  );
}

const suspects: Look = {
  size: [2600, 1300],
  density: 0.6,
  paint(c, text, random) {
    fill(c, box(0, 0, 2600, 1300), "#b98a55");
    for (let i = 0; i < 5000; i++)
      disc(
        c,
        random() * 2600,
        random() * 1300,
        between(random, 2, 7),
        pick(random, ["#a5773f", "#c99b66", "#946a39"]),
      );
    const cards = text.split("\n");
    const dns = cards.pop()!;
    const places = cards.map((_, i): [number, number] => [
      60 + (i % 4) * 640 + between(random, -20, 20),
      i < 4 ? 50 + between(random, -15, 25) : 920 + between(random, -20, 30),
    ]);
    const hub: [number, number] = [1100, 566];
    cards.forEach((card, i) => {
      const [x, y] = places[i]!;
      c.save();
      c.translate(x + 280, y + 150);
      c.rotate(between(random, -0.04, 0.04));
      c.translate(-280, -150);
      fill(c, box(8, 10, 560, 300), "rgba(0,0,0,0.25)");
      paper(c, 560, 300, "#f6f1e0", random);
      photo(c, 24, 50, random);
      const [name, where = ""] = card.split(" – ");
      pen(c, name!, box(196, 50, 340, 80), { hand: "capitals", random, most: 58, colour: BLACK });
      pen(c, where, box(196, 150, 340, 130), { hand: "marker", random, most: 46, colour: BLUE });
      c.restore();
    });
    // Pinned on the side that faces the middle, so the wool crosses no name.
    const pins = places.map(([x, y]): [number, number] => [x + 280, y < 600 ? y + 282 : y + 20]);
    for (const [x, y] of pins) {
      const sag: [number, number] = [(x + hub[0]) / 2, (y + hub[1]) / 2 + 26];
      scribble(c, [[x, y], sag, hub], { colour: "#b3231b", width: 8, wobble: 2, random });
    }
    for (const [x, y] of pins) pin(c, x, y, 18, "#2f6fd0");
    fill(c, box(770, 550, 660, 250), "#f6f1e0");
    pen(c, dns, box(800, 608, 600, 170), {
      hand: "capitals",
      random,
      most: 90,
      align: "center",
      down: 0.5,
    });
    pin(c, ...hub, 22);
    // The empty card that nobody looks at.
    fill(c, box(2090, 560, 280, 220), "#eee8d4");
    write(c, "?", {
      hand: "marker",
      random,
      x: 2230,
      y: 610,
      size: 100,
      align: "center",
      color: "#555a66",
    });
    pin(c, 2230, 580, 18, "#d8b13c");
  },
};

/** Pencil on the wall, nothing else. */
const graffiti: Look = {
  size: [600, 140],
  density: 2,
  paint(c, text, random) {
    for (const [i, year] of text.split(" ").entries())
      write(c, year, {
        hand: i > 1 ? "neat" : "hurried",
        random,
        x: 20 + i * 148,
        y: 36 + between(random, -8, 8),
        size: 38,
        color: "rgba(52,52,58,0.85)",
      });
    scribble(
      c,
      [
        [20, 108],
        [300, 116],
        [560, 106],
      ],
      {
        colour: "rgba(52,52,58,0.5)",
        width: 1.4,
        random,
      },
    );
  },
};

/** Fives with a stroke through them, large enough to count from the door. */
function strokes(c: Ctx, marks: string, x: number, y: number, random: Random) {
  let at = x;
  for (const group of marks.trim().split(" ")) {
    const five = group.length === 4;
    for (let i = 0; i < group.length; i++)
      scribble(
        c,
        [
          [at + i * 34, y],
          [at + i * 34 - 6, y + 160],
        ],
        {
          colour: BLACK,
          width: 12,
          random,
        },
      );
    if (five)
      scribble(
        c,
        [
          [at - 24, y + 120],
          [at + 120, y + 40],
        ],
        { colour: RED, width: 12, random },
      );
    at += group.length * 34 + 80;
  }
}

const tallyBoard: Look = {
  size: [1800, 1000],
  density: 0.7,
  paint(c, text, random) {
    surface(c, 1800, 1000, random);
    const [title = "", ...sides] = text.split("\n");
    const top = heading(c, title, 1800, random);
    sides.forEach((side, i) => {
      const [who, marks = ""] = side.split(/:\s+/);
      const y = top + 90 + i * 300;
      pen(c, `${who}:`, box(130, y + 30, 260, 130), {
        hand: "marker",
        random,
        most: 90,
        colour: BLUE,
      });
      strokes(c, marks, 480, y, random);
    });
    write(c, "it is winning", {
      hand: "hurried",
      random,
      x: 1240,
      y: 860,
      size: 46,
      color: RED,
    });
    arrow(c, [1400, 850], [1360, 790], { colour: RED, random });
  },
};

/** Marvin's own small board: large letters, much room. */
const small: Look = {
  size: [900, 600],
  density: 1.2,
  paint(c, text, random) {
    surface(c, 900, 600, random);
    const [title = "", ...list] = text.split("\n");
    const top = heading(c, title, 900, random);
    const bullets = list.map((l) => l.replace(/^- /, "• "));
    rows(c, bullets, box(60, top, 780, 560 - top), 52, random);
  },
};

const orgChart: Look = {
  size: [1600, 1400],
  density: 0.7,
  paint(c, text, random) {
    surface(c, 1600, 1400, random);
    const levels = text.split("\n").filter((l) => l.trim() !== "|");
    const robot = (x: number, y: number) => {
      const o = { colour: BLACK, width: 6, wobble: 2, random };
      scribble(
        c,
        [
          [x - 30, y],
          [x + 30, y],
          [x + 30, y + 46],
          [x - 30, y + 46],
          [x - 30, y],
        ],
        o,
      );
      scribble(
        c,
        [
          [x, y],
          [x, y - 22],
        ],
        o,
      );
      disc(c, x, y - 24, 7, RED);
      for (const dx of [-12, 12]) disc(c, x + dx, y + 20, 6, BLUE);
    };
    levels.forEach((level, i) => {
      const y = 90 + i * 300;
      pen(c, level, box(400, y, 800, 100), {
        hand: "marker",
        random,
        most: 80,
        align: "center",
        down: 0.5,
        colour: i === 3 ? RED : BLACK,
      });
      if (i < 3) {
        // All arrows point upwards.
        arrow(c, [800, y + 270], [800, y + 135], { colour: BLUE, random, width: 10 });
        const count = [2, 3, 5][i]!;
        for (let k = 0; k < count; k++) {
          robot(400 - k * 72, y + 40);
          robot(1200 + k * 72, y + 40);
        }
      }
    });
    // At the bottom, a single slice of bread, untouched.
    const o = { colour: BLACK, width: 8, wobble: 2, random };
    scribble(
      c,
      [
        [745, 1340],
        [745, 1270],
        [725, 1240],
        [760, 1205],
        [840, 1205],
        [875, 1240],
        [855, 1270],
        [855, 1340],
        [745, 1340],
      ],
      o,
    );
  },
};

/** The clean-up list, with boxes that can be ticked: the hand has no such letters. */
const cleanup: Look = {
  size: [2400, 1200],
  density: 0.6,
  paint(c, text, random) {
    surface(c, 2400, 1200, random);
    const [title = "", ...list] = text.split("\n");
    const top = heading(c, title.replace(/\s*\p{Extended_Pictographic}/gu, ""), 2400, random);
    list.forEach((row, i) => {
      const y = top + 60 + i * 195;
      const o = { colour: BLACK, width: 10, wobble: 4, random };
      const corners: [number, number][] = [
        [130, y],
        [250, y - 4],
        [254, y + 116],
        [126, y + 120],
        [130, y - 8],
      ];
      for (let k = 1; k < corners.length; k++) scribble(c, [corners[k - 1]!, corners[k]!], o);
      if (row.startsWith("☑"))
        scribble(
          c,
          [
            [150, y + 50],
            [186, y + 100],
            [290, y - 30],
          ],
          { colour: GREEN, width: 18, random },
        );
      pen(c, row.slice(1).trim(), box(330, y, 1400, 130), {
        hand: "marker",
        random,
        most: 110,
        down: 0.5,
        colour: i === 3 ? RED : BLUE,
      });
    });
    // A broom, leaning against the list.
    const o = { colour: BLACK, width: 14, wobble: 4, random };
    scribble(
      c,
      [
        [2180, 300],
        [1960, 850],
      ],
      o,
    );
    scribble(
      c,
      [
        [1880, 820],
        [2040, 890],
        [1960, 1080],
        [1720, 990],
        [1880, 820],
      ],
      o,
    );
    for (let i = 1; i < 6; i++)
      scribble(
        c,
        [
          [1880 + i * 27, 820 + i * 12],
          [1720 + i * 40, 990 + i * 15],
        ],
        { ...o, width: 8 },
      );
  },
};

const LOOKS: Readonly<Record<string, Look>> = {
  "operator-cleanup-list": cleanup,
  "ada-badge-wall": badgeWall,
  "ada-key-board": keyBoard,
  "suspects-board": suspects,
  "legacy-graffiti": graffiti,
  "fix-tally": tallyBoard,
  "marvin-learned": small,
  "td-org-chart": orgChart,
};

const SKETCHES: Readonly<Record<string, Sketch>> = {
  "ada-crumb-board": sketches.crumbs,
  "label-workshop": sketches.pizza,
  "seating-chart": sketches.flower,
  "console-roadmap": sketches.darkMode,
  "operator-blueprint": sketches.robot,
  "security-threats": sketches.lock,
  "fuel-sum": sketches.rocket,
  "warroom-strategy": sketches.cloud,
  "friday-cradle": sketches.pint,
  "traffic-viewers": sketches.stadium,
  "traffic-reminder-wall": sketches.bell,
};

/** The two that are not to be wiped. */
const KEPT = new Set(["ada-crumb-board", "operator-blueprint"]);

export function boardFor(
  id: string,
  text: string,
  picture: string | undefined,
  random: Random,
): Drawing {
  const look = Object.hasOwn(LOOKS, id) ? LOOKS[id] : undefined;
  if (look) return drawn(look, text);
  const sketch = Object.hasOwn(SKETCHES, id) ? SKETCHES[id] : undefined;
  // The roadmap has no heading: its first quarter is a line like the others.
  const words = id === "console-roadmap" ? `ROADMAP\n${text}` : text;
  return whiteboard(words, picture, random, sketch, KEPT.has(id));
}
