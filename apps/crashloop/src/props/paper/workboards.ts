/** The whiteboards that no incident needs: what stayed on them after the meeting. */
import { between } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { write } from "./hand";
import { box, pen, ring } from "./kit";
import { INKS, scribble } from "./stock";
import { arrow, heading, surface } from "./whiteboard";

const [W, H] = [2400, 1200];
const [BLACK, BLUE, RED, GREEN] = INKS;

type Paint = (c: Ctx, random: Random) => void;
const board = (paint: Paint): Drawing => ({
  width: W,
  height: H,
  density: 0.6,
  paint(c, random) {
    c.save();
    surface(c, W, H, random);
    paint(c, random);
    c.restore();
  },
});

const say = (
  c: Ctx,
  random: Random,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string = BLACK,
  align: "left" | "center" = "left",
) => write(c, text, { hand: "marker", random, x, y, size, color, align });

/** A rectangle drawn in one go, corners that miss a little. */
function frame(c: Ctx, random: Random, x: number, y: number, w: number, h: number, ink: string) {
  const corners: [number, number][] = [
    [x, y],
    [x + w, y - 6],
    [x + w + 6, y + h],
    [x - 4, y + h + 6],
    [x + 3, y - 10],
  ];
  for (let i = 1; i < corners.length; i++) {
    const [a, b] = [corners[i - 1]!, corners[i]!];
    const middle: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    scribble(c, [a, middle, b], { colour: ink, width: 10, wobble: 4, random });
  }
}

const line = (c: Ctx, random: Random, points: [number, number][], ink: string, width = 10) =>
  scribble(c, points, { colour: ink, width, wobble: width * 0.4, random });

const doNotErase: Paint = (c, random) => {
  // What it was: loops that look like writing, half gone under somebody's sleeve.
  c.globalAlpha = 0.16;
  for (let row = 0; row < 6; row++)
    for (let x = 260; x < 2050; x += between(random, 130, 230)) {
      const y = 320 + row * 110;
      const points = Array.from({ length: 7 }, (_, i): [number, number] => [
        x + i * 18,
        y + between(random, -28, 28),
      ]);
      line(c, random, points, row % 2 ? BLUE : BLACK, 9);
    }
  c.globalAlpha = 1;
  frame(c, random, 190, 250, 2020, 750, RED);
  say(c, random, "DO NOT ERASE", W / 2, 50, 130, RED, "center");
  say(c, random, "!!!", 1950, 70, 110, RED);
  say(c, random, "(important)", 1500, 1045, 70, BLUE);
  say(c, random, "since 2022", 200, 1050, 60, BLACK);
  arrow(c, [1400, 1085], [1230, 1025], { colour: BLUE, random });
};

const kevinsScript: Paint = (c, random) => {
  say(c, random, "ARCHITECTURE (simplified)", 100, 40, 90);
  const small = [
    ["toaster", 110, 300],
    ["billing", 110, 560],
    ["login", 110, 820],
    ["butter API", 720, 260],
    ["database", 1400, 260],
    ["queue", 1980, 300],
    ["website", 1980, 560],
    ["backups ??", 1940, 830],
  ] as const;
  for (const [name, x, y] of small) {
    frame(c, random, x, y, 330, 140, BLUE);
    say(c, random, name, x + 165, y + 30, 52, BLACK, "center");
  }
  frame(c, random, 780, 560, 840, 300, RED);
  frame(c, random, 764, 546, 872, 330, RED);
  say(c, random, "Kevin's script", 1200, 625, 90, RED, "center");
  say(c, random, "(cron.sh)", 1200, 760, 60, BLACK, "center");
  const ends: [[number, number], [number, number]][] = [
    [
      [460, 390],
      [755, 590],
    ],
    [
      [460, 630],
      [750, 690],
    ],
    [
      [460, 880],
      [755, 810],
    ],
    [
      [900, 415],
      [990, 535],
    ],
    [
      [1540, 415],
      [1420, 535],
    ],
    [
      [1960, 390],
      [1655, 590],
    ],
    [
      [1960, 630],
      [1665, 690],
    ],
    [
      [1920, 880],
      [1660, 815],
    ],
  ];
  for (const [from, to] of ends) arrow(c, from, to, { colour: BLACK, random });
  say(c, random, "nobody has the password.  Kevin left in 2021.", 1200, 1020, 62, GREEN, "center");
};

const daysWithout: Paint = (c, random) => {
  say(c, random, "DAYS WITHOUT INCIDENT", W / 2, 60, 118, BLACK, "center");
  line(
    c,
    random,
    [
      [240, 260],
      [1200, 275],
      [2160, 250],
    ],
    RED,
    14,
  );
  say(c, random, "0", 1480, 300, 560, RED, "center");
  say(c, random, "1", 700, 400, 400, BLACK, "center");
  for (const k of [0, 1, 2])
    line(
      c,
      random,
      [
        [500, 800 - k * 90],
        [720, 620 - k * 50],
        [920, 500 + k * 40],
      ],
      RED,
      22,
    );
  say(c, random, "(record!)", 190, 330, 70, BLUE);
  arrow(c, [330, 440], [520, 530], { colour: BLUE, random });
  say(c, random, "lasted until 09:04", 700, 920, 68, BLUE, "center");
  say(c, random, "please stop resetting it", 1620, 1040, 60, GREEN, "center");
};

