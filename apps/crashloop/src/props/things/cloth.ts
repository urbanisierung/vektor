/** Cloth and felt that is spread over something: sheet, towel, scarf, hat, mat and cover. */
import type { Build } from "../shapes";
import { curve, cyl, dot, fill, posed, soft, thing, tint, turned, write, TAU } from "./kit";
import { along, card, drape, lerp } from "./props-kit";
import type { Makers } from "./types";

function ghost(b: Build, text: string): void {
  drape(b, {
    at: (s, t) => {
      // t from the crown to the floor, s once around from the back.
      const a = (s - 0.5) * TAU;
      const r = along(t, [
        [0, 0.004],
        [0.07, 0.13],
        [0.17, 0.17],
        [0.35, 0.2],
        [1, 0.29],
      ]);
      const folds = 1 + Math.sin(a * 9) * 0.11 * t + Math.sin(a * 4 + 1) * 0.06 * t;
      const hem = t * t * t * (Math.sin(a * 6) * 0.03 + 0.015);
      const y = along(t, [
        [0, 1.6],
        [0.07, 1.56],
        [0.17, 1.46],
        [1, 0.03],
      ]);
      return [Math.sin(a) * r * folds, y + hem, Math.cos(a) * r * folds * 0.8];
    },
    color: "#e9e7df",
    width: 1.5,
    height: 1.6,
    columns: 46,
    rows: 24,
    paint: (c, _r, w, h) => {
      for (const side of [-1, 1])
        dot(c, "#0a0a0c", w / 2 + side * 62, h * 0.2, 34, 48, side * 0.12);
      write(
        c,
        text || "DESIRED STATE",
        w / 2,
        h * 0.45,
        62,
        "#3b3f4a",
        "center",
        "bold serif",
        440,
      );
    },
  });
}

/** Folded once over a rail at the top and hung flat against whatever is behind. */
function beachTowel(b: Build, name: string): void {
  const [w, top] = [0.46, 0.72];
  drape(b, {
    at: (s, t) => {
      const wave = Math.sin(s * 9) * 0.003 * t;
      return [(s - 0.5) * w, top * (1 - t), 0.028 + wave];
    },
    color: "#f2ead7",
    width: w,
    height: top,
    paint: (c, _r, cw, ch) => {
      for (const [y, color] of [
        [0.08, "#1d6fb8"],
        [0.17, "#e8702a"],
        [0.78, "#e8702a"],
        [0.87, "#1d6fb8"],
      ] as const)
        fill(c, color, 0, ch * y, cw, ch * 0.06);
      fill(c, "#fff", cw / 2 - 170, ch * 0.34, 340, 170);
      c.strokeStyle = "#c62828";
      c.lineWidth = 3;
      c.strokeRect(cw / 2 - 160, ch * 0.34 + 10, 320, 150);
      write(c, name, cw / 2, ch * 0.34 + 88, 100, "#c62828", "center", "bold serif", 290);
    },
  });
  // The fold over the edge, and the fringe.
  drape(b, {
    at: (s, t) => {
      const a = (1 - t) * Math.PI;
      return [(s - 0.5) * w, top + Math.sin(a) * 0.016, 0.014 - Math.cos(a) * 0.014];
    },
    color: "#f2ead7",
    width: w,
    height: 0.05,
    rows: 8,
  });
  for (let i = 0; i < 30; i++) {
    const x = -w / 2 + 0.008 + (i / 29) * (w - 0.016);
    b.of("whitePlastic").pipe(
      [
        [x, 0.004, 0.028],
        [x + Math.sin(i * 7) * 0.006, -0.035, 0.028],
      ],
      0.0018,
      4,
    );
  }
}

