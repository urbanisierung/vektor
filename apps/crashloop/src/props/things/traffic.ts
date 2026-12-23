/** From the traffic jam: a parcel nobody keeps and a clock full of reminders. */
import type { V3 } from "@vektor/shell";
import { between } from "../random";
import type { Build } from "../shapes";
import type { Random } from "../types";
import {
  ball,
  curve,
  cyl,
  dot,
  fill,
  label,
  loft,
  posed,
  soft,
  thing,
  tint,
  turned,
  write,
} from "./kit";
import { card, flat } from "./props-kit";
import type { Makers } from "./types";

/** RETURN TO QUEUE, stamp upon stamp. */
function stamps(
  c: OffscreenCanvasRenderingContext2D,
  random: Random,
  w: number,
  h: number,
  n: number,
): void {
  for (let i = 0; i < n; i++) {
    c.save();
    c.translate(between(random, 0.1, 0.9) * w, between(random, 0.1, 0.9) * h);
    c.rotate(between(random, -0.6, 0.6));
    const ink = i % 4 === 3 ? "rgba(30,50,130,.7)" : "rgba(175,28,22,.72)";
    c.strokeStyle = ink;
    c.lineWidth = 1.4;
    c.strokeRect(-33, -8, 66, 16);
    write(c, "RETURN TO QUEUE", 0, 0.5, 7.5, ink, "center", "bold sans-serif", 62);
    c.restore();
  }
}

function freeParcel(b: Build, random: Random): void {
  soft(b.of("cardboard"), [0, 0, 0], 0.19, 0.1, 0.14, 0.006, 0.003);
  soft(b.of("tape"), [0, 0.0998, 0], 0.035, 0.0012, 0.142, 0.001, 0.0003);
  for (const [width, height, pose, count] of [
    [0.18, 0.09, { at: [0, 0.05, 0.0704] as V3 }, 16],
    [0.13, 0.09, { at: [0.0954, 0.05, 0] as V3, ry: Math.PI / 2 }, 9],
    [0.18, 0.13, { at: [0, 0.1015, 0] as V3, rx: flat }, 20],
  ] as const)
    label(
      b,
      width,
      height,
      (c, _r, w, h) => {
        fill(c, "#a9825a", 0, 0, w, h);
        stamps(c, random, w, h, count);
      },
      { ...pose, finish: "cardboard" },
    );
  label(
    b,
    0.1,
    0.052,
    (c, _r, w, h) => {
      fill(c, "#f3f0e6", 0, 0, w, h);
      write(c, "HYPERLOAF POST", 5, 8, 6, "#222", "left");
      write(c, "Amount:", 5, 25, 8, "#444", "left", "sans-serif");
      write(c, "free", w - 6, 27, 20, "#111", "right", "bold monospace", 56);
      for (let x = 5; x < w - 5; x += 2 + random() * 3)
        fill(c, "#111", x, 39, 0.8 + random() * 1.4, 9);
      stamps(c, random, w, h, 2);
    },
    { at: [-0.022, 0.0515, 0.071] },
  );
}

/** A cuckoo at `at`, looking along +Z. */
function cuckoo(b: Build, at: V3, turn: number): void {
  const [x, y, z] = at;
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const to = (dx: number, dy: number, dz: number): V3 => [
    x + dx * c + dz * s,
    y + dy,
    z + dz * c - dx * s,
  ];
  tint(b, "#c9772e", (m) => {
    posed(m, { at, ry: turn }, (g) => ball(g, [0, 0, 0], 0.017, 0.017, 0.024, 10));
    ball(m, to(0, 0.016, 0.017), 0.013, 0.013, 0.013, 10);
    m.pipe([to(0, 0.002, -0.018), to(0, 0.016, -0.038)], 0.005, 6);
  });
  b.of("brass").pipe([to(0, 0.015, 0.028), to(0, 0.011, 0.046)], 0.0032, 6);
  for (const dx of [-0.007, 0.007])
    ball(b.of("blackPlastic"), to(dx, 0.02, 0.027), 0.0028, 0.0028, 0.0028, 6);
}

