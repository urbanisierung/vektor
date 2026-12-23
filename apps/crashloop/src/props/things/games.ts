/** Things that sit on desks and do nothing useful. */
import type { V3 } from "@vektor/shell";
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
  TAU,
} from "./kit";
import type { Makers } from "./types";

export const GAMES: Makers = {
  stressball: thing(["stress ball", "stressball", "squeeze ball"], (b) => {
    ball(b.of("redPlastic"), [0, 0.033, 0], 0.035, 0.033, 0.035, 24);
    label(
      b,
      0.04,
      0.02,
      (c, _r, w, h) => {
        write(c, "CALM", w / 2, h * 0.3, 8, "#fff");
        write(c, "DOWN.yaml", w / 2, h * 0.74, 6.5, "#fff");
      },
      { at: [0, 0.033, 0.0352], finish: "redPlastic", round: true },
    );
  }),
  trophy: thing(["trophy", "cup of honour", "award"], (b, { text }) => {
    soft(b.of("darkWood"), [0, 0, 0], 0.11, 0.065, 0.11, 0.008, 0.004);
    const gold = b.of("brass");
    turned(
      gold,
      [0, 0.065, 0],
      [
        [0, 0.035],
        [0.008, 0.032],
        [0.02, 0.01],
        [0.065, 0.009],
        [0.08, 0.022],
        [0.1, 0.045],
        [0.17, 0.062],
        [0.175, 0.059],
        [0.11, 0.035],
        [0.1, 0],
      ],
      28,
    );
    for (const s of [-1, 1])
      gold.pipe(
        curve(
          [
            [s * 0.055, 0.22, 0],
            [s * 0.095, 0.225, 0],
            [s * 0.09, 0.19, 0],
            [s * 0.043, 0.165, 0],
          ],
          6,
        ),
        0.005,
        8,
      );
    label(
      b,
      0.09,
      0.038,
      (c, _r, w, h) => {
        fill(c, "#d9b45a", 0, 0, w, h);
        (text ?? "BEST ROLLBACK\n2025")
          .split("\n")
          .forEach((l, i) =>
            write(c, l, w / 2, 12 + i * 14, 10, "#3a2805", "center", "bold serif", w - 6),
          );
      },
      { at: [0, 0.033, 0.0555], finish: "brass" },
    );
  }),
  snowglobe: thing(["snow globe", "snowglobe"], (b, { random }) => {
    turned(
      b.of("darkWood"),
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.052],
        [0.008, 0.054],
        [0.03, 0.042],
        [0.036, 0.04],
        [0.036, 0],
      ],
      28,
    );
    // No glass in the engine: an open cage of rings stands for the dome.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      b.of("aluminium").pipe(
        Array.from({ length: 25 }, (_v, k): V3 => {
          const t = -0.75 + (k / 24) * (Math.PI + 1.5);
          return [
            Math.cos(t) * 0.048 * Math.cos(a),
            0.07 + Math.sin(t) * 0.048,
            Math.cos(t) * 0.048 * Math.sin(a),
          ];
        }),
        0.0008,
        4,
      );
    }
    soft(b.of("whiteCeramic"), [0, 0.035, 0], 0.062, 0.008, 0.062, 0.03, 0.003);
    soft(b.of("darkSteel"), [0, 0.043, 0], 0.022, 0.04, 0.018, 0.001, 0.001);
    for (let i = 0; i < 8; i++)
      b.of(i % 3 ? "greenLight" : "amberLight").box(
        [-0.006 + (i % 2) * 0.012, 0.05 + Math.floor(i / 2) * 0.009, 0.0095],
        [0.002, 0.0015, 0.0004],
      );
    for (let i = 0; i < 40; i++)
      ball(
        b.of("whitePlastic"),
        [(random() - 0.5) * 0.055, 0.05 + random() * 0.055, (random() - 0.5) * 0.055],
        0.0012,
        0.0012,
        0.0012,
        4,
      );
  }),
  cubepuzzle: thing(["cube puzzle", "puzzle cube", "cube", "puzzle"], (b, { random }) => {
    const s = 0.019;
    const colors = ["#c8102e", "#009a44", "#0051ba", "#ffd500", "#ff5800", "#f4f4f4"];
    soft(b.of("blackPlastic"), [0, 0, 0], s * 3, s * 3, s * 3, 0.003, 0.002);
    for (const color of colors)
      tint(b, color, (m) => {
        const me = colors.indexOf(color);
        for (let face = 0; face < 6; face++)
          for (let i = 0; i < 9; i++) {
            if (Math.floor(random() * 6) !== me) continue;
            const [u, v, o] = [((i % 3) - 1) * s, (Math.floor(i / 3) - 1) * s, s * 1.5 + 0.0002];
            const axis = face >> 1;
            const sign = face % 2 ? 1 : -1;
            const at: V3 =
              axis === 0
                ? [sign * o, s * 1.5 + v, u]
                : axis === 1
                  ? [u, s * 1.5 + sign * o, v]
                  : [u, s * 1.5 + v, sign * o];
            const half: V3 = [
              axis === 0 ? 0.0003 : 0.0082,
              axis === 1 ? 0.0003 : 0.0082,
              axis === 2 ? 0.0003 : 0.0082,
            ];
            m.box(at, half);
          }
      });
  }),
  plushtoaster: thing(["plush toaster", "toaster plush", "toaster mascot"], (b) => {
    loft(
      b.of("whiteFur"),
      [0, 0.018, 0],
      [
        [0, 0.07, 0.04, 0.03],
        [0.015, 0.09, 0.055, 0.04],
        [0.09, 0.095, 0.058, 0.045],
        [0.13, 0.082, 0.047, 0.04],
        [0.14, 0.06, 0.03, 0.03],
      ],
      6,
    );
    soft(b.of("blackFur"), [0, 0.152, 0], 0.1, 0.008, 0.02, 0.008, 0.002);
    soft(b.of("orangeFelt"), [0, 0.152, 0], 0.075, 0.045, 0.013, 0.006, 0.004);
    for (const x of [-0.03, 0.03]) {
      ball(b.of("blackPlastic"), [x, 0.098, 0.0585], 0.009, 0.011, 0.004, 12);
      ball(b.of("whitePlastic"), [x + 0.003, 0.102, 0.0625], 0.0025, 0.0025, 0.001, 6);
      ball(b.of("pinkIcing"), [x * 1.8, 0.078, 0.0585], 0.009, 0.005, 0.002, 8);
      ball(b.of("blackFur"), [x * 1.6, 0.012, 0.03], 0.022, 0.012, 0.03, 12);
    }
    b.of("blackFur").pipe(
      curve(
        [
          [-0.014, 0.08, 0.059],
          [0, 0.07, 0.061],
          [0.014, 0.08, 0.059],
        ],
        6,
      ),
      0.0022,
      6,
    );
    b.of("redFabric").pipe(
      curve(
        [
          [0.094, 0.09, 0],
          [0.12, 0.08, 0.01],
          [0.125, 0.04, 0.02],
        ],
        6,
      ),
      0.007,
      8,
    );
  }),
  dartboard: thing(
    ["dartboard", "darts"],
    (b) => {
      posed(b.of("blackPlastic"), { rx: Math.PI / 2 }, (m) =>
        cyl(m, [0, 0, 0], 0.225, 0.035, 48, 0.006),
      );
      label(
        b,
        0.43,
        0.43,
        (c, _r, w) => {
          const m = w / 2;
          dot(c, "#141414", m, m, m);
          const ring = (r: number, a: string, z: string): void => {
            for (let i = 0; i < 20; i++) {
              c.fillStyle = i % 2 ? a : z;
              c.beginPath();
              c.moveTo(m, m);
              c.arc(m, m, r, ((i - 0.5) / 20) * TAU, ((i + 0.5) / 20) * TAU);
              c.fill();
            }
          };
          ring(170, "#b31b1b", "#14753a");
          ring(160, "#e8dcba", "#181818");
          ring(105, "#b31b1b", "#14753a");
          ring(95, "#e8dcba", "#181818");
          dot(c, "#14753a", m, m, 17);
          dot(c, "#b31b1b", m, m, 8);
          [
            "MON",
            "PROD",
            "YAML",
            "DNS",
            "IT WAS",
            "CACHE",
            "CERT",
            "BGP",
            "INTERN",
            "COSMIC RAY",
          ].forEach((t, i) => {
            const a = (i / 10) * TAU - Math.PI / 2;
            write(
              c,
              t,
              m + Math.cos(a) * 191,
              m + Math.sin(a) * 191,
              15,
              "#eee",
              "center",
              "bold sans-serif",
              55,
            );
          });
        },
        { at: [0, 0, 0.0354], finish: "blackPlastic", round: true },
      );
      for (const [x, y] of [
        [0.02, 0.01],
        [-0.09, 0.07],
        [0.05, -0.13],
      ] as const) {
        b.of("steel").pipe(
          [
            [x, y, 0.035],
            [x, y, 0.07],
          ],
          0.0015,
          6,
        );
        b.of("brass").pipe(
          [
            [x, y, 0.06],
            [x, y, 0.1],
          ],
          0.0045,
          8,
        );
        b.of("redPlastic").box([x, y, 0.125], [0.016, 0.0006, 0.02]);
        b.of("redPlastic").box([x, y, 0.125], [0.0006, 0.016, 0.02]);
        b.of("blackPlastic").pipe(
          [
            [x, y, 0.1],
            [x, y, 0.135],
          ],
          0.002,
          6,
        );
      }
    },
    { hangs: true },
  ),
  magic8ball: thing(["magic 8 ball", "8 ball", "eight ball", "oracle"], (b, { text }) => {
    turned(
      b.of("greyPlastic"),
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.035],
        [0.012, 0.03],
        [0.012, 0],
      ],
      24,
    );
    ball(b.of("blackPlastic"), [0, 0.06, 0], 0.055, 0.055, 0.055, 32);
    label(
      b,
      0.052,
      0.052,
      (c, _r, w) => {
        dot(c, "#e8e8e8", w / 2, w / 2, w / 2);
        dot(c, "#0b1c6e", w / 2, w / 2, w / 2 - 5);
        const lines = (text ?? "IT IS\nDNS").split("\n");
        lines.forEach((l, i) =>
          write(
            c,
            l,
            w / 2,
            w / 2 + (i - (lines.length - 1) / 2) * 9,
            7.5,
            "#9fd8ff",
            "center",
            "bold sans-serif",
            34,
          ),
        );
      },
      { at: [0, 0.064, 0.0556], finish: "blackPlastic", round: true },
    );
  }),
  bobblehead: thing(["bobblehead", "toaster bobblehead", "figurine"], (b) => {
    soft(b.of("darkWood"), [0, 0, 0], 0.07, 0.018, 0.055, 0.008, 0.003);
    for (const x of [-0.012, 0.012]) {
      cyl(b.of("blackPlastic"), [x, 0.018, 0], 0.005, 0.02, 8);
      ball(b.of("blackPlastic"), [x, 0.022, 0.006], 0.008, 0.005, 0.012, 10);
    }
    soft(b.of("blueCeramic"), [0, 0.036, 0], 0.035, 0.032, 0.025, 0.01, 0.004);
    b.of("steel").pipe(
      Array.from({ length: 49 }, (_v, i): V3 => [
        Math.sin((i / 8) * TAU) * 0.008,
        0.068 + i * 0.0004,
        Math.cos((i / 8) * TAU) * 0.008,
      ]),
      0.0012,
      5,
    );
    posed(b.of("steel"), { at: [0, 0.086, 0], rz: 0.1 }, (m) =>
      loft(
        m,
        [0, 0, 0],
        [
          [0, 0.04, 0.028, 0.015],
          [0.006, 0.048, 0.034, 0.018],
          [0.05, 0.048, 0.033, 0.018],
          [0.065, 0.038, 0.022, 0.014],
        ],
        5,
      ),
    );
    soft(b.of("toast"), [-0.003, 0.14, 0], 0.052, 0.038, 0.01, 0.012, 0.003);
    for (const x of [-0.016, 0.016])
      ball(b.of("blackPlastic"), [x, 0.118, 0.034], 0.006, 0.007, 0.003, 10);
  }),
};