function longScarf(b: Build): void {
  const rows = ["#1d3f9e", "#1b1c20", "#b3231b", "#1b1c20", "#19713a", "#e9e4d4"];
  const stripes = (c: OffscreenCanvasRenderingContext2D, w: number, h: number): void => {
    // One row per minute, a dark one for every audit.
    for (let i = 0; i < 190; i++)
      fill(c, rows[(i * 7 + (i >> 3)) % 6]!, 0, (i / 190) * h, w, h / 190 + 0.5);
    for (let y = 2; y < h; y += 5) fill(c, "rgba(255,255,255,.08)", 0, y, w, 1.5);
  };
  // Lies in loose loops; the upper turns rest on the lower ones.
  const path = curve(
    [
      [-0.3, 0, 0.1],
      [-0.05, 0, 0.13],
      [0.25, 0, 0.08],
      [0.28, 0, -0.08],
      [0.05, 0.004, -0.11],
      [-0.2, 0.008, -0.05],
      [-0.18, 0.012, 0.05],
      [0.03, 0.016, 0.04],
      [0.18, 0.02, -0.02],
      [0.36, 0, 0.14],
    ],
    12,
  );
  drape(b, {
    at: (s, t) => {
      // Normals are taken a little past both ends.
      const i = Math.max(0, Math.min(path.length - 2, Math.floor(t * (path.length - 1))));
      const k = t * (path.length - 1) - i;
      const [p, q] = [path[i]!, path[i + 1]!];
      const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
      const d = Math.hypot(dx, dz) || 1;
      const off = (s - 0.5) * 0.085;
      return [
        lerp(p[0], q[0], k) + (dz / d) * off,
        lerp(p[1], q[1], k) + 0.008 + Math.sin(s * 14) * 0.0025,
        lerp(p[2], q[2], k) - (dx / d) * off,
      ];
    },
    color: "#1d3f9e",
    width: 0.085,
    height: 2,
    columns: 8,
    rows: 110,
    paint: (c, _r, w, h) => stripes(c, w, h),
  });
  for (const [end, dir] of [
    [path[0]!, -1],
    [path.at(-1)!, 1],
  ] as const)
    for (let i = 0; i < 9; i++) {
      const z = end[2] - 0.038 + i * 0.0095;
      tint(b, rows[i % 5]!, (m) =>
        m.pipe(
          [
            [end[0], end[1] + 0.007, z],
            [end[0] + dir * 0.045, 0.002, z + Math.sin(i * 3) * 0.008],
          ],
          0.0022,
          4,
        ),
      );
    }
}

function wetHat(b: Build): void {
  const felt = b.of("fabric");
  turned(
    felt,
    [0, 0, 0],
    [
      [0, 0.094],
      [0.004, 0.155],
      [0.012, 0.162],
      [0.016, 0.15],
      [0.012, 0.096],
      [0.03, 0.092],
      [0.085, 0.084],
      [0.108, 0.072],
      [0.112, 0.045],
      [0.096, 0.018],
      [0.098, 0],
    ],
    40,
  );
  turned(
    b.of("blackPlastic"),
    [0, 0, 0],
    [
      [0.018, 0.0945],
      [0.044, 0.0915],
    ],
    40,
  );
  // Drops on the brim and the puddle they made.
  for (let i = 0; i < 16; i++) {
    const [a, r] = [i * 2.4, 0.11 + (i % 4) * 0.012];
    posed(b.of("glass"), { at: [Math.sin(a) * r, 0.015, Math.cos(a) * r] }, (m) =>
      cyl(m, [0, 0, 0], 0.004 + (i % 3) * 0.0015, 0.004, 8),
    );
  }
  posed(b.of("screenGlass"), { at: [0.13, 0, 0.09] }, (m) => cyl(m, [0, 0, 0], 0.05, 0.001, 24));
}

