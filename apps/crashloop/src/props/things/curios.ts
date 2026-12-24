/** Things to read in the hand: badges, a card, a passport, a photo and yesterday's paper. */
import type { Build } from "../shapes";
import { toastMark } from "../paper/stock";
import { curve, dot, fill, label, soft, thing, tint, write, TAU } from "./kit";
import { flat } from "./props-kit";
import type { Makers } from "./types";

/** A laminated card on a lanyard, a silhouette under a baker's hat or a robot's head. */
function pass(b: Build, text: string, robot: boolean): void {
  const [first = "", second = "", third = ""] = text.split("\n");
  soft(b.of("whitePlastic"), [0, 0, 0], 0.074, 0.0016, 0.108, 0.006, 0.0005);
  label(
    b,
    0.07,
    0.1,
    (c, _r, w, h) => {
      fill(c, "#fbfaf6", 0, 0, w, h);
      fill(c, robot ? "#1d6fb8" : "#d9531e", 0, 0, w, 19);
      write(c, robot ? "HYPERLOAF" : first, w / 2, 10, 9, "#fff", "center", "bold sans-serif", 64);
      fill(c, "#d5dbe3", 17, 23, 36, 40);
      const g = "#5f6b7a";
      fill(c, g, 24, 52, 22, 11);
      if (robot) {
        fill(c, g, 26, 35, 18, 16);
        fill(c, g, 34, 29, 2, 6);
        dot(c, g, 35, 28, 2.5);
        for (const x of [31, 39]) dot(c, "#d5dbe3", x, 41, 2.4);
      } else {
        dot(c, g, 35, 46, 8);
        fill(c, g, 29, 32, 12, 8);
        for (const x of [29, 35, 41]) dot(c, g, x, 31, 4.5);
      }
      const name = robot ? first : second;
      write(c, name, w / 2, 73, 9, "#111", "center", "bold sans-serif", 64);
      write(c, robot ? second : third, w / 2, 85, 6, "#444", "center", "sans-serif", 62);
      toastMark(c, w - 14, h - 13, 11);
      // The glare of the laminate.
      c.fillStyle = "rgba(255,255,255,.22)";
      c.beginPath();
      c.moveTo(0, 50);
      c.lineTo(32, 0);
      c.lineTo(46, 0);
      c.lineTo(0, 72);
      c.fill();
    },
    { at: [0, 0.002, 0.002], rx: flat, finish: "whitePlastic" },
  );
  b.of("steel").box([0, 0.003, -0.058], [0.008, 0.002, 0.007], 0.001);
  tint(b, robot ? "#1d6fb8" : "#d9531e", (m) =>
    m.pipe(
      curve(
        [
          [0, 0.003, -0.062],
          [-0.05, 0.003, -0.095],
          [-0.07, 0.003, -0.16],
          [0, 0.003, -0.19],
          [0.07, 0.003, -0.15],
          [0.04, 0.003, -0.095],
          [0, 0.003, -0.062],
        ],
        8,
      ),
      0.003,
      5,
    ),
  );
}

function businessCard(b: Build, text: string): void {
  // Leaning on its own foot, slightly buckled from the rain.
  const [name = "", role = "", ...rest] = text.split("\n");
  soft(b.of("darkWood"), [0, 0, -0.004], 0.06, 0.012, 0.028, 0.004, 0.002);
  label(
    b,
    0.09,
    0.055,
    (c, random, w, h) => {
      fill(c, "#f1ead9", 0, 0, w, h);
      for (let i = 0; i < 5; i++)
        dot(c, "rgba(110,120,150,.13)", random() * w, random() * h, 2 + random() * 6);
      write(c, name, 7, 11, 9, "#14202e", "left", "bold serif", 62);
      write(c, role, 7, 21, 4.6, "#8c1c14", "left", "italic serif", 76);
      rest.forEach((l, i) => write(c, l, 7, 37 + i * 7, 4.4, "#333", "left", "serif", 74));
      // A magnifying glass.
      c.strokeStyle = "#14202e";
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(w - 13, 11, 5.5, 0, TAU);
      c.moveTo(w - 9, 15);
      c.lineTo(w - 4, 20);
      c.stroke();
    },
    { at: [0, 0.036, 0], rx: -0.2 },
  );
}

function passport(b: Build, text: string): void {
  const [title = "", ...rest] = text.split("\n");
  soft(b.of("redCeramic"), [0, 0, 0], 0.18, 0.003, 0.128, 0.006, 0.001);
  b.of("redCeramic").box([0, 0.0035, 0], [0.0015, 0.0008, 0.062], 0.0004);
  label(
    b,
    0.084,
    0.12,
    (c, _r, w, h) => {
      fill(c, "#f0e6cf", 0, 0, w, h);
      fill(c, "#d5dbe3", 14, 14, 56, 62);
      // A serious robot.
      fill(c, "#596579", 28, 28, 28, 26);
      fill(c, "#596579", 40, 20, 4, 8);
      dot(c, "#596579", 42, 19, 4);
      for (const x of [35, 49]) dot(c, "#eaf6ff", x, 38, 3.4);
      fill(c, "#eaf6ff", 34, 47, 16, 2);
      fill(c, "#596579", 22, 58, 40, 18);
      write(c, "HYPERLOAF", w / 2, 90, 9, "#7a1f1f", "center", "bold serif");
      toastMark(c, w / 2 - 9, 96, 18, "#a5781f");
    },
    { at: [-0.045, 0.0034, 0], rx: flat },
  );
  label(
    b,
    0.084,
    0.12,
    (c, _r, w, h) => {
      fill(c, "#f0e6cf", 0, 0, w, h);
      write(c, title, w / 2, 14, 12, "#7a1f1f", "center", "bold serif");
      rest.forEach((l, i) => {
        const [k = "", v = ""] = l.split(": ");
        write(c, k, 6, 30 + i * 24, 5, "#666", "left", "sans-serif", 72);
        write(c, v, 6, 39 + i * 24, 8, "#141414", "left", "bold monospace", 72);
      });
      c.translate(w * 0.56, h * 0.74);
      c.rotate(-0.35);
      c.strokeStyle = "rgba(190,30,30,.8)";
      c.lineWidth = 2.4;
      c.strokeRect(-30, -13, 60, 26);
      write(c, "VOID", 0, 1, 20, "rgba(190,30,30,.8)");
    },
    { at: [0.045, 0.0034, 0], rx: flat },
  );
}

