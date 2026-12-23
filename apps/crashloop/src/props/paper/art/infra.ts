/** Posters of storage, the nodes and the customers. */
import {
  ellipse,
  fig,
  frame,
  HUE,
  line,
  note,
  PAPER_WHITE,
  poster,
  type Pt,
  rect,
  rrect,
  smooth,
  speckle,
  type,
} from "./kit";
import type { Art } from "./kit";
import { sliceShape } from "./shapes";

export const INFRA: Readonly<Record<string, Art>> = {
  "storage-hoarders": poster((s) => {
    rect(s, "#f3d7a0");
    speckle(s, 700, 2, 0.1, 0.25);
    type(s, s.lines[0]!, 20, 20, 380, 60, { weight: 900, color: "#7a2a22", max: 50 });
    // Full to the cheeks.
    s.pen.form(rrect(52, 140, 224, 270, 70), HUE.teal);
    s.pen.form(ellipse(164, 140, 86, 34), "#8fd0ca");
    for (let i = 0; i < 6; i++)
      s.pen.form(rrect(100 + i * 20, 98 + (i % 3) * 14, 28, 40, 2), PAPER_WHITE, { w: 1.6 });
    for (const x of [62, 266]) s.pen.form(ellipse(x, 300, 46, 52), HUE.teal);
    for (const x of [72, 256]) s.pen.flat(ellipse(x, 302, 20, 12), "#ee8aa6");
    for (const x of [130, 198]) {
      s.pen.form(ellipse(x, 244, 16), PAPER_WHITE, { flat: true });
      s.pen.dot(x, 248, 7);
    }
    s.pen.form(ellipse(164, 306, 17, 9), "#2f6b68", { flat: true });
    for (const y of [180, 370])
      line(
        s,
        [
          [66, y],
          [262, y],
        ],
        3,
      );
    s.pen.form(rrect(122, 378, 84, 24, 3), PAPER_WHITE, { flat: true });
    type(s, "100 %", 126, 380, 76, 20, { font: "monospace", weight: 900, max: 17 });
    fig(s, "colleague", 272, 262, 160, { mood: "happy", pose: "hold" });
    s.pen.form(rrect(358, 298, 48, 60, 2), PAPER_WHITE);
    type(s, "old\n.log", 362, 306, 40, 44, { font: "monospace", weight: 800, max: 16 });
    rect(s, "#7a2a22", 0, 440, 420, 154);
    type(s, s.lines[1]!.replace("IT ", "IT\n"), 24, 454, 372, 126, {
      weight: 900,
      color: "#fbe6b8",
      max: 56,
    });
  }),

  "nodes-cattle": poster((s) => {
    rect(s, "#bfe0ee");
    s.pen.flat(
      smooth([
        [-20, 380],
        [110, 330],
        [240, 372],
        [440, 320],
        [440, 620],
        [-20, 620],
      ]),
      "#94c06a",
    );
    for (let x = 0; x < 420; x += 70) {
      s.pen.form(rrect(x + 20, 302, 12, 78, 2), "#c99a62", { flat: true });
      s.pen.form(rrect(x, 322, 70, 9, 2), "#c99a62", { flat: true });
    }
    type(s, s.lines[0]!, 20, 20, 380, 50, { weight: 900, color: "#3a2a18", max: 36 });
    type(s, s.lines[1]!, 20, 72, 380, 56, { weight: 900, color: "#c7322a", max: 48 });
    // Obviously a pet.
    fig(s, "server-rack", 78, 142, 290, { mood: "happy" });
    const red = "#d8402f";
    for (const d of [-1, 1])
      s.pen.form(
        smooth([
          [222, 164],
          [222 + d * 54, 140],
          [222 + d * 60, 184],
        ]),
        red,
      );
    s.pen.form(ellipse(222, 164, 13), red);
    s.pen.form(rrect(132, 322, 182, 30, 14), "#8a67b0");
    s.pen.form(rrect(264, 340, 32, 94, 8), "#8a67b0");
    for (let x = 142; x < 310; x += 14)
      line(
        s,
        [
          [x, 325],
          [x + 8, 349],
        ],
        3,
        "#e4d4f4",
      );
    for (let y = 362; y < 430; y += 14)
      line(
        s,
        [
          [268, y],
          [292, y + 6],
        ],
        3,
        "#e4d4f4",
      );
    for (let i = 0; i < 12; i++) s.pen.dot(66 + i * 9, 490 - (i % 3) * 6, 8, "#9c6b43");
    s.pen.form(
      [
        [44, 494],
        [188, 494],
        [170, 560],
        [62, 560],
      ],
      "#d8402f",
    );
    type(s, "node-3", 62, 508, 108, 40, {
      font: "monospace",
      weight: 900,
      color: PAPER_WHITE,
      max: 28,
    });
    fig(s, "bucket", 310, 462, 100);
    frame(s, "#3a2a18", 6, 5);
  }),

  "customers-megacorp-org": poster((s) => {
    rect(s, "#f7f8fa");
    rect(s, "#14284a", 0, 0, 420, 14);
    type(s, "MegaCorp · headcount", 30, 26, 360, 30, { align: "left", color: "#14284a", max: 22 });
    line(
      s,
      [
        [30, 62],
        [390, 62],
      ],
      2,
      "#14284a",
    );
    // The pie is a slice; the crust has grown.
    const slice = sliceShape(210, 80, 300, 310);
    s.pen.form(slice, "#b9702e");
    type(s, "L E G A L", 100, 86, 220, 30, { weight: 900, color: PAPER_WHITE, max: 25 });
    for (const [x, turn] of [
      [95, -1],
      [325, 1],
    ] as const) {
      s.c.save();
      s.c.translate(x, 270);
      s.c.rotate((turn * Math.PI) / 2);
      type(s, "LEGAL", -60, -14, 120, 28, { weight: 900, color: PAPER_WHITE, max: 23 });
      s.c.restore();
    }
    s.pen.form(sliceShape(210, 126, 218, 244), "#f6d68f", { flat: true });
    const centre: Pt = [210, 250];
    for (const to of [
      [210, 130],
      [232, 134],
    ] as const)
      line(s, [centre, to], 3);
    s.pen.flat([centre, [210, 130], [232, 134]], "#c7402d");
    fig(s, "toaster", 150, 232, 124, { mood: "surprised" });
    const tones = ["#e8a23a", "#b9702e", "#c7402d"];
    s.lines.forEach((row, i) => {
      const y = 420 + i * 52;
      const at = row.lastIndexOf(" ");
      s.pen.form(rrect(30, y + 8, 28, 28, 4), tones[i]!, { flat: true });
      type(s, row.slice(0, at), 70, y, 240, 44, { align: "left", weight: 600, max: 24 });
      type(s, row.slice(at + 1), 280, y, 110, 44, { align: "right", weight: 900, max: 36 });
    });
  }),

  "investor-slide": poster(
    (s) => {
      const g = s.c.createLinearGradient(0, 0, 594, 420);
      g.addColorStop(0, "#2a1f6b");
      g.addColorStop(1, "#b0366f");
      s.c.fillStyle = g;
      s.c.fillRect(0, 0, 594, 420);
      for (let i = 0; i < 50; i++)
        s.pen.dot(s.random() * 594, s.random() * 420, 0.8 + s.random() * 1.4, "#ffffff");
      // A chart without axes, the best kind.
      s.pen.limb(
        [
          [30, 392],
          [130, 372],
          [200, 386],
          [320, 342],
          [380, 356],
          [560, 70],
        ],
        9,
        "#ffd45c",
      );
      s.pen.form(
        [
          [580, 46],
          [574, 96],
          [540, 68],
        ],
        "#ffd45c",
      );
      const big = { weight: 900, align: "left" as const, color: PAPER_WHITE };
      type(s, s.lines[0]!, 34, 20, 300, 210, { ...big, max: 220, spacing: -0.03 });
      type(s, s.lines[1]!, 40, 236, 330, 70, { ...big, color: "#ffd45c", max: 68, spacing: 0.08 });
      s.pen.form(rrect(352, 326, 212, 40, 18), "#f4efe2", { flat: true });
      fig(s, "toaster", 350, 130, 214, { mood: "sleeping" });
      // Night cap.
      s.pen.form(
        smooth([
          [390, 204],
          [420, 150],
          [476, 138],
          [528, 176],
          [548, 236],
          [522, 196],
          [484, 188],
          [476, 206],
        ]),
        "#4a7fc4",
      );
      s.pen.form(rrect(386, 196, 96, 16, 8), PAPER_WHITE);
      s.pen.form(ellipse(549, 242, 15), PAPER_WHITE);
      type(s, "Hyperloaf · Series B · confidential", 34, 396, 320, 18, {
        align: "left",
        weight: 500,
        color: "rgba(255,255,255,0.75)",
        max: 13,
      });
      note(s, "z z z", { hand: "marker", x: 500, y: 110, size: 20, color: "#ffffff" });
    },
    { width: 594, height: 420, density: 1.2 },
  ),
};