function doormat(b: Build, text: string): void {
  soft(b.of("blackPlastic"), [0, 0, 0], 0.72, 0.012, 0.46, 0.02, 0.004);
  const [first = "", second = ""] = text.split("\n");
  card(b, 0.66, 0.4, "", { rx: -Math.PI / 2, at: [0, 0.0124, 0], finish: "cardboard" });
  const sheet = b.sheets.at(-1)!;
  sheet.drawing = {
    ...sheet.drawing,
    density: 1.2,
    paint: (c, random) => {
      fill(c, "#8a6233", 0, 0, 660, 400);
      for (let i = 0; i < 9000; i++)
        fill(c, i % 2 ? "#a77c43" : "#5e3f1d", random() * 660, random() * 400, 2, 6);
      c.strokeStyle = "#24170a";
      c.lineWidth = 9;
      c.strokeRect(22, 22, 616, 356);
      write(c, first, 330, 160, 70, "#1d1207", "center", "bold sans-serif", 560);
      write(c, second, 330, 265, 42, "#1d1207", "center", "italic serif", 560);
    },
  };
}

/** A crocheted cover draped over the top of a small server, with a hole for button and light. */
function doily(b: Build): void {
  const [w, h, d] = [0.44, 0.09, 0.4];
  soft(b.of("darkSteel"), [0, 0, 0], w, h, d, 0.008, 0.003);
  for (let i = 0; i < 6; i++)
    b.of("blackPlastic").box([-0.16 + i * 0.04, 0.035, d / 2], [0.012, 0.024, 0.002]);
  b.of("greenLight").box([0.17, 0.045, d / 2 + 0.001], [0.004, 0.004, 0.001]);
  b.of("steel").box([0.13, 0.045, d / 2 + 0.001], [0.01, 0.01, 0.002], 0.001);
  const [across, hang] = [0.56, 0.06];
  drape(b, {
    at: (s, t) => {
      const [u, v] = [(s - 0.5) * across, (t - 0.5) * (d + hang * 2)];
      const [ox, oz] = [Math.max(0, Math.abs(u) - w / 2), Math.max(0, Math.abs(v) - d / 2)];
      const out = Math.max(ox, oz);
      const x = Math.sign(u) * Math.min(Math.abs(u), w / 2 + 0.003 + ox * 0.15);
      const z = Math.sign(v) * Math.min(Math.abs(v), d / 2 + 0.003 + oz * 0.15);
      return [x, h + 0.003 - out, z];
    },
    color: "#f1ead8",
    width: across,
    height: d + hang * 2,
    columns: 40,
    rows: 36,
    paint: (c, _r, cw, ch) => {
      // Rosettes of holes, a scalloped border and the two cut-outs.
      const hole = "#2a2c30";
      for (let y = 45; y < ch - 30; y += 62)
        for (let x = 45; x < cw - 30; x += 62) {
          for (let i = 0; i < 8; i++)
            dot(c, hole, x + Math.cos((i / 8) * TAU) * 17, y + Math.sin((i / 8) * TAU) * 17, 4.5);
          dot(c, hole, x, y, 6);
          dot(c, hole, x + 31, y + 31, 3.5);
        }
      for (let x = 10; x < cw; x += 24) for (const y of [10, ch - 10]) dot(c, hole, x, y, 7);
      for (let y = 10; y < ch; y += 24) for (const x of [10, cw - 10]) dot(c, hole, x, y, 7);
      // Cut out for the power button and the light, hemmed.
      for (const [x, r] of [
        [410, 17],
        [453, 9],
      ] as const) {
        dot(c, "#d8cfb8", x, ch - 16, r + 5);
        dot(c, "#101114", x, ch - 16, r);
      }
    },
  });
}

export const CLOTH: Makers = {
  ghost: thing(["ghost sheet"], (b, { text }) => ghost(b, text ?? "")),
  beachtowel: thing(["towel"], (b, { text }) => beachTowel(b, text ?? "KEVIN"), { hangs: true }),
  longscarf: thing(["scarf"], longScarf),
  wethat: thing(["hat"], wetHat),
  doormat: thing(["doormat"], (b, { text }) =>
    doormat(b, text ?? "WIPE YOUR FEET\n(kubectl does not count)"),
  ),
  doily: thing(["doily"], doily),
};
