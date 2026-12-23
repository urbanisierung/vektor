/** Seats, tables, boards and shelves. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import {
  ball,
  curve,
  cyl,
  dot,
  fill,
  front,
  label,
  loft,
  posed,
  soft,
  thing,
  tint,
  top,
  turned,
  TAU,
} from "./kit";
import type { Makers } from "./types";

/** A framed board on the wall: cork or enamel, its bottom at y 0. */
function board(b: Build, w: number, h: number): void {
  const alu = b.of("aluminium");
  for (const y of [0, h - 0.03]) soft(alu, [0, y, 0.012], w, 0.03, 0.024, 0.006, 0.003);
  for (const s of [-1, 1])
    soft(alu, [(s * (w - 0.03)) / 2, 0.03, 0.012], 0.03, h - 0.06, 0.024, 0.006, 0.003);
  for (const x of [-1, 1])
    for (const y of [0.015, h - 0.015])
      ball(b.of("darkSteel"), [x * (w / 2 - 0.015), y, 0.024], 0.006, 0.006, 0.003, 8);
  b.faces.push(front("board", [0, h / 2, 0.0145], w - 0.07, h - 0.07));
}

export const LOUNGE: Makers = {
  noticeboard: thing(
    ["noticeboard", "notice board", "pinboard", "cork board", "corkboard"],
    (b) => {
      board(b, 1.2, 0.9);
      label(
        b,
        1.16,
        0.86,
        (c, random, w, h) => {
          fill(c, "#a9773f", 0, 0, w, h);
          for (let i = 0; i < 5000; i++)
            dot(
              c,
              ["#8a5a2a", "#c29256", "#77491f", "#b98a50"][i % 4]!,
              random() * w,
              random() * h,
              2 + random() * 4,
            );
          for (let i = 0; i < 90; i++) dot(c, "rgba(40,20,5,.6)", random() * w, random() * h, 1.5);
        },
        { at: [0, 0.45, 0.014], density: 1.2, finish: "cardboard" },
      );
    },
    { hangs: true },
  ),
  whiteboardframe: thing(
    ["whiteboard", "white board", "board"],
    (b) => {
      board(b, 2.4, 1.2);
      soft(b.of("whiteCeramic"), [0, 0.02, 0.007], 2.35, 1.16, 0.012, 0.002, 0.001);
      soft(b.of("aluminium"), [0, 0, 0.055], 1.5, 0.012, 0.08, 0.008, 0.003);
      for (const [x, finish] of [
        [-0.3, "redPlastic"],
        [-0.12, "blackPlastic"],
      ] as const) {
        posed(b.of("whitePlastic"), { at: [x, 0.022, 0.065], rz: -Math.PI / 2 }, (m) =>
          cyl(m, [0, -0.055, 0], 0.01, 0.11, 12),
        );
        posed(b.of(finish), { at: [x + 0.068, 0.022, 0.065], rz: -Math.PI / 2 }, (m) =>
          cyl(m, [0, -0.018, 0], 0.011, 0.036, 12),
        );
      }
      soft(b.of("blueCeramic"), [0.3, 0.024, 0.062], 0.14, 0.03, 0.055, 0.012, 0.005);
      soft(b.of("fabric"), [0.3, 0.012, 0.062], 0.14, 0.012, 0.055, 0.01, 0.002);
    },
    { hangs: true },
  ),
  shelf: thing(["shelf", "bookshelf", "shelves", "rack"], (b) => {
    const oak = b.of("oak");
    for (const s of [-1, 1]) soft(oak, [s * 0.588, 0, 0], 0.024, 1.8, 0.32, 0.003, 0.002);
    soft(b.of("darkWood"), [0, 0.06, -0.153], 1.155, 1.72, 0.008, 0.001, 0.001);
    [0.08, 0.52, 0.96, 1.4].forEach((y, i) => {
      soft(oak, [0, y, 0.002], 1.152, 0.025, 0.31, 0.002, 0.002);
      for (const x of [-0.565, 0.565])
        for (const z of [-0.11, 0.11]) cyl(b.of("steel"), [x, y - 0.007, z], 0.005, 0.007, 8);
      b.faces.push(top(`board-${i}`, [0, y + 0.026, 0.005], 1.12, 0.28));
    });
    soft(oak, [0, 1.775, 0], 1.2, 0.025, 0.32, 0.003, 0.003);
  }),
  coffeetable: thing(["coffee table", "table", "lounge table"], (b) => {
    soft(b.of("oak"), [0, 0.39, 0], 1.0, 0.035, 0.6, 0.1, 0.008);
    soft(b.of("oak"), [0, 0.14, 0], 0.82, 0.018, 0.44, 0.04, 0.004);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        b.of("darkSteel").pipe(
          [
            [x * 0.45, 0, z * 0.25],
            [x * 0.4, 0.4, z * 0.21],
          ],
          0.018,
          10,
        );
    // Rings of a hundred mugs without coasters.
    label(
      b,
      0.9,
      0.5,
      (c, random, w, h) => {
        for (let i = 0; i < 11; i++) {
          c.strokeStyle = `rgba(60,28,6,${0.15 + random() * 0.3})`;
          c.lineWidth = 3 + random() * 3;
          c.beginPath();
          c.arc(
            50 + random() * (w - 100),
            50 + random() * (h - 100),
            38,
            random() * TAU,
            random() * TAU + 9,
          );
          c.stroke();
        }
      },
      { at: [0, 0.4256, 0], rx: -Math.PI / 2, finish: "oak", density: 1.2 },
    );
    b.faces.push(top("top", [0, 0.427, 0], 0.88, 0.5));
  }),
  sidetable: thing(["side table", "sidetable", "small table", "stool"], (b) => {
    turned(
      b.of("oak"),
      [0, 0.52, 0],
      [
        [0, 0],
        [0, 0.23],
        [0.008, 0.24],
        [0.026, 0.24],
        [0.03, 0.232],
        [0.03, 0],
      ],
      36,
    );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      b.of("darkWood").pipe(
        [
          [Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22],
          [Math.sin(a) * 0.12, 0.52, Math.cos(a) * 0.12],
        ],
        0.018,
        10,
      );
    }
    b.faces.push(top("top", [0, 0.551, 0], 0.32, 0.32));
  }),
  brokenchair: thing(["broken chair", "broken office chair", "wobbly chair"], (b) => {
    const black = b.of("blackPlastic");
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      posed(black, { ry: a }, (m) => {
        m.pipe(
          [
            [0, 0.1, 0.02],
            [0, 0.07, 0.31],
          ],
          0.022,
          8,
        );
        if (i === 1) return;
        cyl(m, [0, 0.05, 0.3], 0.01, 0.025, 8);
        m.lathe(
          [
            [-0.025, 0],
            [-0.025, 0.028],
            [0.025, 0.028],
            [0.025, 0],
          ],
          14,
          [0, 0.028, 0.305],
          "x",
        );
      });
    }
    // The stump, wound in tape, with a phone book's worth of hope.
    const stump: V3 = [Math.sin(TAU / 5) * 0.3, 0, Math.cos(TAU / 5) * 0.3];
    for (let i = 0; i < 4; i++)
      posed(
        b.of("tape"),
        { at: [stump[0] * 0.93, 0.074, stump[2] * 0.93], ry: TAU / 5, rz: (i - 1.5) * 0.2 },
        (m) => m.box([0, 0, i * 0.012 - 0.018], [0.027, 0.027, 0.008], 0.008),
      );
    soft(b.of("yellowPaper"), [stump[0], 0, stump[2]], 0.11, 0.055, 0.08, 0.004, 0.002);
    cyl(black, [0, 0.08, 0], 0.045, 0.06, 16);
    cyl(b.of("steel"), [0, 0.14, 0], 0.019, 0.28, 14);
    posed(b.of("redFabric"), { at: [0, 0.42, 0], rz: 0.07 }, (m) =>
      loft(
        m,
        [0, 0, 0],
        [
          [0, 0.2, 0.19, 0.08],
          [0.02, 0.23, 0.22, 0.09],
          [0.055, 0.225, 0.215, 0.09],
          [0.07, 0.17, 0.16, 0.08],
        ],
        5,
      ),
    );
    black.pipe(
      curve(
        [
          [0, 0.43, -0.1],
          [0, 0.44, -0.25],
          [0.02, 0.6, -0.27],
        ],
        6,
      ),
      0.02,
      8,
    );
    posed(b.of("redFabric"), { at: [0.05, 0.56, -0.26], rz: -0.18, rx: -0.12 }, (m) =>
      soft(m, [0, 0, 0], 0.38, 0.42, 0.065, 0.03, 0.02),
    );
    soft(b.of("tape"), [0.09, 0.76, -0.232], 0.2, 0.045, 0.012, 0.004, 0.002);
  }),
  beanbag: thing(["beanbag", "bean bag", "sitzsack"], (b) => {
    const rows = [
      [0, 0.3],
      [0.03, 0.42],
      [0.14, 0.47],
      [0.28, 0.4],
      [0.38, 0.27],
      [0.46, 0.2],
      [0.52, 0.1],
      [0.5, 0],
    ] as const;
    tint(
      b,
      "#c2571a",
      (m) =>
        m.grid(
          rows.map(([y, r], j) =>
            Array.from({ length: 36 }, (_v, i): V3 => {
              const a = (i / 36) * TAU;
              // Six seams, and the dent of the last sitter.
              const d =
                r * (1 - 0.06 * Math.abs(Math.cos(a * 3)) ** 8 + 0.04 * Math.sin(a * 2 + j));
              const dent = y > 0.2 ? 0.1 * Math.max(0, Math.cos(a)) * (y / 0.5) : 0;
              return [Math.sin(a) * d, y - dent, Math.cos(a) * d * 0.92 - (y > 0.3 ? 0.05 : 0)];
            }),
          ),
          true,
        ),
      "fabric",
    );
    ball(b.of("redFabric"), [0, 0.502, -0.05], 0.03, 0.012);
  }),
  coatstand: thing(["coat stand", "coatstand", "coat rack", "hoodie"], (b) => {
    const wood = b.of("darkWood");
    cyl(wood, [0, 0.03, 0], 0.025, 1.7, 14);
    ball(wood, [0, 1.75, 0], 0.035);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      wood.pipe(
        curve(
          [
            [0, 0.25, 0],
            [Math.sin(a) * 0.12, 0.08, Math.cos(a) * 0.12],
            [Math.sin(a) * 0.29, 0.015, Math.cos(a) * 0.29],
          ],
          5,
        ),
        0.018,
        8,
      );
      wood.pipe(
        curve(
          [
            [0, 1.6, 0],
            [Math.sin(a) * 0.12, 1.63, Math.cos(a) * 0.12],
            [Math.sin(a) * 0.16, 1.71, Math.cos(a) * 0.16],
          ],
          5,
        ),
        0.011,
        8,
      );
    }
    // The hoodie that nobody owns.
    loft(
      b.of("fabric"),
      [0.05, 0.85, 0.13],
      [
        [0, 0.19, 0.055, 0.04],
        [0.05, 0.2, 0.07, 0.05],
        [0.5, 0.18, 0.065, 0.05],
        [0.64, 0.22, 0.06, 0.05],
        [0.72, 0.09, 0.04, 0.03, 0, -0.03],
        [0.76, 0.025, 0.02, 0.015, 0, -0.06],
      ],
      4,
    );
    for (const s of [-1, 1])
      b.of("fabric").pipe(
        curve(
          [
            [0.05 + s * 0.18, 1.47, 0.13],
            [0.05 + s * 0.25, 1.22, 0.14],
            [0.05 + s * 0.24, 0.93, 0.15],
          ],
          6,
        ),
        0.045,
        10,
      );
    ball(b.of("fabric"), [0.05, 1.42, 0.06], 0.11, 0.1, 0.05);
    label(
      b,
      0.25,
      0.12,
      (c, _r, w, h) => {
        c.font = `bold 40px monospace`;
        c.fillStyle = "#e8e4da";
        c.textAlign = "center";
        c.fillText("sudo", w / 2, h * 0.42);
        c.fillText("hug me", w / 2, h * 0.82);
      },
      { at: [0.05, 1.2, 0.1975], finish: "fabric" },
    );
  }),
  ladder: thing(["ladder", "step ladder", "stepladder"], (b) => {
    const alu = b.of("aluminium");
    for (const x of [-1, 1]) {
      alu.pipe(
        [
          [x * 0.26, 0.02, 0.33],
          [x * 0.19, 1.45, 0],
        ],
        0.018,
        8,
      );
      alu.pipe(
        [
          [x * 0.26, 0.02, -0.33],
          [x * 0.19, 1.45, 0],
        ],
        0.015,
        8,
      );
      for (const z of [-0.33, 0.33]) cyl(b.of("blackPlastic"), [x * 0.26, 0, z], 0.024, 0.035, 10);
      b.of("steel").pipe(
        [
          [x * 0.235, 0.6, 0.195],
          [x * 0.235, 0.6, -0.195],
        ],
        0.006,
        6,
      );
    }
    for (let i = 1; i <= 4; i++) {
      const t = i / 5.3;
      soft(alu, [0, 0.02 + t * 1.43, 0.33 * (1 - t)], 0.52 - t * 0.14, 0.022, 0.085, 0.006, 0.003);
    }
    soft(b.of("redPlastic"), [0, 1.44, 0], 0.42, 0.045, 0.18, 0.02, 0.008);
    alu.pipe(
      [
        [-0.23, 0.55, -0.2],
        [0.23, 0.55, -0.2],
      ],
      0.01,
      8,
    );
  }),
  standingfan: thing(["fan", "standing fan", "ventilator", "cooling"], (b) => {
    const white = b.of("whitePlastic");
    turned(
      white,
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.21],
        [0.025, 0.2],
        [0.05, 0.04],
        [0.05, 0],
      ],
      36,
    );
    cyl(b.of("aluminium"), [0, 0.04, 0], 0.016, 1.0, 14);
    cyl(white, [0, 0.55, 0], 0.024, 0.07, 14);
    soft(white, [0, 1.0, -0.02], 0.11, 0.11, 0.14, 0.045, 0.02);
    const [y, z] = [1.055, 0.09];
    const guard = b.of("steel");
    for (const [r, dz] of [
      [0.22, 0],
      [0.16, 0.035],
      [0.08, 0.045],
      [0.22, -0.04],
    ] as const)
      guard.pipe(
        Array.from({ length: 33 }, (_v, i): V3 => [
          Math.sin((i / 32) * TAU) * r,
          y + Math.cos((i / 32) * TAU) * r,
          z + dz,
        ]),
        0.0028,
        5,
      );
    for (let i = 0; i < 16; i++) {
      const [s, c] = [Math.sin((i / 16) * TAU), Math.cos((i / 16) * TAU)];
      guard.pipe(
        [
          [s * 0.035, y + c * 0.035, z + 0.048],
          [s * 0.16, y + c * 0.16, z + 0.035],
          [s * 0.22, y + c * 0.22, z],
          [s * 0.22, y + c * 0.22, z - 0.04],
        ],
        0.0015,
        4,
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      posed(
        b.of("blueCeramic"),
        { at: [Math.sin(a) * 0.1, y + Math.cos(a) * 0.1, z], rz: -a },
        (m) => posed(m, { ry: 0.45 }, (p) => ball(p, [0, 0, 0], 0.075, 0.098, 0.005, 18)),
      );
    }
    ball(white, [0, y, z + 0.035], 0.042, 0.042, 0.03);
  }),
};