const ticTacToe: Paint = (c, random) => {
  heading(c, "PROD  vs  STAGING", W, random);
  const [x0, y0, cell] = [760, 270, 270];
  for (const k of [1, 2]) {
    line(
      c,
      random,
      [
        [x0 + k * cell, y0],
        [x0 + k * cell + 8, y0 + 3 * cell],
      ],
      BLACK,
      14,
    );
    line(
      c,
      random,
      [
        [x0, y0 + k * cell],
        [x0 + 3 * cell, y0 + k * cell - 8],
      ],
      BLACK,
      14,
    );
  }
  const marks = ["XOX", "OXO", "X X"];
  marks.forEach((row, j) =>
    [...row].forEach((mark, i) => {
      const [x, y] = [x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell];
      if (mark === "X") {
        line(
          c,
          random,
          [
            [x - 70, y - 70],
            [x + 72, y + 68],
          ],
          RED,
          20,
        );
        line(
          c,
          random,
          [
            [x + 70, y - 72],
            [x - 68, y + 70],
          ],
          RED,
          20,
        );
      } else if (mark === "O")
        ring(c, { x, y, rx: 80, ry: 80 }, { colour: BLUE, width: 20, random });
    }),
  );
  line(
    c,
    random,
    [
      [790, 300],
      [1190, 690],
      [1540, 1050],
    ],
    BLACK,
    24,
  );
  say(c, random, "X = prod", 140, 400, 80, RED);
  say(c, random, "O = staging", 140, 540, 80, BLUE);
  say(c, random, "prod: 14", 1720, 400, 90, RED);
  say(c, random, "staging: 0", 1720, 560, 90, BLUE);
  say(c, random, "staging is not", 1700, 840, 62, GREEN);
  say(c, random, "allowed to win", 1700, 930, 62, GREEN);
};

const estimate: Paint = (c, random) => {
  heading(c, "ESTIMATE: move the toaster database", W, random);
  const steps = [
    ["2 days", 100, 260, 70],
    ["1 week", 560, 370, 90],
    ["3 sprints", 1100, 500, 110],
    ["Q3", 1960, 640, 140],
  ] as const;
  for (const [text, x, y, size] of steps) {
    const made = say(c, random, text, x, y, size, BLUE);
    const mid = y + size * 0.65;
    line(
      c,
      random,
      [
        [x - 20, mid + 14],
        [x + made.width / 2, mid],
        [x + made.width + 24, mid - 16],
      ],
      RED,
      14,
    );
    arrow(c, [x + made.width + 30, mid + 40], [x + made.width + 90, mid + 110], {
      colour: BLACK,
      random,
    });
  }
  say(c, random, "when it's done", 1360, 900, 130, BLACK, "center");
  ring(c, { x: 1360, y: 990, rx: 640, ry: 150 }, { colour: RED, width: 14, random });
  say(c, random, "(do not tell sales)", 90, 760, 62, GREEN);
};

const agenda: Paint = (c, random) => {
  heading(c, "WEEKLY PLANNING  10:00 - 11:30", W, random);
  say(c, random, "Agenda:", 160, 330, 100, BLACK);
  say(c, random, "1.  agenda", 260, 520, 120, BLUE);
  say(c, random, "2.", 260, 730, 120, BLUE);
  say(c, random, "(carried over from last week)", 260, 880, 60, GREEN);
  say(c, random, "parking lot:", 1600, 420, 80, RED);
  frame(c, random, 1550, 380, 700, 520, RED);
  say(c, random, "- the agenda", 1600, 600, 70, BLACK);
  say(c, random, "- a parking lot", 1600, 730, 70, BLACK);
  say(c, random, "next meeting: to discuss this meeting", 160, 1010, 66, BLACK);
};

function tally(c: Ctx, random: Random, count: number, x: number, y: number) {
  for (let i = 0; i < count; i++) {
    const at = x + i * 34 + Math.floor(i / 5) * 40;
    if (i % 5 === 4)
      line(
        c,
        random,
        [
          [at - 165, y + 74],
          [at - 90, y + 40],
          [at - 10, y + 6],
        ],
        RED,
        10,
      );
    else
      line(
        c,
        random,
        [
          [at, y],
          [at - 4, y + 82],
        ],
        BLACK,
        10,
      );
  }
}

const rootCauses: Paint = (c, random) => {
  heading(c, "ROOT CAUSES this year (one line each)", W, random);
  const causes = [
    ["DNS", 23],
    ["DNS", 17],
    ["DNS (cached)", 11],
    ["not DNS!!  (was DNS)", 8],
    ["certificate (on the DNS)", 4],
    ["Kevin", 2],
  ] as const;
  causes.forEach(([cause, count], i) => {
    const y = 250 + i * 145;
    say(c, random, cause, 130, y, 72, i % 2 ? BLACK : BLUE);
    tally(c, random, count, 1420, y + 4);
  });
  pen(c, "action item: blame DNS earlier", box(130, 1100, 1800, 90), {
    hand: "marker",
    random,
    most: 56,
    colour: GREEN,
  });
};

export const WORK_BOARDS: Readonly<Record<string, Drawing>> = {
  doNotErase: board(doNotErase),
  kevinsScript: board(kevinsScript),
  daysWithout: board(daysWithout),
  ticTacToe: board(ticTacToe),
  estimate: board(estimate),
  agenda: board(agenda),
  rootCauses: board(rootCauses),
};
