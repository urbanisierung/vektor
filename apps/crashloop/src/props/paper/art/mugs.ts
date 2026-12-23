/** Mug prints, seen from the front: 240 x 85 mm around, the middle at x = 120. */
import {
  type Art,
  ellipse,
  fig,
  HUE,
  INK,
  line,
  mug,
  note,
  PAPER_WHITE,
  rect,
  rrect,
  type,
} from "./kit";

export const MUGS: Readonly<Record<string, Art>> = {
  "ada-hr-mug": mug((s) => {
    type(s, s.lines[0]!, 66, 3, 108, 18, { weight: 900, color: "#2f416b", max: 12 });
    s.pen.form(rrect(70, 58, 100, 24, 4), "#26222e", { flat: true });
    type(s, s.lines[1]!, 73, 60, 94, 20, {
      font: "monospace",
      weight: 800,
      color: "#8ef0a0",
      max: 17,
    });
    fig(s, "dev", 100, 17, 42, { mood: "happy", pose: "cheer" });
    for (const x of [86, 150]) fig(s, "donut", x, 30, 14, { mood: "surprised" });
  }),

  "ada-storage-cheap": mug((s) => {
    type(s, s.text, 68, 4, 104, 20, { weight: 900, color: "#1f6b68", max: 15 });
    fig(s, "database", 72, 24, 58, { mood: "smug" });
    for (let i = 0; i < 5; i++)
      s.pen.form(ellipse(160, 76 - i * 5, 11, 3.6), HUE.yellow, { w: 0.7 });
    type(s, "€", 150, 36, 20, 14, { weight: 900, color: "#8a6a2a", max: 14 });
    // Added in biro, by whoever pays.
    note(s, "€212.40", { hand: "ballpoint", x: 108, y: 71, size: 7, color: "#1c2f7a" });
    line(
      s,
      [
        [108, 82],
        [140, 80],
      ],
      0.8,
      "#1c2f7a",
    );
  }),

  "ada-share-mug": mug((s) => {
    type(s, s.lines[0]!, 66, 5, 108, 17, { weight: 900, max: 13 });
    fig(s, "lock", 96, 17, 48, { mood: "sunglasses" });
    type(s, s.lines[1]!, 66, 65, 108, 17, { weight: 900, color: "#a8322a", max: 13 });
    const dim = { font: "monospace", weight: 500, color: "#5a5564", max: 8 };
    type(s, "x9$Kq\n7Fz!a\nQm2#v", 68, 26, 26, 34, dim);
    type(s, "pL0&d\n3ssW?\nhunt3", 146, 26, 26, 34, dim);
  }),

  "lgtm-mug": mug((s) => {
    fig(s, "toaster", 66, 14, 62, { mood: "sleeping", pose: "salute" });
    s.c.save();
    s.c.translate(147, 42);
    s.c.rotate(-0.16);
    s.c.strokeStyle = "#23834a";
    s.c.lineWidth = 2.6;
    s.c.strokeRect(-31, -19, 62, 38);
    s.c.lineWidth = 0.9;
    s.c.strokeRect(-27, -15, 54, 30);
    type(s, s.text, -25, -14, 50, 28, { weight: 900, color: "#23834a", max: 22 });
    // Worn rubber: the ink did not take everywhere.
    for (let i = 0; i < 70; i++)
      rect(s, "rgba(255,255,255,0.8)", s.random() * 60 - 30, s.random() * 36 - 18, 1.2, 0.8);
    s.c.restore();
  }),

  "desk-mug": mug((s) => {
    type(s, s.lines[0]!.replace("IN ", "IN\n"), 100, 6, 78, 38, {
      weight: 900,
      color: "#a8322a",
      max: 14,
      leading: 1.1,
    });
    type(s, s.lines[1]!.replace("call ", "call\n"), 104, 50, 72, 28, {
      weight: 700,
      italic: true,
      max: 8.5,
      leading: 1.25,
    });
    fig(s, "fire", 61, 30, 52);
    fig(s, "toaster", 62, 16, 46, { mood: "sunglasses", pose: "hold" });
  }),

  "kitchen-mug-blame": mug((s) => {
    s.pen.form(rrect(66, 8, 76, 68, 5), "#1f1d28", { flat: true });
    for (const [i, color] of [HUE.red, HUE.yellow, HUE.green].entries())
      s.pen.dot(73 + i * 6, 15, 1.8, color);
    const mono = { font: "monospace", weight: 800, align: "left" as const };
    type(s, `$ ${s.lines[0]!}`, 71, 23, 68, 16, { ...mono, color: "#8ef0a0", max: 10.5 });
    type(s, s.lines[1]!.replace(" ", "\n"), 71, 40, 68, 32, {
      ...mono,
      color: PAPER_WHITE,
      max: 12,
    });
    fig(s, "dev", 134, 14, 66, { pose: "point", mood: "surprised" });
  }),

  "legacy-cup": mug((s) => {
    type(s, s.lines[0]!, 66, 3, 108, 15, {
      font: "serif",
      weight: 900,
      color: "#6b3a1e",
      max: 11,
    });
    fig(s, "skeleton", 92, 16, 52, { mood: "happy" });
    for (const y of [70, 82])
      line(
        s,
        [
          [70, y],
          [170, y],
        ],
        0.8,
        "#c2702c",
      );
    type(s, s.lines[1]!, 70, 71, 100, 10, {
      font: "serif",
      weight: 900,
      color: INK,
      max: 10,
      spacing: 0.12,
    });
  }),
};
