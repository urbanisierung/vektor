/** Food of the office kitchen, or what is left of it. */
import type { Mesher, V3 } from "@vektor/shell";
import { Build } from "../shapes";
import type { Random } from "../types";
import { done, dot, fill, label, posed, speckle, tint, write, type Paint, TAU } from "./kit";
import type { Makers } from "./types";

const flat = -Math.PI / 2;

/** A ring of dough with icing that runs down unevenly. */
function donut(
  b: Build,
  at: V3,
  icing: string,
  random: Random,
  sprinkles: boolean,
  segments = 28,
): void {
  const [R, r] = [0.029, 0.0165];
  const tube = (m: Mesher, from: number, to: (a: number) => number, grow: number, n: number) => {
    const rows = Array.from({ length: n + 1 }, (_, j) =>
      Array.from({ length: segments }, (_k, k): V3 => {
        const a = (k / segments) * TAU;
        // Angle around the dough: 0 outwards, a quarter turn is up.
        const t = from + (j / n) * (to(a) - from);
        const w = R + Math.cos(t) * (r + grow);
        return [
          at[0] + Math.sin(a) * w,
          at[1] + r * 0.8 + Math.sin(t) * (r + grow) * 0.8,
          at[2] + Math.cos(a) * w,
        ];
      }),
    );
    m.grid(rows, true);
  };
  tube(b.of("dough"), -Math.PI, () => Math.PI, 0, 10);
  const phase = random() * TAU;
  const wave = (a: number): number => Math.sin(a * 5 + phase) * 0.22 + Math.sin(a * 3) * 0.12;
  tint(
    b,
    icing,
    (m) => {
      const n = 6;
      const rows = Array.from({ length: n + 1 }, (_, j) =>
        Array.from({ length: segments }, (_k, k): V3 => {
          const a = (k / segments) * TAU;
          // Drips on the outside only: a wavy edge inside the hole reads as a broken mesh.
          const [t0, t1] = [0.35 + wave(a), Math.PI - 0.1 - wave(a + 1) * 0.15];
          const t = t0 + (j / n) * (t1 - t0);
          const w = R + Math.cos(t) * (r + 0.0012);
          return [
            at[0] + Math.sin(a) * w,
            at[1] + r * 0.8 + Math.sin(t) * (r + 0.0012) * 0.8,
            at[2] + Math.cos(a) * w,
          ];
        }),
      );
      m.grid(rows, true);
    },
    "pinkIcing",
  );
  if (!sprinkles) return;
  for (const color of ["#f7e733", "#38b6ff", "#fff", "#58d65d"])
    tint(b, color, (m) => {
      for (let i = 0; i < 7; i++) {
        const [a, t] = [random() * TAU, 0.8 + random() * 1.5];
        // Both ends on the icing, so that it lies on the slope and does not float.
        const on = (a2: number, t2: number): V3 => {
          const w = R + Math.cos(t2) * (r + 0.0017);
          return [
            at[0] + Math.sin(a2) * w,
            at[1] + r * 0.8 + Math.sin(t2) * (r + 0.0017) * 0.8,
            at[2] + Math.cos(a2) * w,
          ];
        };
        const turn = random() * TAU;
        const p = on(a, t);
        const q = on(a + (Math.cos(turn) * 0.006) / R, t + (Math.sin(turn) * 0.006) / r);
        m.pipe([p, q], 0.0009, 3);
      }
    });
}

const inside: Paint = (c, random, w, h) => {
  fill(c, "#e9e2cf", 0, 0, w, h);
  // Where six donuts sat: grease, smears, crumbs, and the one that is left.
  for (let i = 0; i < 6; i++) {
    const [x, y] = [w * (0.2 + 0.3 * (i % 3)), h * (0.28 + 0.44 * Math.floor(i / 3))];
    for (let k = 0; k < 40; k++) {
      const a = random() * TAU;
      const d = 24 + random() * 14;
      dot(c, "rgba(176,128,40,.09)", x + Math.cos(a) * d, y + Math.sin(a) * d, 5 + random() * 6);
    }
    if (i === 1) dot(c, "rgba(214,84,128,.65)", x + 20, y - 14, 9, 4, 0.7);
    if (i === 3) dot(c, "rgba(92,48,20,.6)", x - 8, y + 26, 12, 3, -0.4);
    speckle(c, random, w, h, 12, "#a87a38", 1.3);
  }
  // Around the crumb, as the police do it. The crumb lies right of the middle, towards the front.
  c.strokeStyle = "#5c6fb0";
  c.lineWidth = 2.4;
  c.setLineDash([9, 3]);
  c.beginPath();
  c.ellipse(w / 2 + 42, h / 2 + 31, 17, 13, 0.3, 0, TAU);
  c.stroke();
  c.setLineDash([]);
};