function photo(b: Build, text: string): void {
  soft(b.of("paper"), [0, 0, 0], 0.156, 0.0008, 0.106, 0.001, 0.0002);
  label(
    b,
    0.15,
    0.1,
    (c, random, w, h) => {
      fill(c, "#6fb7e8", 0, 0, w, 34);
      fill(c, "#1f86a8", 0, 30, w, 14);
      fill(c, "#e9cf95", 0, 43, w, 57);
      dot(c, "#fff4b0", 126, 13, 8);
      for (let i = 0; i < 900; i++)
        fill(c, "rgba(150,110,50,.35)", random() * w, 44 + random() * 50, 0.7, 0.7);
      // The square in the sand, its gate and sign, the towel exactly in the middle.
      c.strokeStyle = "#8f6f3c";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(62, 80);
      for (const [x, y] of [
        [36, 80],
        [48, 52],
        [102, 52],
        [114, 80],
        [88, 80],
      ] as const)
        c.lineTo(x, y);
      c.stroke();
      fill(c, "#fff", 61, 72, 2, 10);
      fill(c, "#fff", 87, 72, 2, 10);
      fill(c, "#c62828", 62, 61, 26, 10);
      fill(c, "#fff", 62, 64.5, 26, 3);
      fill(c, "#8a5a2a", 105, 66, 1.5, 14);
      fill(c, "#fff", 96, 60, 20, 9);
      write(c, "PRIVATE", 106, 64.5, 4, "#a11", "center", "bold sans-serif", 18);
      fill(c, "rgba(255,255,255,.92)", 0, h - 15, w, 15);
      write(
        c,
        text.replace("\n", " "),
        w / 2,
        h - 7.5,
        8,
        "#1d3f9e",
        "center",
        "italic serif",
        142,
      );
    },
    { at: [0, 0.0012, 0], rx: flat },
  );
}

/** A newspaper folded once, lying: masthead and headline on top. */
function newspaper(b: Build, text: string): void {
  const [name = "", when = "", news = ""] = text.split("\n");
  for (let i = 0; i < 4; i++)
    soft(b.of("paper"), [(i % 2) * 0.003, i * 0.0028, 0], 0.3, 0.0022, 0.22, 0.004, 0.0006);
  label(
    b,
    0.29,
    0.212,
    (c, random, w, h) => {
      fill(c, "#e6e0cd", 0, 0, w, h);
      write(c, name, w / 2, 20, 25, "#111", "center", "bold serif", w - 14);
      fill(c, "#111", 7, 35, w - 14, 1);
      write(c, when, w / 2, 42, 7, "#333", "center", "italic serif");
      fill(c, "#111", 7, 48, w - 14, 0.6);
      write(c, news, w / 2, 67, 24, "#111", "center", "bold sans-serif", w - 14);
      fill(c, "#a9a596", 10, 84, 128, 76);
      toastMark(c, 48, 94, 56, "#4a4a44");
      for (let x = 146; x < w - 60; x += 70)
        for (let y = 86; y < h - 8; y += 6) fill(c, "#77746a", x, y, 40 + random() * 24, 2.2);
      for (let y = 168; y < h - 8; y += 6) fill(c, "#77746a", 10, y, 90 + random() * 36, 2.2);
    },
    { at: [0, 0.0114, 0], rx: flat },
  );
}

export const CURIOS: Makers = {
  visitorbadge: thing(["badge"], (b, { text }) =>
    pass(b, text ?? "HYPERLOAF GMBH\nVISITOR / BAKER\nvalid from: today", false),
  ),
  robotbadge: thing(["badge"], (b, { text }) => pass(b, text ?? "ROBOT\nvalid: winter", true)),
  businesscard: thing(["business card"], (b, { text }) =>
    businessCard(
      b,
      text ?? "R. RYE\nRoot Cause Analyst\nYour lokal detective\nSatisfaction billed",
    ),
  ),
  passport: thing(["passport"], (b, { text }) =>
    passport(b, text ?? "PASSPORT\nName: loaf-operator\nPlace of birth: LOAF-SYTEM"),
  ),
  holidayphoto: thing(["photo"], (b, { text }) =>
    photo(b, text ?? "wish you were\n(authorised to be) here"),
  ),
  newspaper: thing(["newspaper"], (b, { text }) =>
    newspaper(b, text ?? "THE DAILY CRUMB\nyesterday's edition\nCERTIFICATES: ALL FINE"),
  ),
};
