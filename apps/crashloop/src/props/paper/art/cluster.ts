/** Posters about pods, probes, controllers, units, images and disks. */
import {
  type Art,
  bubble,
  ellipse,
  fig,
  HUE,
  INK,
  line,
  PAPER_WHITE,
  poster,
  type Pt,
  rays,
  rect,
  rrect,
  type Sheet,
  smooth,
  type,
} from "./kit";
import { chair, sliceShape } from "./shapes";

/** The black motivational poster: a framed picture, a spaced serif title and a small line. */
function motivational(s: Sheet, head: string, rest: string, picture: () => void): void {
  rect(s, "#121116");
  s.c.save();
  s.c.beginPath();
  s.c.rect(34, 34, 352, 372);
  s.c.clip();
  picture();
  s.c.restore();
  s.c.strokeStyle = "#e9e4d6";
  s.c.lineWidth = 2;
  s.c.strokeRect(27, 27, 366, 386);
  const serif = { font: "serif", color: "#f4efe2" };
  type(s, head, 20, 426, 380, 92, { ...serif, weight: 400, spacing: 0.1, max: 34, leading: 1.25 });
  rect(s, "#8d8894", 130, 522, 160, 1.4);
  type(s, rest, 30, 530, 360, 46, { ...serif, italic: true, weight: 400, max: 27 });
}

/** A square of yellow and black warning stripes. */
function hazard(s: Sheet, y: number, h: number): void {
  s.c.save();
  s.c.beginPath();
  s.c.rect(0, y, s.w, h);
  s.c.clip();
  rect(s, "#f5c93c", 0, y, s.w, h);
  for (let x = -30; x < s.w + 30; x += 36)
    s.pen.flat(
      [
        [x, y + h],
        [x + 18, y + h],
        [x + 18 + h, y],
        [x + h, y],
      ],
      INK,
    );
  s.c.restore();
}