const lidPrint: Paint = (c, _r, w, h) => {
  fill(c, "#f4a7bb", 0, 0, w, h);
  c.strokeStyle = "#7a1f46";
  c.lineWidth = 3;
  c.strokeRect(8, 8, w - 16, h - 16);
  write(c, "DOUGHNUT ENVY US", w / 2, h * 0.34, 34, "#7a1f46", "center", "bold serif", w - 36);
  write(c, "6 pieces of technical debt", w / 2, h * 0.58, 17, "#7a1f46", "center", "italic serif");
  write(c, "best before: the standup", w / 2, h * 0.76, 13, "#7a1f46", "center", "sans-serif");
};

/** A cake box, 30 x 22 cm, its lid standing open at the back. */
function box(b: Build): void {
  const [w, d, h, t] = [0.3, 0.22, 0.055, 0.0025];
  const card = b.of("cardboard");
  card.box([0, t / 2, 0], [w / 2, t / 2, d / 2], 0.0008);
  for (const s of [-1, 1]) {
    card.box([(s * (w - t)) / 2, h / 2, 0], [t / 2, h / 2, d / 2], 0.0008);
    card.box([0, h / 2, (s * (d - t)) / 2], [w / 2 - t, h / 2, t / 2], 0.0008);
  }
  label(b, w - 2 * t, d - 2 * t, inside, { rx: flat, at: [0, t + 0.0004, 0] });
  const lean = -0.28;
  const hinge: V3 = [0, h, -d / 2];
  const along = (up: number, off: number): V3 => [
    0,
    hinge[1] + Math.cos(lean) * up - Math.sin(lean) * off,
    hinge[2] + Math.sin(lean) * up + Math.cos(lean) * off,
  ];
  posed(card, { at: hinge, rx: lean }, (m) => {
    m.box([0, d / 2, 0], [w / 2, d / 2, t / 2], 0.0008);
    m.box([0, d - t / 2, 0.015], [w / 2, t / 2, 0.015], 0.0008);
    for (const s of [-1, 1])
      m.box([(s * (w + t)) / 2, d / 2, 0.012], [t / 2, d / 2 - 0.01, 0.012], 0.0008);
  });
  label(b, w - 0.012, d - 0.012, lidPrint, { rx: lean, at: along(d / 2, t / 2 + 0.0004) });
  b.faces.push(
    {
      name: "lid",
      at: along(d / 2, t / 2 + 0.001),
      u: [1, 0, 0],
      v: [0, Math.cos(lean), Math.sin(lean)],
      width: w - 0.03,
      height: d - 0.03,
    },
    {
      name: "inside",
      at: [0, t + 0.001, 0],
      u: [1, 0, 0],
      v: [0, 0, -1],
      width: w - 0.02,
      height: d - 0.02,
    },
  );
}

export const FOOD: Makers = {
  donutbox: {
    words: ["donut box", "empty donut box", "doughnut box", "box of donuts"],
    make: () => {
      const b = new Build();
      box(b);
      // The one crumb.
      posed(b.of("dough"), { at: [0.042, 0.0058, 0.031], ry: 0.6, rz: 0.4 }, (m) =>
        m.box([0, 0, 0], [0.005, 0.003, 0.004], 0.0022),
      );
      return done(b);
    },
  },
  donutboxfull: {
    words: ["donuts", "full donut box", "doughnuts"],
    make: ({ random }) => {
      const b = new Build();
      box(b);
      const icing = ["#e0517d", "#4a2008", "#f3ead8", "#6fc7d9", "#b4d33a", "#4a2008"];
      icing.forEach((color, i) => {
        const at: V3 = [-0.096 + 0.096 * (i % 3), 0.003, i < 3 ? -0.05 : 0.05];
        donut(b, at, color, random, i % 2 === 0);
      });
      return done(b);
    },
  },
  donut: {
    words: ["donut", "doughnut"],
    make: ({ random }) => {
      const b = new Build();
      donut(b, [0, 0, 0], "#e0517d", random, true, 40);
      return done(b);
    },
  },
};