/** One door, eleven cuckoos, none of them back inside. */
function cuckooClock(b: Build): void {
  const wood = b.of("darkWood");
  soft(wood, [0, 0.22, 0.05], 0.24, 0.24, 0.1, 0.006, 0.003);
  // Two roof boards and the gable under them.
  wood.prism(
    [
      [-0.12, 0],
      [0.12, 0],
      [0, 0.085],
    ],
    [0, 0.46, 0.05],
    [1, 0, 0],
    [0, 1, 0],
    0.05,
  );
  for (const side of [-1, 1])
    posed(b.of("oak"), { at: [side * 0.075, 0.515, 0.062], rz: -side * 0.62 }, (m) =>
      m.box([0, 0, 0], [0.105, 0.012, 0.072], 0.004),
    );
  label(
    b,
    0.13,
    0.13,
    (c, _r, w) => {
      const m = w / 2;
      dot(c, "#e9d9b0", m, m, m);
      for (let i = 1; i <= 12; i++)
        write(
          c,
          `${i}`,
          m + Math.sin((i / 6) * Math.PI) * 50,
          m - Math.cos((i / 6) * Math.PI) * 50,
          13,
          "#3a2210",
          "center",
          "bold serif",
        );
      c.strokeStyle = "#3a2210";
      c.lineCap = "round";
      for (const [a, len, thick] of [
        [2.2, 30, 6],
        [0.1, 45, 3.5],
      ] as const) {
        c.lineWidth = thick;
        c.beginPath();
        c.moveTo(m, m);
        c.lineTo(m + Math.sin(a) * len, m - Math.cos(a) * len);
        c.stroke();
      }
      write(c, "every minute", m, m + 22, 8, "#8c1c14", "center", "italic serif");
    },
    { at: [0, 0.31, 0.102], round: true },
  );
  // The door, swung open, and what is behind it.
  b.of("blackPlastic").box([0, 0.425, 0.101], [0.032, 0.035, 0.001]);
  posed(b.of("oak"), { at: [-0.052, 0.425, 0.12], ry: -0.9 }, (m) =>
    m.box([0, 0, 0], [0.03, 0.035, 0.004], 0.002),
  );
  // They queue along the sill, the roof and every ledge.
  soft(b.of("oak"), [0, 0.375, 0.13], 0.19, 0.012, 0.07, 0.004, 0.002);
  soft(b.of("oak"), [0, 0.21, 0.13], 0.28, 0.014, 0.075, 0.004, 0.002);
  const perches: [number, number, number, number][] = [
    [0, 0.404, 0.15, 0],
    [-0.062, 0.404, 0.142, -0.4],
    [0.062, 0.404, 0.142, 0.4],
    [-0.11, 0.242, 0.14, -0.5],
    [-0.055, 0.242, 0.148, 0.2],
    [0, 0.242, 0.146, -0.1],
    [0.055, 0.242, 0.148, -0.3],
    [0.11, 0.242, 0.14, 0.5],
    [-0.09, 0.551, 0.1, -0.7],
    [0.004, 0.592, 0.1, 0.2],
    [0.098, 0.546, 0.1, 0.8],
  ];
  for (const [x, y, z, turn] of perches) cuckoo(b, [x, y, z], turn);
  // Pendulum, chains and the two pine cones.
  wood.pipe(
    [
      [0, 0.22, 0.05],
      [0.02, 0.09, 0.05],
    ],
    0.004,
    6,
  );
  posed(b.of("brass"), { at: [0.022, 0.075, 0.05], rx: Math.PI / 2 }, (m) =>
    cyl(m, [0, -0.005, 0], 0.03, 0.01, 24),
  );
  for (const [x, low] of [
    [-0.07, 0.03],
    [0.075, 0.09],
  ] as const) {
    b.of("brass").pipe(
      [
        [x, 0.22, 0.07],
        [x, low + 0.07, 0.07],
      ],
      0.0018,
      5,
    );
    turned(
      b.of("darkWood"),
      [x, low, 0.07],
      [
        [0, 0],
        [0.012, 0.016],
        [0.03, 0.02],
        [0.055, 0.013],
        [0.072, 0],
      ],
      9,
    );
  }
  card(b, 0.11, 0.03, "REMINDER", {
    at: [0, 0.245, 0.169],
    color: "#f7e16d",
    finish: "yellowPaper",
  });
}

export const TRAFFIC_THINGS: Makers = {
  freeparcel: thing(["free parcel", "small parcel"], (b, { random }) => freeParcel(b, random)),
  cuckooclock: thing(["cuckoo clock", "cuckoo", "cuckoos"], cuckooClock, { hangs: true }),
};
