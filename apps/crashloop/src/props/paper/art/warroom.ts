/** The two posters of the war room. */
import { flame } from "../figures/tech";
import {
  bubble,
  ellipse,
  fig,
  frame,
  INK,
  line,
  PAPER_WHITE,
  poster,
  type Pt,
  rect,
  rrect,
  smooth,
  type,
} from "./kit";
import type { Art, Sheet } from "./kit";
import { stickFigure } from "./shapes";

/** A step of a stair, its left top at (x, y), down to `foot`. */
const step = (s: Sheet, x: number, y: number, w: number, foot: number): void =>
  s.pen.form(rrect(x, y, w, foot - y, 1), "#d8d3c8", { flat: true });

export const WARROOM: Readonly<Record<string, Art>> = {
  "warroom-distracted": poster((s) => {
    rect(s, "#f7f5ee");
    frame(s, INK, 14, 3);
    // A pavement, three stick people, one decision.
    line(
      s,
      [
        [24, 450],
        [396, 450],
      ],
      4,
    );
    for (let x = 40; x < 396; x += 62)
      line(
        s,
        [
          [x, 450],
          [x - 22, 492],
        ],
        2,
        "#8b8794",
      );
    stickFigure(s, 84, 450, 1, { head: [8, 0], arms: "swing", mood: "smug", hair: "#c7322a" });
    stickFigure(s, 222, 450, 1.1, { head: [-22, 4], arms: "turn", mood: "surprised" });
    stickFigure(s, 338, 450, 0.98, { head: [-6, 0], arms: "hips", mood: "angry", hair: "#6b3a1e" });
    line(
      s,
      [
        [246, 342],
        [284, 368],
        [318, 344],
      ],
      4,
    );
    const label = (text: string, x: number, y: number, w: number, to: Pt, color: string) => {
      s.pen.form(rrect(x, y, w, 72, 6), PAPER_WHITE, { flat: true, w: 3 });
      type(s, text, x + 8, y + 8, w - 16, 56, { weight: 900, color, max: 28 });
      line(s, [[x + w / 2, y + 74], to], 3, color);
    };
    label("NEW\nFRAMEWORK", 22, 96, 166, [84, 232], "#c7322a");
    label("THE BUG\nFROM MARCH", 222, 152, 176, [334, 244], "#2b3f8c");
    for (const [x, y] of [
      [132, 256],
      [146, 232],
      [130, 212],
    ] as const) {
      line(
        s,
        [
          [x - 7, y],
          [x + 7, y],
        ],
        2,
        "#c7322a",
      );
      line(
        s,
        [
          [x, y - 7],
          [x, y + 7],
        ],
        2,
        "#c7322a",
      );
    }
    s.pen.form(rrect(124, 516, 172, 46, 2), "#efe6c8", { flat: true, w: 1.5 });
    type(s, "Focus (2022)", 130, 522, 160, 34, { font: "serif", italic: true, max: 24 });
  }),

  "warroom-escalation": poster((s) => {
    rect(s, "#cfe4ee");
    type(s, s.lines[0]!, 20, 18, 380, 60, { weight: 900, color: "#24304f", max: 40 });
    const parts = `${s.lines[1]!} ${s.lines[2]!} ${s.lines[3]!}`.split(/\s*>\s*/);
    // Four steps up, then calmly into the sea.
    const sea = 470;
    const stairs: [number, number][] = [
      [14, 330],
      [96, 270],
      [178, 210],
      [260, 150],
    ];
    stairs.forEach(([x, y]) => step(s, x, y, 82, 520));
    step(s, 342, 400, 40, 520);
    step(s, 382, 466, 38, 520);
    stairs.forEach(([x, y], i) => {
      type(
        s,
        parts[i]!.replace(", ", ",\n").replace(" (", "\n(").replace("'s ", "'s\n"),
        x + 3,
        y + 8,
        76,
        54,
        {
          weight: 900,
          max: 19,
          leading: 1.2,
        },
      );
      type(s, ">", x + 26, y + 62, 30, 30, { weight: 900, color: "#c7322a", max: 30 });
    });
    fig(s, "dev", 16, 252, 80, { mood: "worried", pose: "walk" });
    fig(s, "ghost", 270, 76, 70, { mood: "happy" });
    s.pen.flat(rrect(0, sea, 420, 594 - sea, 0), "rgba(47,111,160,0.86)");
    for (let y = sea; y < 594; y += 30)
      for (let x = (y % 60) / 2; x < 420; x += 60)
        line(
          s,
          smooth(
            [
              [x, y + 3],
              [x + 14, y - 4],
              [x + 28, y + 3],
            ],
            false,
          ),
          2.4,
          "#e9f6fb",
        );
    // The last level of support.
    s.pen.flat(ellipse(340, 500, 46), "rgba(255,214,110,0.4)");
    s.pen.form(rrect(328, 502, 24, 40, 3), "#f4efe2");
    flame(s.pen, 340, 502, 22, 40);
    s.pen.form(rrect(150, 508, 150, 44, 8), PAPER_WHITE, { flat: true });
    type(s, parts[4]!, 158, 512, 134, 36, { weight: 900, max: 26 });
    bubble(s, { x: 330, y: 92, width: 78, height: 44 }, [318, 118], "…", { max: 30 });
  }),
};
