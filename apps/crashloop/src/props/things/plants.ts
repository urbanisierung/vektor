/** Plants, alive and otherwise. */
import type { Mesher, V3 } from "@vektor/shell";
import type { Finish } from "../finish";
import { Build } from "../shapes";
import type { Random } from "../types";
import { between } from "../random";
import { ball, curve, done, drawing, mover, soft, turned, write, TAU } from "./kit";
import { patch } from "../shapes";
import type { Makers } from "./types";

/** A terracotta pot with a rim and soil, `r` wide at the top. */
function pot(b: Build, r: number, h: number, finish: Finish = "terracotta"): void {
  turned(
    b.of(finish),
    [0, 0, 0],
    [
      [0, 0],
      [0, r * 0.7],
      [h * 0.8, r * 0.95],
      [h * 0.8, r * 1.07],
      [h, r * 1.09],
      [h, r * 0.93],
      [h * 0.85, r * 0.9],
    ],
    28,
  );
  turned(
    b.of("soil"),
    [0, 0, 0],
    [
      [h * 0.86, r * 0.91],
      [h * 0.9, r * 0.5],
      [h * 0.92, 0],
    ],
    20,
  );
}

interface Leaf {
  from: V3;
  yaw: number;
  /** How far the tip hangs, radians. */
  droop: number;
  length: number;
  width: number;
  /** Depth of the cuts from the edge, 0 for a whole leaf. */
  split?: number;
  steps?: number;
}

/** A blade from `from`, folded along its middle rib, seen from both sides. */
function leaf(m: Mesher, { from, yaw, droop, length, width, split = 0, steps = 10 }: Leaf): void {
  const move = mover({ at: from, ry: yaw });
  const rows = Array.from({ length: steps + 1 }, (_v, i) => {
    const t = i / steps;
    const angle = droop * t;
    const z = length * t * Math.cos(angle * 0.7);
    const y = -length * t * Math.sin(angle * 0.7);
    let w = (width / 2) * Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.12));
    if (split && i % 3 === 2 && i < steps - 1) w *= 1 - split;
    return [-1, -0.5, 0, 0.5, 1].map((s): V3 =>
      move([s * w, y + Math.abs(s) * w * 0.25, z + (s === 0 ? 0 : Math.abs(s) * 0.008)]),
    );
  });
  m.grid(rows);
  m.grid(rows.map((r) => r.map((p): V3 => [p[0], p[1] - 0.0007, p[2]]).toReversed()));
}

/** A label on a stick, stuck into the soil. */
function tag(b: Build, text: string, at: V3): void {
  soft(b.of("oak"), [at[0], at[1], at[2] - 0.003], 0.006, 0.07, 0.003, 0.001, 0.001);
  soft(
    b.of("whitePlastic"),
    [at[0], at[1] + 0.055, at[2] - 0.001],
    0.074,
    0.028,
    0.003,
    0.002,
    0.001,
  );
  b.sheets.push({
    mesh: patch(1, 1, (s, t) => [
      at[0] + (s - 0.5) * 0.07,
      at[1] + 0.081 - t * 0.024,
      at[2] + 0.0009,
    ]),
    finish: "whitePlastic",
    drawing: drawing(0.07, 0.024, (c, _r, w, h) =>
      write(c, text, w / 2, h / 2, 13, "#1c3d1c", "center", "italic serif", w - 6),
    ),
  });
}

function monstera(b: Build, random: Random, name: string): void {
  pot(b, 0.14, 0.24);
  for (let i = 0; i < 11; i++) {
    const yaw = i * 2.4 + random() * 0.4;
    const high = 0.36 + (i / 11) * 0.38 + random() * 0.08;
    const out = between(random, 0.07, 0.19) * (1 - i / 22);
    const top: V3 = [Math.sin(yaw) * out, high, Math.cos(yaw) * out];
    b.of("leaf").pipe(
      curve(
        [
          [Math.sin(yaw) * 0.025, 0.21, Math.cos(yaw) * 0.025],
          [top[0] * 0.4, high * 0.75, top[2] * 0.4],
          top,
        ],
        5,
      ),
      0.004,
      6,
    );
    leaf(b.of("leaf"), {
      from: top,
      yaw,
      droop: between(random, 0.35, 0.9),
      length: between(random, 0.16, 0.24),
      width: between(random, 0.15, 0.2),
      split: i > 2 ? 0.55 : 0,
      steps: 14,
    });
  }
  tag(b, name, [0.05, 0.215, 0.115]);
}

function dead(b: Build, random: Random): void {
  pot(b, 0.09, 0.15);
  for (let i = 0; i < 7; i++) {
    const yaw = i * 2.2;
    const out = between(random, 0.07, 0.14);
    const tip: V3 = [Math.sin(yaw) * out, between(random, 0.15, 0.27), Math.cos(yaw) * out];
    b.of("dryLeaf").pipe(
      curve([[0, 0.135, 0], [tip[0] * 0.4, tip[1] + 0.08, tip[2] * 0.4], tip], 6),
      0.0028,
      5,
    );
    leaf(b.of("dryLeaf"), {
      from: tip,
      yaw,
      droop: 2,
      length: 0.07,
      width: 0.032,
      split: 0.3,
      steps: 7,
    });
  }
  // Two that gave up.
  for (const [x, z, yaw] of [
    [0.12, 0.05, 1],
    [-0.1, 0.1, -2],
  ] as const)
    leaf(b.of("dryLeaf"), { from: [x, 0.008, z], yaw, droop: 0.05, length: 0.06, width: 0.03 });
}

