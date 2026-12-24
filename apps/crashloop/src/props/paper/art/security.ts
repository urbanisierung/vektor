/** Posters of the vault, security, the NOC, the control plane and the roof. */
import {
  type Art,
  ellipse,
  fig,
  frame,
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
  type,
} from "./kit";
import { chair } from "./shapes";

/** A chain of links from a to b. */
function chain(s: Sheet, a: Pt, b: Pt): void {
  const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 17);
  const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let i = 0; i <= n; i++) {
    s.c.save();
    s.c.translate(
      a[0] + ((b[0] - a[0]) * i) / n,
      a[1] + ((b[1] - a[1]) * i) / n + Math.sin((i / n) * 3.14) * 18,
    );
    s.c.rotate(turn);
    const link = i % 2 ? rrect(-12, -3.5, 24, 7, 3.5) : rrect(-13, -9, 26, 18, 9);
    s.pen.line(link, 7, INK, true);
    s.pen.line(link, 3.4, "#aab2bd", true);
    s.c.restore();
  }
}

export const SECURITY: Readonly<Record<string, Art>> = {
  "ada-trust-poster": poster((s) => {
    rect(s, "#c23b2e");
    rays(s, 210, 330, "#d8573a");
    rect(s, "#f4e4bd", 0, 0, 420, 112);
    type(s, s.lines[0]!, 18, 16, 384, 82, { weight: 900, color: "#26222e", max: 58 });
    // A heroic manager grants exactly one thing, in exactly one place.
    s.pen.flat(ellipse(210, 262, 138), "#f4e4bd");
    s.pen.line(rrect(96, 190, 228, 178, 6), 5, "#26222e", true);
    for (let x = 96; x <= 324; x += 28)
      s.pen.form(rrect(x - 4, 330, 8, 52, 2), "#c99a62", { flat: true });
    fig(s, "manager", 118, 152, 210, { mood: "smug", pose: "salute" });
    s.pen.form(rrect(88, 340, 244, 12, 3), "#c99a62", { flat: true });
    fig(s, "key", 290, 196, 74);
    s.pen.form(rrect(118, 118, 184, 36, 4), "#26222e", { flat: true });
    type(s, "ns: toast-prod", 126, 122, 168, 28, { font: "monospace", color: "#8ef0a0", max: 19 });
    rect(s, "#26222e", 0, 396, 420, 198);
    type(s, s.lines.slice(1).join("\n"), 20, 410, 380, 170, {
      weight: 900,
      color: "#f4e4bd",
      max: 40,
      leading: 1.35,
    });
    frame(s, "#f4e4bd", 8, 3);
  }),

  "ada-dark-mode-poster": poster((s) => {
    rect(s, "#050506");
    type(s, s.lines[0]!, 30, 60, 360, 90, {
      weight: 900,
      color: "#f2f0ea",
      max: 62,
      spacing: 0.08,
    });
    type(s, s.lines[1]!, 40, 190, 340, 40, { color: "#8d8a96", weight: 400, max: 28 });
    type(s, s.lines[2]!, 40, 236, 340, 40, { color: "#c9402f", weight: 800, max: 28 });
    // In the corner something is still awake.
    fig(s, "toast", 272, 448, 128, { mood: "surprised" });
    rect(s, "rgba(5,5,6,0.82)", 262, 440, 150, 150);
    for (const x of [318, 354]) {
      s.pen.flat(ellipse(x, 507, 11, 13), "#f2f0ea");
      s.pen.dot(x - 3, 510, 5.4);
    }
  }),

  "rye-wanted": poster((s) => {
    rect(s, "#e3cb95");
    speckle(s, 2600, 2, 0.2, 0.2);
    frame(s, "#4a2a18", 14, 7);
    frame(s, "#4a2a18", 26, 1.6);
    const style = { font: "serif", weight: 900, color: "#3a2012" };
    type(s, s.lines[0]!, 34, 34, 352, 96, { ...style, max: 90, spacing: 0.04 });
    s.pen.form(rrect(70, 136, 280, 258, 3), "#f1dfae", { flat: true, w: 4 });
    // The suspect: a pocket calculator, hat pulled low.
    const ink = "#3a2012";
    s.pen.form(rrect(150, 204, 120, 180, 14), ink, { flat: true });
    s.pen.flat(rrect(164, 242, 92, 34, 3), "#f1dfae");
    type(s, "-1 CHAIR", 168, 246, 84, 26, { font: "monospace", weight: 900, color: ink, max: 18 });
    for (let i = 0; i < 12; i++)
      s.pen.flat(rrect(164 + (i % 4) * 24, 288 + Math.floor(i / 4) * 27, 18, 17, 3), "#f1dfae");
    s.pen.form(ellipse(210, 214, 100, 15), "#1f1008", { flat: true });
    s.pen.form(
      smooth([
        [156, 212],
        [164, 160],
        [210, 172],
        [256, 160],
        [264, 212],
        [210, 220],
      ]),
      "#1f1008",
      { flat: true },
    );
    type(s, s.lines[1]!, 40, 408, 340, 56, { ...style, max: 36 });
    type(s, s.lines[2]!, 40, 474, 340, 60, { ...style, max: 44 });
    type(s, "Print shop: lokal", 210, 546, 170, 22, {
      ...style,
      weight: 400,
      italic: true,
      align: "right",
      max: 15,
    });
  }),

  "noc-cat": poster((s) => {
    rect(s, "#1b1c2e");
    s.pen.form(rrect(20, 20, 380, 226, 10), "#0b0d14", { flat: true, w: 4 });
    for (let i = 0; i < 7; i++)
      type(s, "deployment.apps deleted", 36, 30 + i * 25.6, 348, 24, {
        font: "monospace",
        align: "left",
        color: i % 4 === 3 ? "#ff8a7a" : "#8ef0a0",
        max: 22,
      });
    s.pen.flat(rrect(0, 440, 420, 40, 0), "#6b4a34");
    s.pen.form(rrect(92, 222, 236, 40, 8), PAPER_WHITE, { flat: true });
    fig(s, "cat", 60, 212, 290, { mood: "calm", pose: "keyboard" });
    s.pen.form(rrect(14, 486, 392, 94, 10), "#c7322a", { flat: true });
    type(s, s.text.replace("HAS ", "HAS\n"), 28, 492, 364, 82, {
      weight: 900,
      color: PAPER_WHITE,
      max: 42,
    });
  }),

  "vault-base64": poster((s) => {
    rect(s, "#e9e2f2");
    rect(s, "#3b2a5c", 0, 0, 420, 130);
    type(s, s.lines.join("\n"), 20, 14, 380, 104, {
      weight: 900,
      color: PAPER_WHITE,
      max: 46,
      leading: 1.15,
    });
    // Nobody here knows who this could be.
    type(s, "secret", 50, 236, 320, 110, {
      font: "serif",
      weight: 900,
      color: "#2a2040",
      max: 110,
    });
    s.pen.form(ellipse(210, 240, 110, 13), "#26222e");
    s.pen.form(rrect(152, 166, 116, 72, 14), "#26222e");
    s.pen.flat(rrect(152, 214, 116, 14, 1), "#c7322a");
    for (const x of [184, 236]) s.pen.line(ellipse(x, 290, 25), 6, INK, true);
    line(
      s,
      [
        [209, 288],
        [211, 288],
      ],
      6,
    );
    s.pen.form(
      smooth([
        [204, 294],
        [222, 322],
        [236, 340],
        [214, 346],
        [196, 338],
      ]),
      "#f1a98c",
    );
    s.pen.form(
      smooth([
        [212, 350],
        [236, 340],
        [266, 352],
        [278, 338],
        [270, 372],
        [236, 372],
        [212, 362],
        [188, 372],
        [154, 372],
        [146, 338],
        [158, 352],
        [188, 340],
      ]),
      "#3a2418",
    );
    fig(s, "colleague", -4, 398, 180, { mood: "calm", pose: "shrug" });
    fig(s, "manager", 244, 398, 180, { mood: "neutral" });
    note(s, "new here?", {
      hand: "hurried",
      x: 210,
      y: 414,
      size: 17,
      align: "center",
      color: "#3b2a5c",
    });
    type(s, "c2VjcmV0", 140, 540, 140, 30, { font: "monospace", color: "#6a5a88", max: 21 });
  }),

  "controlplane-quorum": poster((s) => {
    const g = s.c.createRadialGradient(150, 190, 20, 210, 260, 330);
    g.addColorStop(0, "#8a6234");
    g.addColorStop(1, "#1d120c");
    s.c.fillStyle = g;
    s.c.fillRect(0, 0, 420, 450);
    for (const x of [52, 368]) {
      s.pen.form(rrect(x - 26, 30, 52, 300, 6), "#6d5337", { flat: true });
      s.pen.form(rrect(x - 36, 20, 72, 24, 4), "#8a6a44", { flat: true });
    }
    // Three seats, one vote, carried unanimously.
    for (const x of [92, 210, 328]) {
      s.pen.form(rrect(x - 40, 138, 80, 170, 34), "#7a3b1e");
      s.pen.form(rrect(x - 26, 156, 52, 110, 22), "#a8424a", { flat: true });
      s.pen.form(ellipse(x, 136, 11), "#d9ab44");
    }
    fig(s, "robot", 112, 112, 196, { mood: "smug", pose: "point" });
    s.pen.form(ellipse(210, 336, 182, 48), "#5a3420");
    s.pen.form(ellipse(210, 322, 182, 46), "#9a623a");
    for (const [x, r] of [
      [110, -0.2],
      [210, 0.1],
      [308, 0.25],
    ] as const) {
      s.c.save();
      s.c.translate(x, 322);
      s.c.rotate(r);
      s.pen.form(rrect(-20, -12, 40, 24, 2), "#f0e2bc", { flat: true, w: 1.6 });
      type(s, x === 210 ? "AYE" : "—", -18, -10, 36, 20, { font: "serif", max: 14 });
      s.c.restore();
    }
    rect(s, "#f0e2bc", 0, 446, 420, 148);
    type(s, s.lines.join("\n"), 24, 462, 372, 116, {
      font: "serif",
      weight: 900,
      color: "#3a2012",
      max: 30,
      leading: 1.6,
    });
    frame(s, "#b8892f", 9, 18);
    frame(s, "#f0d27a", 4, 4);
  }),

  "security-policy": poster((s) => {
    rect(s, "#f2f1ee");
    rect(s, INK, 0, 0, 420, 104);
    type(s, s.lines[0]!, 20, 20, 380, 66, { weight: 900, color: "#ffd45c", max: 50 });
    // A padlock chained to a padlock chained to a chair.
    chain(s, [92, 206], [200, 260]);
    chain(s, [252, 318], [330, 394]);
    fig(s, "lock", 24, 124, 126, { mood: "worried" });
    fig(s, "lock", 130, 160, 220, { mood: "angry", color: "#c3ccd6" });
    chair(s, 340, 462, 1.9);
    line(
      s,
      [
        [20, 466],
        [400, 466],
      ],
      3,
    );
    type(s, s.lines[1]!, 30, 478, 360, 40, { weight: 700, max: 26 });
    line(
      s,
      [
        [64, 558],
        [356, 558],
      ],
      2.4,
    );
    type(s, "×", 34, 532, 26, 28, { weight: 900, max: 30 });
    note(s, "Bob", { hand: "neat", x: 90, y: 528, size: 19, color: "#1c2f7a" });
  }),

  "rooftop-chad-helipad": poster(
    (s) => {
      // Paint on a floor: nothing around the circle, scuffed everywhere.
      s.pen.line(ellipse(1000, 1000, 900), 120, "#e8b830", true);
      s.pen.line(ellipse(1000, 1000, 780), 24, "#e9e7df", true);
      for (const x of [640, 1220]) rect(s, "#e9e7df", x, 460, 140, 760);
      rect(s, "#e9e7df", 780, 770, 440, 140);
      type(s, s.lines[1]!, 520, 1330, 960, 280, {
        font: "monospace",
        weight: 900,
        color: "#e9e7df",
        max: 200,
      });
      // Stencil bridges and wear: the floor shows through.
      s.c.save();
      s.c.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 2600; i++) {
        s.c.fillStyle = `rgba(0,0,0,${0.25 + s.random() * 0.6})`;
        const r = 3 + s.random() ** 3 * 26;
        s.c.fillRect(s.random() * 2000, s.random() * 2000, r * 2, r * (0.4 + s.random()));
      }
      for (let i = 0; i < 16; i++) {
        s.c.lineWidth = 3 + s.random() * 8;
        s.c.strokeStyle = "rgba(0,0,0,0.5)";
        const [x, y] = [s.random() * 1800, s.random() * 2000];
        s.c.beginPath();
        s.c.moveTo(x, y);
        s.c.lineTo(x + 200 + s.random() * 400, y - 120 + s.random() * 240);
        s.c.stroke();
      }
      s.c.restore();
    },
    { width: 2000, height: 2000, density: 0.5, aged: false },
  ),
};