export const CLUSTER: Readonly<Record<string, Art>> = {
  "ada-born-poster": poster((s) => {
    rect(s, "#efd9b4");
    for (let x = 8; x < 420; x += 34) rect(s, "#e6c99c", x, 0, 12, 420);
    rect(s, "#8d5b39", 0, 380, 420, 90);
    s.pen.flat(ellipse(230, 430, 180, 32), "#a8424a");
    type(s, s.lines[0]!.replace("LIKE ", "LIKE\n"), 20, 16, 380, 96, {
      font: "serif",
      weight: 900,
      color: "#5a2f1c",
      max: 40,
    });
    // Grandpod in the armchair, cardigan and glasses, telling it again.
    s.pen.form(rrect(38, 160, 190, 240, 60), "#5f8a6a");
    fig(s, "pod", 56, 150, 160, { mood: "calm" });
    s.pen.form(
      [
        [66, 250],
        [118, 262],
        [134, 320],
        [82, 310],
      ],
      "#b4485a",
    );
    s.pen.form(
      [
        [206, 250],
        [154, 262],
        [138, 320],
        [190, 310],
      ],
      "#b4485a",
    );
    for (const y of [272, 292, 310]) s.pen.dot(136, y, 4, "#f4d9a0");
    for (const x of [116, 156]) s.pen.line(ellipse(x, 217, 18), 3.4, INK, true);
    line(
      s,
      [
        [134, 214],
        [138, 214],
      ],
      3.4,
    );
    for (const x of [28, 188]) s.pen.form(rrect(x, 302, 50, 92, 22), "#71a07d");
    for (const [x, y, size] of [
      [236, 334, 92],
      [318, 318, 80],
      [296, 380, 70],
    ] as const)
      fig(s, "pod", x, y, size, { mood: "surprised" });
    bubble(s, { x: 244, y: 142, width: 160, height: 120 }, [208, 230], "Back in my ConfigMap…", {
      italic: true,
      font: "serif",
      max: 27,
    });
    s.pen.form(rrect(20, 476, 380, 104, 10), "#fbf3e0", { flat: true });
    type(s, `${s.lines[1]!}\n${s.lines[2]!}`, 34, 484, 352, 88, {
      font: "serif",
      weight: 700,
      max: 28,
      leading: 1.3,
    });
  }),

  "ada-cron-stars": poster((s) => {
    rect(s, "#1d2350");
    for (let i = 0; i < 90; i++)
      s.pen.dot(s.random() * 420, s.random() * 440, 0.8 + s.random() * 1.6, "#cdd3ff");
    const star = (x: number, y: number, r: number) =>
      s.pen.form(
        Array.from({ length: 10 }, (_, i): Pt => {
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
          const k = i % 2 ? r * 0.46 : r;
          return [x + Math.cos(a) * k, y + Math.sin(a) * k];
        }),
        "#f7c53d",
      );
    [52, 131, 210, 289, 368].forEach((x, i) => star(x, 150 - Math.sin((i / 4) * Math.PI) * 70, 40));
    type(s, s.lines[0]!, 30, 186, 360, 72, {
      font: "monospace",
      weight: 900,
      color: "#f7c53d",
      max: 48,
    });
    // Every minute. Of every hour. Of every day.
    s.pen.form(rrect(40, 420, 340, 12, 3), HUE.brown);
    fig(s, "dev", 130, 268, 160, { mood: "dead", pose: "sit" });
    fig(s, "clock", 30, 326, 96, { mood: "happy" });
    fig(s, "mug", 296, 370, 52, { mood: "worried" });
    s.pen.form(rrect(24, 456, 372, 116, 10), PAPER_WHITE, { flat: true });
    type(s, s.lines[1]!.replace("NOT ", "NOT\n"), 40, 464, 340, 100, { weight: 900, max: 44 });
  }),

  "thriving-poster": poster((s) =>
    motivational(s, s.lines[0]!, s.lines[1]!, () => {
      const sky = s.c.createLinearGradient(0, 34, 0, 406);
      sky.addColorStop(0, "#4a4b8c");
      sky.addColorStop(0.55, "#f08a55");
      sky.addColorStop(1, "#ffd98a");
      s.c.fillStyle = sky;
      s.c.fillRect(34, 34, 352, 372);
      rays(s, 210, 300, "rgba(255,240,180,0.25)", 30);
      s.pen.flat(ellipse(210, 300, 74), "#ffe9a0");
      s.pen.form(
        [
          [40, 420],
          [150, 290],
          [210, 252],
          [262, 296],
          [390, 420],
        ],
        "#4d4668",
        { flat: true },
      );
      s.pen.form(
        [
          [150, 290],
          [210, 252],
          [262, 296],
          [234, 288],
          [212, 304],
          [188, 286],
        ],
        PAPER_WHITE,
        { flat: true },
      );
      fig(s, "toast", 122, 86, 176, { mood: "happy", pose: "cheer" });
      // Slightly burnt on one side.
      s.c.save();
      s.c.beginPath();
      s.c.rect(228, 100, 50, 130);
      s.c.clip();
      s.pen.flat(sliceShape(210, 109, 118, 124), "rgba(45,20,10,0.72)");
      s.c.restore();
      for (const x of [252, 266])
        line(
          s,
          smooth(
            [
              [x, 108],
              [x - 6, 94],
              [x + 4, 84],
              [x - 2, 70],
            ],
            false,
          ),
          2.4,
          "#ddd8e0",
        );
    }),
  ),

  "units-poster": poster((s) => {
    rect(s, "#f6f4ea");
    hazard(s, 0, 26);
    rect(s, "#f5c93c", 0, 26, 420, 92);
    type(s, s.lines[0]!.replace("LETTERS ", "LETTERS\n"), 20, 30, 380, 84, {
      weight: 900,
      max: 40,
    });
    for (const x of [20, 214]) s.pen.form(rrect(x, 130, 186, 276, 8), "#dcecf2", { flat: true });
    // Left: one chair's worth. Right: the whole street.
    chair(s, 112, 372, 1.6);
    fig(s, "pod", 82, 254, 70, { mood: "happy" });
    for (let row = 0; row < 6; row++)
      for (let i = 0; i <= 5 - row; i++)
        chair(
          s,
          236 + i * 29 + row * 14.5 + s.random() * 6,
          396 - row * 32,
          0.55,
          [HUE.brown, HUE.tan, "#7a4d30"][(i + row) % 3]!,
        );
    fig(s, "pod", 318, 146, 56, { mood: "panicking" });
    for (const [x, text] of [
      [28, "250m"],
      [222, "250"],
    ] as const) {
      s.pen.form(rrect(x, 138, 74, 40, 5), PAPER_WHITE, { flat: true, w: 2.4 });
      type(s, text, x + 4, 141, 66, 34, { font: "monospace", weight: 900, max: 28 });
    }
    s.lines.slice(1).forEach((row, i) =>
      type(s, row, 30, 416 + i * 36, 360, 32, {
        font: "monospace",
        weight: 800,
        align: "left",
        color: i === 3 ? "#c7322a" : INK,
        max: 24,
      }),
    );
    hazard(s, 570, 24);
  }),

  "operator-sisyphus": poster((s) => {
    rect(s, "#f0b860");
    rays(s, 330, 160, "#f4c878", 28);
    s.pen.form(
      [
        [-10, 440],
        [-10, 420],
        [430, 170],
        [430, 440],
      ],
      "#8a5a3c",
    );
    for (let i = 0; i < 40; i++) {
      const x = s.random() * 420;
      const y = 430 - s.random() * x * 0.5;
      line(
        s,
        [
          [x, y],
          [x + 14, y - 8],
        ],
        1.6,
        "#5f3a26",
      );
    }
    // The loaf, the robot, the tune.
    fig(s, "robot", 52, 220, 160, { mood: "calm", pose: "cheer" });
    s.pen.form(ellipse(238, 196, 84, 78), "#d99a4a");
    for (const [x, y] of [
      [214, 148],
      [250, 142],
      [284, 160],
    ] as const)
      line(
        s,
        smooth(
          [
            [x - 16, y + 22],
            [x, y],
            [x + 18, y - 4],
          ],
          false,
        ),
        6,
        "#f6d68f",
      );
    for (const [x, y, k] of [
      [50, 190, 1],
      [88, 150, 1.3],
      [34, 112, 0.9],
    ] as const) {
      s.pen.dot(x, y, 9 * k);
      s.pen.limb(
        [
          [x + 7 * k, y],
          [x + 7 * k, y - 34 * k],
          [x + 20 * k, y - 26 * k],
        ],
        2.4 * k,
      );
    }
    rect(s, "#2c1c1a", 0, 440, 420, 154);
    type(s, s.lines.join("\n"), 22, 456, 376, 120, {
      font: "serif",
      weight: 900,
      color: "#f6e3b4",
      max: 34,
      leading: 1.45,
    });
  }),

  "platform-sso": poster((s) => {
    rect(s, "#dfeaf0");
    rect(s, "#1f4e7a", 0, 0, 420, 100);
    type(s, s.lines[0]!.replace("FOR ", "FOR\n"), 20, 12, 380, 78, {
      weight: 900,
      color: PAPER_WHITE,
      max: 36,
    });
    // The ring is carried like an anchor. The key is rather small.
    s.pen.limb(ellipse(210, 232, 178, 82).concat([[388, 232]]), 24, HUE.steel);
    s.pen.limb(
      [
        [210, 156],
        [210, 232],
      ],
      4,
      HUE.dark,
    );
    fig(s, "key", 186, 218, 50);
    const people = ["dev", "colleague", "manager", "coworker", "grandma", "dev"] as const;
    people.forEach((who, i) => {
      const y = [262, 284, 292, 292, 284, 262][i]!;
      const mood = (["worried", "panicking", "crying"] as const)[i % 3]!;
      fig(s, who, -2 + i * 65, y, 112, { mood, pose: "cheer" });
    });
    line(
      s,
      [
        [20, 440],
        [400, 440],
      ],
      4,
    );
    type(s, `${s.lines[1]!}\n${s.lines[2]!}`, 24, 462, 372, 108, {
      weight: 800,
      color: "#1f4e7a",
      max: 33,
      leading: 1.4,
    });
  }),
};