export const PLANTS: Makers = {
  plant: {
    words: ["plant", "monstera", "office plant", "potted plant"],
    sample: { text: "Monsterra Form" },
    make: ({ random, text }) => {
      const b = new Build();
      monstera(b, random, text ?? "Monty");
      return done(b);
    },
  },
  deadplant: {
    words: ["dead plant", "dried plant", "wilted plant"],
    make: ({ random }) => {
      const b = new Build();
      dead(b, random);
      return done(b);
    },
  },
  cactus: {
    words: ["cactus", "succulent"],
    make: ({ random }) => {
      const b = new Build();
      pot(b, 0.055, 0.085);
      const stem = (x: number, y: number, r: number, h: number): void => {
        const ribs = 10;
        b.of("leaf").grid(
          Array.from({ length: 12 }, (_v, j) => {
            const t = j / 11;
            const w = r * (t > 0.75 ? Math.sqrt(Math.max(0, 1 - ((t - 0.75) / 0.25) ** 2)) : 1);
            return Array.from({ length: ribs * 2 }, (_k, k): V3 => {
              const a = (k / ribs / 2) * TAU;
              const d = w * (k % 2 ? 0.82 : 1);
              return [x + Math.sin(a) * d, y + t * h, Math.cos(a) * d];
            });
          }),
          true,
        );
        for (let i = 0; i < 45; i++) {
          const [a, t] = [(Math.floor(random() * ribs) / ribs) * TAU, random() * 0.75];
          const p: V3 = [x + Math.sin(a) * r, y + t * h, Math.cos(a) * r];
          b.of("paper").pipe(
            [p, [p[0] + Math.sin(a) * 0.008, p[1] + 0.003, p[2] + Math.cos(a) * 0.008]],
            0.0004,
            3,
          );
        }
      };
      stem(0, 0.075, 0.028, 0.13);
      stem(0.038, 0.12, 0.012, 0.05);
      ball(b.of("orangeFelt"), [0, 0.205, 0], 0.009, 0.007);
      return done(b);
    },
  },
  fern: {
    words: ["fern"],
    make: ({ random }) => {
      const b = new Build();
      pot(b, 0.09, 0.15, "whiteCeramic");
      for (let i = 0; i < 22; i++)
        leaf(b.of("leaf"), {
          from: [0, 0.14 + random() * 0.08, 0],
          yaw: i * 2.4,
          droop: between(random, -0.6, 1.4),
          length: between(random, 0.17, 0.26),
          width: 0.055,
          split: 0.7,
          steps: 14,
        });
      return done(b);
    },
  },
  bonsai: {
    words: ["bonsai", "little tree"],
    make: ({ random }) => {
      const b = new Build();
      soft(b.of("blueCeramic"), [0, 0.008, 0], 0.22, 0.05, 0.15, 0.02, 0.006);
      soft(b.of("soil"), [0, 0.045, 0], 0.2, 0.018, 0.13, 0.015);
      for (const x of [-0.08, 0.08])
        soft(b.of("blueCeramic"), [x, 0, 0], 0.03, 0.012, 0.12, 0.006, 0.002);
      const wood = b.of("darkWood");
      wood.pipe(
        curve(
          [
            [0, 0.055, 0],
            [0.03, 0.1, 0.01],
            [-0.01, 0.14, 0],
            [0.02, 0.19, 0],
          ],
          6,
        ),
        0.012,
        8,
      );
      wood.pipe(
        curve(
          [
            [0.02, 0.1, 0.008],
            [0.07, 0.125, 0],
            [0.095, 0.13, 0],
          ],
          5,
        ),
        0.0055,
        6,
      );
      wood.pipe(
        curve(
          [
            [-0.006, 0.135, 0],
            [-0.05, 0.16, 0.01],
            [-0.075, 0.162, 0.01],
          ],
          5,
        ),
        0.005,
        6,
      );
      for (const [x, y, r] of [
        [0.02, 0.2, 0.055],
        [0.095, 0.138, 0.038],
        [-0.078, 0.17, 0.042],
      ] as const)
        for (let i = 0; i < 45; i++) {
          const [a, d] = [random() * TAU, Math.sqrt(random()) * r];
          leaf(b.of("leaf"), {
            from: [x + Math.sin(a) * d, y + (1 - d / r) * 0.02 * random(), Math.cos(a) * d * 0.8],
            yaw: a,
            droop: random() - 0.4,
            length: 0.016,
            width: 0.011,
            steps: 2,
          });
        }
      return done(b);
    },
  },
  plasticplant: {
    words: ["plastic plant", "fake plant", "artificial plant"],
    make: () => {
      const b = new Build();
      pot(b, 0.075, 0.12, "whitePlastic");
      // Too regular to be true.
      for (let ring = 0; ring < 3; ring++)
        for (let i = 0; i < 8; i++)
          leaf(b.of("leaf"), {
            from: [0, 0.105 + ring * 0.035, 0],
            yaw: (i / 8) * TAU + ring * 0.39,
            droop: 0.1 - ring * 0.55,
            length: 0.14 - ring * 0.022,
            width: 0.05,
          });
      return done(b);
    },
  },
};
