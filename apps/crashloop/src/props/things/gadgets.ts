/** What beeps, waits or watches: the conference phone, the alarm, the plants and the penguin. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import { ball, cyl, dot, fill, label, loft, posed, soft, thing, turned, write, TAU } from "./kit";
import { PLANTS } from "./plants";
import { card, flat } from "./props-kit";
import { penguin } from "./toys";
import type { Makers } from "./types";

/** The three-armed one in the middle of every table. */
function confPhone(b: Build, text: string): void {
  const black = b.of("blackPlastic");
  cyl(black, [0, 0, 0], 0.085, 0.045, 36, 0.012);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 3;
    posed(black, { ry: a }, (m) =>
      loft(
        m,
        [0, 0, 0.11],
        [
          [0, 0.04, 0.075, 0.03],
          [0.02, 0.042, 0.078, 0.032],
          [0.03, 0.03, 0.065, 0.028],
        ],
      ),
    );
    // Speaker holes and the microphone's light: green, somebody is talking.
    for (let k = 0; k < 16; k++) {
      const [x, z] = [((k % 4) - 1.5) * 0.009, 0.14 + Math.floor(k / 4) * 0.009];
      b.of("darkSteel").box(
        [x * Math.cos(a) + z * Math.sin(a), 0.0305, z * Math.cos(a) - x * Math.sin(a)],
        [0.002, 0.0005, 0.002],
      );
    }
    ball(b.of("greenLight"), [Math.sin(a) * 0.182, 0.022, Math.cos(a) * 0.182], 0.004);
  }
  label(
    b,
    0.09,
    0.05,
    (c, _r, w, h) => {
      fill(c, "#0c2a1c", 0, 0, w, h);
      text
        .split("\n")
        .forEach((l, i) =>
          write(c, l, w / 2, 14 + i * 16, i ? 9 : 11, "#7dffb0", "center", "monospace", w - 8),
        );
    },
    { at: [0, 0.0455, -0.012], rx: flat, finish: "screenGlass", glow: 1 },
  );
  for (let i = 0; i < 4; i++)
    soft(
      b.of(i === 3 ? "redPlastic" : "greyPlastic"),
      [-0.033 + i * 0.022, 0.044, 0.038],
      0.017,
      0.004,
      0.014,
      0.004,
      0.001,
    );
}

/** Twin bells, a worn snooze bar on top and the name of the alarm on the dial. */
function snoozeClock(b: Build, text: string): void {
  const [alarm = "", count = ""] = text.split("\n");
  const y = 0.095;
  posed(b.of("redCeramic"), { at: [0, y, -0.03], rx: Math.PI / 2 }, (m) =>
    cyl(m, [0, 0, 0], 0.075, 0.06, 40, 0.01),
  );
  label(
    b,
    0.13,
    0.13,
    (c) => {
      dot(c, "#f4f1e6", 65, 65, 65);
      for (let i = 1; i <= 12; i++) {
        const a = (i / 12) * TAU;
        write(c, `${i}`, 65 + Math.sin(a) * 54, 65 - Math.cos(a) * 54, 11, "#111");
      }
      write(c, alarm, 65, 44, 9, "#8c1c14", "center", "bold sans-serif", 76);
      write(c, count, 65, 88, 9, "#111", "center", "bold monospace", 80);
      c.lineCap = "round";
      for (const [a, length, thick] of [
        [(3.2 / 12) * TAU, 30, 4],
        [(1 / 60) * TAU, 46, 2.6],
      ] as const) {
        c.strokeStyle = "#111";
        c.lineWidth = thick;
        c.beginPath();
        c.moveTo(65, 65);
        c.lineTo(65 + Math.sin(a) * length, 65 - Math.cos(a) * length);
        c.stroke();
      }
      dot(c, "#c62828", 65, 65, 4);
    },
    { at: [0, y, 0.0312], round: true },
  );
  for (const s of [-1, 1]) {
    posed(b.of("steel"), { at: [s * 0.052, y + 0.072, 0], rz: -s * 0.62 }, (m) =>
      turned(
        m,
        [0, 0, 0],
        [
          [0, 0.032],
          [0.008, 0.03],
          [0.022, 0.018],
          [0.027, 0],
        ],
        24,
      ),
    );
    b.of("steel").pipe(
      [
        [s * 0.032, y - 0.066, 0],
        [s * 0.055, 0.004, 0],
      ],
      0.007,
      8,
    );
  }
  // The snooze bar, bare metal where the paint has gone.
  soft(b.of("brass"), [0, y + 0.092, 0], 0.05, 0.012, 0.03, 0.01, 0.004);
  soft(b.of("steel"), [0, y + 0.1035, 0], 0.026, 0.002, 0.018, 0.008, 0.0006);
  cyl(b.of("steel"), [0, y + 0.07, 0], 0.005, 0.025, 8);
}

/** A carton of candles, open, most of them still in it. */
function candleBox(b: Build, text: string): void {
  const card2 = b.of("cardboard");
  const [w, h, d] = [0.24, 0.07, 0.18];
  card2.box([0, 0.003, 0], [w / 2, 0.003, d / 2], 0.001);
  for (const s of [-1, 1]) {
    card2.box([(s * w) / 2, h / 2, 0], [0.003, h / 2, d / 2], 0.001);
    card2.box([0, h / 2, (s * d) / 2], [w / 2, h / 2, 0.003], 0.001);
  }
  // 44 of 48: the last row has gaps.
  for (let i = 0; i < 44; i++) {
    const [row, col] = [Math.floor(i / 8), i % 8];
    const at: V3 = [-0.098 + col * 0.028, 0.006, -0.07 + row * 0.028];
    cyl(b.of("whiteCeramic"), at, 0.011, 0.085, 8, 0.002);
    b.of("blackPlastic").box([at[0], 0.096, at[2]], [0.0008, 0.005, 0.0008]);
  }
  card(b, 0.17, 0.052, text, { at: [0, 0.037, d / 2 + 0.0034] });
  // The lid leans on the back.
  posed(card2, { at: [0, h, -d / 2], rx: -0.35 }, (m) =>
    m.box([0, d / 2, 0], [w / 2, d / 2, 0.003], 0.001),
  );
}

/** The plush one with a visitor's pass around its neck. */
function visitorPenguin(b: Build): void {
  penguin(b);
  card(b, 0.05, 0.062, "VISITOR\nuptime\n10 years", {
    at: [-0.02, 0.09, 0.0725],
    rx: -0.12,
    rz: 0.06,
    frame: "#d9531e",
    finish: "whitePlastic",
  });
  for (const s of [-1, 1])
    b.of("blueCeramic").pipe(
      [
        [-0.02 + s * 0.008, 0.12, 0.07],
        [s * 0.035, 0.16, 0.052],
      ],
      0.0018,
      5,
    );
}

export const GADGETS: Makers = {
  confphone: thing(["conference phone"], (b, { text }) =>
    confPhone(b, text ?? "CALL 6d 04:11\nTue, still on\n(1 muted)"),
  ),
  snoozeclock: thing(["alarm clock"], (b, { text }) =>
    snoozeClock(b, text ?? "backup-too-old\nSNOOZE ×1564"),
  ),
  candlebox: thing(["box of candles"], (b, { text }) =>
    candleBox(b, text ?? "CANDLES, 48 pcs\n(for certificates)"),
  ),
  visitorpenguin: thing(["penguin with badge"], visitorPenguin),
  stagingplant: {
    words: ["staging plant"],
    make: (options) => PLANTS["plant"]!.make({ ...options, text: options.text ?? "staging" }),
  },
};
