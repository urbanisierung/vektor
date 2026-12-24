/** Posters of the lobby, the desks, the kitchen and the war room. */
import { flame } from "../figures/tech";
import { scenery } from "../figures/scenery";
import {
  type Art,
  ellipse,
  fig,
  frame,
  HUE,
  INK,
  line,
  note,
  PAPER_WHITE,
  poster,
  type Pt,
  rays,
  rect,
  rrect,
  type Sheet,
  smooth,
  speckle,
  tape,
  type,
} from "./kit";
import { chefHat } from "./shapes";

const heart = (s: Sheet, x: number, y: number, r: number): void =>
  line(
    s,
    smooth(
      [
        [x, y + r],
        [x - r, y - r * 0.1],
        [x - r * 0.5, y - r * 0.7],
        [x, y - r * 0.2],
        [x + r * 0.5, y - r * 0.7],
        [x + r, y - r * 0.1],
        [x, y + r],
      ],
      false,
    ),
    2,
    "#c7322a",
  );

export const OFFICE: Readonly<Record<string, Art>> = {
  "ada-escape-poster": poster((s) => {
    rect(s, "#f2b134");
    rays(s, 210, 300, "#f6c354");
    rect(s, "#2a2438", 0, 0, 420, 128);
    type(s, s.lines[0]!.replace(": ", ":\n"), 22, 14, 376, 102, {
      weight: 900,
      color: "#ffd45c",
      max: 46,
      leading: 1.15,
    });
    // A locked door and three colleagues who did not sign up for this.
    s.pen.form(rrect(128, 150, 164, 250, 4), "#7a4d30");
    for (const y of [170, 285]) s.pen.form(rrect(148, y, 124, 90, 3), "#8d5b39", { flat: true });
    s.pen.form(rrect(300, 236, 44, 62, 4), HUE.steel);
    for (let i = 0; i < 9; i++) s.pen.dot(310 + (i % 3) * 12, 258 + Math.floor(i / 3) * 12, 3.6);
    s.pen.form(rrect(308, 242, 28, 9, 1), "#c7402d", { flat: true, w: 1 });
    s.pen.form(ellipse(268, 285, 7), HUE.yellow);
    fig(s, "manager", 36, 248, 160, { mood: "happy", pose: "cheer" });
    fig(s, "dev", 232, 258, 150, { mood: "panicking", pose: "shrug" });
    fig(s, "colleague", 142, 262, 146, { mood: "worried" });
    type(s, s.lines[1]!, 30, 420, 360, 42, { weight: 900, max: 34 });
    type(s, s.lines[2]!, 30, 462, 360, 36, { weight: 600, max: 27 });
    note(s, "who is on call?", {
      hand: "marker",
      x: 30,
      y: 505,
      size: 20,
      color: "#1c2f7a",
    });
    note(s, "the new one!", { hand: "hurried", x: 168, y: 546, size: 22, color: "#c7322a" });
    heart(s, 370, 558, 15);
  }),

  "ada-museum-poster": poster((s) => {
    rect(s, "#efece4");
    type(s, s.lines[0]!.replace("OF ", "OF\n"), 20, 22, 380, 108, {
      font: "serif",
      weight: 900,
      spacing: 0.1,
      max: 42,
      leading: 1.3,
    });
    // One slice, one spotlight, one rope. No toasting.
    s.pen.flat(
      [
        [188, 136],
        [232, 136],
        [380, 476],
        [40, 476],
      ],
      "rgba(255,226,150,0.45)",
    );
    s.pen.form(rrect(190, 132, 40, 22, 6), HUE.dark);
    s.pen.form(rrect(100, 184, 220, 232, 4), "#d9ab44");
    s.pen.form(rrect(118, 202, 184, 196, 2), "#3a1f2a", { flat: true });
    fig(s, "toast", 122, 208, 176, { mood: "sleeping" });
    for (const x of [46, 374]) {
      s.pen.form(rrect(x - 7, 410, 14, 76, 4), "#d9ab44");
      s.pen.form(ellipse(x, 408, 14), "#f0d27a");
      s.pen.form(ellipse(x, 486, 24, 8), "#b8892f");
    }
    s.pen.limb(
      smooth(
        [
          [46, 420],
          [120, 462],
          [210, 472],
          [300, 462],
          [374, 420],
        ],
        false,
      ),
      11,
      "#a8243a",
    );
    const serif = { font: "serif", color: "#2a2430" };
    type(s, s.lines[1]!, 24, 504, 372, 38, { ...serif, italic: true, max: 29 });
    type(s, s.lines[2]!, 24, 546, 372, 34, { ...serif, weight: 400, max: 23 });
  }),

  "not-dns-list": poster((s) => {
    rect(s, "#fbfaf4");
    type(s, s.lines[0]!, 24, 20, 372, 78, { weight: 900, max: 56 });
    rect(s, INK, 24, 102, 372, 6);
    type(s, s.lines[1]!, 30, 116, 360, 34, { max: 24, weight: 500, align: "left" });
    // Room for nine. One volunteer.
    for (let i = 0; i < 9; i++) {
      const y = 190 + i * 41;
      type(s, `${i + 1}.`, 30, y - 24, 36, 26, { align: "right", max: 22, weight: 500 });
      // The three lines of the printout, and the same again by hand for the rest.
      type(s, s.lines[3 + (i % 3)]!.repeat(2), 76, y - 18, 300, 22, {
        align: "left",
        color: "#8b8794",
        max: 24,
      });
    }
    note(s, s.lines[2]!.replace(" 🚀", ""), {
      hand: "hurried",
      x: 90,
      y: 154,
      size: 27,
      color: "#1c2f7a",
    });
    fig(s, "rocket", 250, 146, 54, { mood: "happy" });
    tape(s, 40, 10, 70, -0.6);
    tape(s, 382, 10, 70, 0.6);
    fig(s, "duck", 312, 506, 82, { mood: "smug" });
  }),

  "how-to-say": poster((s) => {
    rect(s, "#f4f0e4");
    rect(s, "#2f416b", 0, 0, 420, 92);
    type(s, s.lines[0]!, 20, 14, 380, 64, { weight: 900, color: PAPER_WHITE, max: 34 });
    const tones = [HUE.green, HUE.blue, HUE.violet];
    s.lines.slice(1).forEach((row, i) => {
      const y = 110 + i * 158 + (i === 2 ? 12 : 0);
      const [word, say] = row.split(" = ");
      s.pen.form(rrect(20, y, 380, 116, 12), PAPER_WHITE, { flat: true });
      type(s, word!, 36, y + 10, 190, 52, {
        font: "monospace",
        weight: 900,
        color: tones[i]!,
        align: "left",
        max: 46,
      });
      type(s, `= ${say!}`, 36, y + 64, 280, 40, {
        font: "serif",
        italic: true,
        align: "left",
        max: 30,
      });
      const who = (["colleague", "dev", "manager"] as const)[i]!;
      fig(s, who, 300, y + 4, 108, {
        mood: (["happy", "panicking", "dead"] as const)[i]!,
        pose: i === 2 ? "facepalm" : "shrug",
      });
    });
    // Eleven suggestions have been added; here are some.
    const scrawls: [string, number, number, number][] = [
      ["koob-cuttle?", 36, 404, -0.07],
      ["cube control!", 228, 236, 0.05],
      ["kube-c-t-l", 250, 402, -0.05],
      ["*cough*", 236, 322, -0.14],
      ["*cough*", 40, 240, 0.1],
    ];
    for (const [text, x, y, turn] of scrawls) {
      s.c.save();
      s.c.translate(x, y);
      s.c.rotate(turn);
      note(s, text, { hand: "ballpoint", x: 0, y: 0, size: 15, color: "#c7322a" });
      s.c.restore();
    }
  }),

  "lobby-values": poster((s) => {
    rect(s, "#eef1f4");
    rect(s, "#1f4e7a", 0, 0, 420, 100);
    type(s, s.lines[0]!, 20, 18, 380, 66, {
      weight: 300,
      color: PAPER_WHITE,
      spacing: 0.18,
      max: 40,
    });
    // Three winners, two steps. The third has been restructured.
    const podium = (x: number, y: number, n: string) => {
      s.pen.form(rrect(x, y, 116, 372 - y, 3), HUE.steel);
      type(s, n, x, y + 6, 116, 372 - y - 10, { weight: 900, color: "#4a4a55", max: 40 });
    };
    podium(90, 270, "1");
    podium(206, 305, "2");
    const suit = (x: number, y: number, mood: "smug" | "happy" | "panicking") => {
      fig(s, "toast", x, y, 130, { mood });
      s.pen.form(
        [
          [x + 34, y + 84],
          [x + 65, y + 97],
          [x + 96, y + 84],
          [x + 90, y + 101],
          [x + 40, y + 101],
        ],
        "#2f3552",
        { flat: true },
      );
      s.pen.form(
        [
          [x + 61, y + 88],
          [x + 69, y + 88],
          [x + 72, y + 104],
          [x + 65, y + 110],
          [x + 58, y + 104],
        ],
        HUE.red,
        { w: 1.6 },
      );
    };
    suit(83, 147, "smug");
    suit(199, 182, "happy");
    suit(296, 252, "panicking");
    line(
      s,
      [
        [20, 374],
        [400, 374],
      ],
      4,
    );
    s.lines
      .slice(1, 4)
      .forEach((row, i) =>
        type(s, row, 64, 390 + i * 46, 300, 40, { align: "left", weight: 800, max: 33 }),
      );
    type(s, s.lines[4]!, 40, 536, 340, 40, { italic: true, color: "#c7322a", max: 32 });
  }),

  "lobby-dns-haiku": poster((s) => {
    rect(s, "#efe8d6");
    speckle(s, 1400, 1.6, 0.1, 0.3);
    s.pen.flat(ellipse(318, 108, 64), "#d8543e");
    const ink = "#1f1b22";
    const limb = (p: Pt[], w: number) => s.pen.limb(p, w, ink);
    limb(
      [
        [-10, 250],
        [90, 222],
        [170, 168],
        [250, 160],
        [352, 92],
      ],
      9,
    );
    limb(
      [
        [120, 205],
        [150, 120],
        [132, 62],
      ],
      4,
    );
    limb(
      [
        [222, 162],
        [262, 232],
        [330, 248],
      ],
      3.4,
    );
    // Each blossom is a network plug.
    const plug = (x: number, y: number, turn: number) => {
      s.c.save();
      s.c.translate(x, y);
      s.c.rotate(turn);
      s.pen.form(rrect(-13, -10, 26, 24, 3), "#f4a9bb");
      s.pen.form(rrect(-7, 12, 14, 9, 1), "#e47f9a", { flat: true, w: 1.6 });
      for (let i = -2; i <= 2; i++)
        line(
          s,
          [
            [i * 4.4, -9],
            [i * 4.4, -1],
          ],
          1.4,
          "#8a6a2a",
        );
      s.c.restore();
    };
    for (const [x, y, a] of [
      [78, 236, 2.9],
      [140, 186, -0.5],
      [128, 62, 0.2],
      [172, 104, 2.2],
      [204, 142, 0.6],
      [282, 138, -2.4],
      [352, 82, 0.9],
      [262, 252, 3.3],
      [338, 262, -1],
    ] as const)
      plug(x, y, a);
    plug(56, 300, 1.9);
    plug(342, 532, -1.4);
    s.lines.forEach((text, i) =>
      type(s, text, 34 + i * 14, 344 + i * 60, 330, 48, {
        font: "serif",
        italic: true,
        weight: 400,
        align: "left",
        color: ink,
        max: 29,
      }),
    );
    s.pen.flat(rrect(70, 516, 38, 38, 4), "#b9302a");
    type(s, "DNS", 72, 520, 34, 30, { font: "serif", weight: 900, color: "#efe8d6", max: 14 });
  }),

  "desk-burning-kitchen": poster((s) => {
    const room = { x: 14, y: 130, width: 392, height: 450 };
    rect(s, "#2a1a1c");
    scenery(s.pen, room, "kitchen", true);
    const fire = (x: number, y: number, w: number, h: number) => flame(s.pen, x, y, w, h);
    for (const [x, w, h] of [
      [52, 80, 250],
      [130, 70, 170],
      [300, 80, 200],
      [372, 74, 300],
      [215, 110, 130],
    ] as const)
      fire(x, 512, w, h);
    // At the table, perfectly content.
    fig(s, "toaster", 86, 280, 260, { mood: "calm", pose: "sit" });
    for (const [x, w, h] of [
      [40, 70, 100],
      [110, 46, 64],
      [330, 56, 80],
      [388, 70, 130],
    ] as const)
      fire(x, 580, w, h);
    rect(s, "#fffdf6", 0, 0, 420, 128);
    type(s, s.text, 18, 18, 384, 96, { weight: 900, max: 64 });
    frame(s, "#2a1a1c", 5, 10);
  }),

  "kitchen-agile-toast": poster((s) => {
    rect(s, "#f6ecd2");
    frame(s, "#2f6b62", 10, 8);
    type(s, s.lines.slice(0, 2).join("\n"), 26, 26, 368, 110, {
      weight: 900,
      color: "#2f6b62",
      max: 36,
      leading: 1.3,
    });
    // Arm in arm: the cobbler has no shoes, the baker no bread, the toaster no plug.
    fig(s, "coworker", 6, 190, 200, { mood: "happy" });
    for (const x of [88, 126]) {
      s.pen.form(ellipse(x, 376, 17, 10), HUE.skin);
      for (let i = 0; i < 3; i++) s.pen.dot(x - 8 + i * 8, 379, 2.6, "#d99a72");
    }
    s.pen.limb(
      [
        [46, 296],
        [30, 330],
      ],
      9,
      HUE.brown,
    );
    s.pen.form(rrect(14, 322, 36, 18, 3), HUE.dark);
    fig(s, "colleague", 226, 190, 200, { mood: "happy", pose: "carry" });
    s.pen.form(rrect(279, 300, 94, 30, 4), "#b7bcc4");
    chefHat(s, 326, 208, 54);
    fig(s, "toaster", 128, 214, 170, { mood: "happy" });
    s.pen.limb(
      [
        [262, 300],
        [300, 372],
        [270, 394],
        [210, 392],
        [196, 404],
      ],
      5,
      HUE.dark,
    );
    s.pen.form(rrect(166, 394, 34, 24, 4), HUE.dark);
    for (const y of [400, 412])
      line(
        s,
        [
          [166, y],
          [154, y],
        ],
        4,
        HUE.steel,
      );
    s.pen.form(rrect(24, 434, 372, 134, 8), "#c7402d", { flat: true });
    type(s, s.lines[2]!.replace("IS ", "IS\n"), 40, 446, 340, 110, {
      weight: 900,
      color: PAPER_WHITE,
      max: 44,
    });
  }),
};
