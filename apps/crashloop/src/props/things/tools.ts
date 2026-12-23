/** Safety, tools and the things on the wall of shame. */
import type { V3 } from "@vektor/shell";
import {
  ball,
  curve,
  cyl,
  dot,
  fill,
  label,
  posed,
  soft,
  thing,
  tint,
  turned,
  write,
  TAU,
} from "./kit";
import type { Makers } from "./types";

export const TOOLS: Makers = {
  monitorarm: thing(["monitor arm", "monitorarm"], (b) => {
    const black = b.of("blackPlastic");
    soft(black, [0, 0, 0], 0.09, 0.015, 0.11, 0.008, 0.003);
    cyl(black, [0, 0.015, 0], 0.022, 0.24, 18);
    const elbow: V3 = [0.18, 0.3, 0.02];
    black.pipe([[0, 0.22, 0], elbow], 0.018, 10);
    black.pipe([elbow, [0.08, 0.36, 0.17]], 0.016, 10);
    for (const p of [[0, 0.22, 0], elbow] as const) ball(b.of("darkSteel"), p, 0.028);
    soft(black, [0.08, 0.31, 0.19], 0.115, 0.115, 0.012, 0.008, 0.003);
    for (const x of [-0.04, 0.04])
      for (const y of [0.0175, 0.0975])
        ball(b.of("steel"), [0.08 + x, 0.31 + y, 0.197], 0.006, 0.006, 0.002, 8);
  }),
  lamp: thing(["lamp", "desk lamp", "light"], (b) => {
    const red = b.of("redCeramic");
    turned(
      red,
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.085],
        [0.018, 0.085],
        [0.028, 0.02],
        [0.028, 0],
      ],
      32,
    );
    const joints: V3[] = [
      [0, 0.035, 0],
      [-0.09, 0.25, 0],
      [0.06, 0.41, 0],
    ];
    for (const z of [-0.012, 0.012])
      b.of("steel").pipe(
        joints.map((p): V3 => [p[0], p[1], p[2] + z]),
        0.0045,
        8,
      );
    for (const p of joints)
      posed(b.of("darkSteel"), { at: p, rx: Math.PI / 2 }, (m) =>
        cyl(m, [0, -0.02, 0], 0.011, 0.04, 14),
      );
    posed(red, { at: [0.06, 0.41, 0], rz: 0.75 }, (m) =>
      turned(
        m,
        [0, 0, 0],
        [
          [-0.11, 0.07],
          [-0.105, 0.073],
          [-0.035, 0.038],
          [0.005, 0.03],
          [0.012, 0],
          [-0.03, 0.028],
          [-0.11, 0.068],
        ],
        28,
      ),
    );
    posed(b.of("amberLight"), { at: [0.06, 0.41, 0], rz: 0.75 }, (m) =>
      ball(m, [0, -0.075, 0], 0.026, 0.028, 0.026, 14),
    );
  }),
  toolbox: thing(["toolbox", "tool box", "tools"], (b) => {
    const red = b.of("redPlastic");
    soft(red, [0, 0, 0], 0.44, 0.15, 0.2, 0.015, 0.006);
    soft(red, [0, 0.154, 0], 0.445, 0.055, 0.205, 0.02, 0.012);
    for (const x of [-0.13, 0.13])
      soft(b.of("steel"), [x, 0.12, 0.103], 0.04, 0.055, 0.008, 0.004, 0.002);
    b.of("blackPlastic").pipe(
      [
        [-0.11, 0.205, 0],
        [-0.1, 0.255, 0],
        [0.1, 0.255, 0],
        [0.11, 0.205, 0],
      ],
      0.012,
      10,
    );
    label(
      b,
      0.17,
      0.05,
      (c, _r, w, h) => {
        fill(c, "#f2e9d0", 0, 0, w, h);
        write(c, "PERCUSSIVE", w / 2, 16, 17, "#111", "center", "bold sans-serif", w - 8);
        write(c, "MAINTENANCE", w / 2, 36, 17, "#111", "center", "bold sans-serif", w - 8);
      },
      { at: [0, 0.075, 0.1006] },
    );
  }),
  fireextinguisher: thing(["fire extinguisher", "extinguisher"], (b, { text }) => {
    turned(
      b.of("redCeramic"),
      [0, 0, 0],
      [
        [0.02, 0],
        [0, 0.06],
        [0.01, 0.078],
        [0.39, 0.078],
        [0.44, 0.06],
        [0.465, 0.025],
        [0.47, 0],
      ],
      32,
    );
    cyl(b.of("brass"), [0, 0.465, 0], 0.022, 0.035, 14);
    b.of("blackPlastic").pipe(
      [
        [-0.01, 0.505, 0],
        [0.06, 0.545, 0],
        [0.09, 0.54, 0],
      ],
      0.008,
      8,
    );
    b.of("blackPlastic").pipe(
      [
        [-0.01, 0.495, 0],
        [0.085, 0.505, 0],
      ],
      0.007,
      8,
    );
    b.of("blackPlastic").pipe(
      curve(
        [
          [-0.02, 0.48, 0],
          [-0.11, 0.47, 0.02],
          [-0.11, 0.3, 0.05],
          [-0.05, 0.19, 0.075],
        ],
        8,
      ),
      0.011,
      8,
    );
    ball(b.of("steel"), [0, 0.505, 0.024], 0.016, 0.016, 0.007, 14);
    tint(b, "#f4f1e6", (m) =>
      m.lathe(
        [
          [0.12, 0.0785],
          [0.31, 0.0785],
        ],
        32,
        [0, 0, 0],
        "y",
      ),
    );
    label(
      b,
      0.085,
      0.15,
      (c, _r, w, h) => {
        fill(c, "#f4f1e6", 0, 0, w, h);
        write(c, "FOR REAL", w / 2, 25, 17, "#a11", "center", "bold sans-serif", w - 8);
        write(c, "FIRES", w / 2, 45, 17, "#a11", "center", "bold sans-serif", w - 8);
        ["1. pull pin", "2. aim", "3. not at prod", "4. squeeze"].forEach((l, i) =>
          write(c, l, 8, 75 + i * 17, 9, "#222", "left", "sans-serif", w - 12),
        );
      },
      { at: [0, 0.215, 0.0795] },
    );
    // The inspection tag of this one, and what somebody thinks of it.
    if (text)
      text.split("\n").forEach((line, i) =>
        label(
          b,
          0.11,
          0.026,
          (c, _r, w, h) => {
            fill(c, "#f7f2dc", 0, 0, w, h);
            write(c, line, w / 2, h / 2, 9, "#8c1c14", "center", "bold sans-serif", w - 6);
          },
          { at: [0, 0.34 - i * 0.03, 0.081 + i * 0.0002] },
        ),
      );
    if (text)
      label(
        b,
        0.1,
        0.035,
        (c, _r, w, h) => {
          fill(c, "#ffe45c", 0, 0, w, h);
          write(
            c,
            "Moral support only.",
            w / 2,
            h / 2,
            11,
            "#222",
            "center",
            "italic serif",
            w - 6,
          );
        },
        { at: [0, 0.105, 0.081], rz: -0.1, finish: "yellowPaper" },
      );
  }),
  candle: thing(["candle", "extinguished candle", "burnt candle"], (b, { random }) => {
    turned(
      b.of("brass"),
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.055],
        [0.01, 0.06],
        [0.012, 0.03],
        [0.022, 0.028],
        [0.022, 0],
      ],
      28,
    );
    turned(
      b.of("whiteCeramic"),
      [0, 0.02, 0],
      [
        [0, 0],
        [0, 0.024],
        [0.07, 0.023],
        [0.076, 0.018],
        [0.07, 0],
      ],
      24,
    );
    for (let i = 0; i < 6; i++) {
      const a = random() * TAU;
      const [x, z] = [Math.sin(a) * 0.022, Math.cos(a) * 0.022];
      b.of("whiteCeramic").pipe(
        [
          [x, 0.09, z],
          [x * 1.1, 0.07 - random() * 0.04, z * 1.1],
        ],
        0.004,
        6,
      );
    }
    b.of("blackPlastic").pipe(
      curve(
        [
          [0, 0.088, 0],
          [0.001, 0.1, 0],
          [0.006, 0.105, 0],
        ],
        4,
      ),
      0.0012,
      5,
    );
  }),
  wetfloorsign: thing(
    ["wet floor sign", "wet floor", "caution sign", "warning sign"],
    (b, { text }) => {
      const lean = 0.22;
      for (const s of [1, -1]) {
        posed(
          b.of("yellowPaper"),
          { at: [0, 0, s * 0.136], rx: -lean, ry: s > 0 ? 0 : Math.PI },
          (m) => soft(m, [0, 0.004, 0], 0.28, 0.62, 0.012, 0.006, 0.003),
        );
        label(
          b,
          0.25,
          0.42,
          (c, _r, w, h) => {
            fill(c, "#f4c20d", 0, 0, w, h);
            c.fillStyle = "#111";
            c.beginPath();
            c.moveTo(w / 2, 30);
            c.lineTo(w - 40, 185);
            c.lineTo(40, 185);
            c.fill();
            write(c, "!", w / 2, 130, 100, "#f4c20d", "center", "bold sans-serif");
            (text ?? "CAUTION\nDEPLOYING\nON A FRIDAY")
              .split("\n")
              .forEach((l, i) =>
                write(c, l, w / 2, 240 + i * 50, 36, "#111", "center", "bold sans-serif", w - 20),
              );
          },
          {
            at: [0, 0.3 + 0.0016, s * (0.136 - 0.3 * Math.sin(lean) + 0.0075)],
            rx: -lean,
            ry: s > 0 ? 0 : Math.PI,
            finish: "yellowPaper",
          },
        );
      }
      b.of("darkSteel").pipe(
        [
          [-0.1, 0.6, 0],
          [0.1, 0.6, 0],
        ],
        0.008,
        8,
      );
    },
  ),
  bell: thing(["bell", "reception bell", "service bell"], (b) => {
    turned(
      b.of("blackPlastic"),
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.06],
        [0.014, 0.058],
        [0.014, 0],
      ],
      32,
    );
    turned(
      b.of("steel"),
      [0, 0.016, 0],
      [
        [0, 0.052],
        [0.004, 0.054],
        [0.025, 0.045],
        [0.043, 0.025],
        [0.05, 0],
      ],
      32,
    );
    cyl(b.of("brass"), [0, 0.062, 0], 0.005, 0.016, 10);
    ball(b.of("brass"), [0, 0.08, 0], 0.01, 0.007);
    label(
      b,
      0.07,
      0.01,
      (c, _r, w, h) =>
        write(c, "RING FOR ON-CALL", w / 2, h / 2, 6.5, "#fff", "center", "bold sans-serif", w - 2),
      {
        at: [0, 0.007, 0.0605],
        finish: "blackPlastic",
      },
    );
  }),
  clock: thing(
    ["clock", "wall clock"],
    (b, { text }) => {
      posed(b.of("blackPlastic"), { at: [0, 0.16, 0], rx: Math.PI / 2 }, (m) =>
        turned(
          m,
          [0, 0, 0],
          [
            [0, 0],
            [0, 0.16],
            [0.045, 0.16],
            [0.045, 0.145],
            [0.02, 0.14],
            [0.02, 0],
          ],
          48,
        ),
      );
      const stopped = text === "stopped";
      const [hours = 4, minutes = 59] = stopped || !text ? [] : text.split(":").map(Number);
      label(
        b,
        0.285,
        0.285,
        (c, _r, w) => {
          const m = w / 2;
          dot(c, "#f4f1e8", m, m, m);
          for (let i = 1; i <= 12; i++) {
            const a = (i / 12) * TAU - Math.PI / 2;
            write(c, `${i}`, m + Math.cos(a) * 112, m + Math.sin(a) * 112, 24, "#111");
          }
          write(
            c,
            stopped ? "STOPPED SINCE" : "UTC (probably)",
            m,
            m + 45,
            11,
            "#777",
            "center",
            "sans-serif",
          );
          if (stopped) write(c, "THE MIGRATION", m, m + 60, 11, "#777", "center", "sans-serif");
          for (const [turn, length, thick] of [
            [(hours + minutes / 60) / 12, 68, 8],
            [minutes / 60, 102, 5],
          ] as const) {
            const a = turn * TAU - Math.PI / 2;
            c.strokeStyle = "#111";
            c.lineWidth = thick;
            c.lineCap = "round";
            c.beginPath();
            c.moveTo(m, m);
            c.lineTo(m + Math.cos(a) * length, m + Math.sin(a) * length);
            c.stroke();
          }
          dot(c, "#b00", m, m, 7);
        },
        { at: [0, 0.16, 0.022], round: true },
      );
    },
    { hangs: true },
  ),
};
