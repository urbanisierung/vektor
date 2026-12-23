/** Chairs, boards, shelves. */
import type { V3 } from "@vektor/shell";
import { Build } from "../shapes";
import { curve, cyl, done, loft, posed, soft, turned, TAU } from "./kit";
import type { Makers } from "./types";

/** Five star base, casters and gas lift. `missing` leaves a caster off. */
function base(b: Build, missing = -1): void {
  const black = b.of("blackPlastic");
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    posed(black, { ry: a }, (m) => {
      loft(
        m,
        [0, 0, 0.16],
        [
          [0.066, 0.026, 0.165, 0.008],
          [0.09, 0.022, 0.16, 0.008, 0, -0.005],
          [0.1, 0.015, 0.14, 0.006, 0, -0.02],
        ],
        2,
      );
      if (i === missing) return;
      cyl(m, [0, 0.052, 0.3], 0.011, 0.02, 10);
      m.box([0, 0.047, 0.3], [0.025, 0.009, 0.02], 0.006);
      for (const x of [-0.016, 0.016])
        m.lathe(
          [
            [x - 0.009, 0],
            [x - 0.009, 0.026],
            [x - 0.006, 0.031],
            [x + 0.006, 0.031],
            [x + 0.009, 0.026],
            [x + 0.009, 0],
          ],
          18,
          [0, 0.031, 0.308],
          "x",
        );
      m.lathe(
        [
          [-0.028, 0],
          [-0.028, 0.008],
          [0.028, 0.008],
          [0.028, 0],
        ],
        10,
        [0, 0.031, 0.308],
        "x",
      );
    });
  }
  cyl(black, [0, 0.06, 0], 0.05, 0.05, 20);
  turned(
    black,
    [0, 0.11, 0],
    [
      [0, 0.034],
      [0.14, 0.032],
      [0.14, 0.022],
    ],
    18,
  );
  cyl(b.of("steel"), [0, 0.24, 0], 0.019, 0.17, 16);
}

const bend = (x: number, y: number): V3 => [
  x,
  y,
  -0.235 +
    (x / 0.23) ** 2 * 0.055 -
    (y - 0.62) * 0.14 +
    Math.exp(-(((y - 0.7) / 0.09) ** 2)) * 0.028,
];
const half = (y: number): number => 0.2 + Math.sin(((y - 0.58) / 0.5) * Math.PI) * 0.028;

/** The task chair with a mesh back. */
function chair(b: Build): void {
  const black = b.of("blackPlastic");
  soft(black, [0, 0.4, 0], 0.22, 0.045, 0.24, 0.03, 0.008);
  b.of("steel").pipe(
    [
      [0.09, 0.42, 0.04],
      [0.19, 0.415, 0.06],
    ],
    0.007,
    8,
  );
  soft(black, [0.2, 0.404, 0.065], 0.05, 0.016, 0.03, 0.008, 0.004);
  // The seat cushion, soft in front.
  loft(
    b.of("fabric"),
    [0, 0.445, 0.01],
    [
      [0, 0.21, 0.2, 0.08],
      [0.015, 0.245, 0.235, 0.1],
      [0.045, 0.25, 0.24, 0.1],
      [0.065, 0.23, 0.22, 0.09],
      [0.072, 0.17, 0.16, 0.08],
    ],
    6,
  );
  // Back: a bent frame with a woven net, carried by a spine.
  const frame: V3[] = [];
  for (let i = 0; i <= 10; i++) frame.push(bend(-half(0.6 + i * 0.045), 0.6 + i * 0.045));
  for (let i = 1; i < 8; i++)
    frame.push(bend(-0.2 + i * 0.05, 1.065 + Math.sin((i / 8) * Math.PI) * 0.025));
  for (let i = 10; i >= 0; i--) frame.push(bend(half(0.6 + i * 0.045), 0.6 + i * 0.045));
  for (let i = 1; i < 8; i++)
    frame.push(bend(0.2 - i * 0.05, 0.6 - Math.sin((i / 8) * Math.PI) * 0.02));
  frame.push(frame[0]!);
  black.pipe(frame, 0.015, 6);
  const net = b.of("greyPlastic");
  for (let y = 0.605; y < 1.075; y += 0.03)
    net.pipe(
      Array.from({ length: 7 }, (_, i) => bend((i / 3 - 1) * half(Math.min(y, 1.06)), y)),
      0.0016,
      3,
    );
  for (let i = 1; i < 12; i++)
    net.pipe(
      Array.from({ length: 10 }, (_, j) => bend((i / 6 - 1) * 0.215, 0.595 + j * 0.054)),
      0.0012,
      3,
    );
  black.pipe(
    curve([[0, 0.42, -0.08], [0, 0.43, -0.25], [0, 0.53, -0.29], bend(0, 0.72)], 6).map((p): V3 => [
      p[0],
      p[1],
      p[2] - 0.004,
    ]),
    0.022,
    10,
  );
  posed(black, { at: bend(0, 0.71), rx: -0.14 }, (m) =>
    soft(m, [0, -0.025, -0.012], 0.36, 0.05, 0.016, 0.006, 0.004),
  );
  for (const s of [-1, 1]) {
    black.pipe(
      curve(
        [
          [s * 0.1, 0.43, -0.02],
          [s * 0.27, 0.45, -0.03],
          [s * 0.285, 0.52, -0.035],
          [s * 0.285, 0.66, -0.04],
        ],
        5,
      ),
      0.016,
      8,
    );
    soft(black, [s * 0.285, 0.655, 0.005], 0.07, 0.028, 0.25, 0.03, 0.008);
  }
}

export const FURNITURE: Makers = {
  officechair: {
    words: ["office chair", "chair", "desk chair"],
    make: () => {
      const b = new Build();
      base(b);
      chair(b);
      return done(b);
    },
  },
};
