/** The roof and the back rooms: deck chair, folding chair, pigeon and sparklers. */
import type { V3 } from "@vektor/shell";
import type { Build } from "../shapes";
import { between } from "../random";
import type { Random } from "../types";
import { ball, cyl, fill, loft, posed, soft, thing, turned } from "./kit";
import { card, drape, lerp } from "./props-kit";
import type { Makers } from "./types";

/** Height and depth of the deck chair's sagging canvas, 0 at the top. */
const sling = (t: number): [number, number] => [
  lerp(0.98, 0.5, t) - Math.sin(t * Math.PI) * 0.22,
  lerp(-0.45, 0.28, t),
];

/** Canvas slung in a wooden frame, a towel thrown over it and a note pinned on. */
function deckChair(b: Build, text: string): void {
  const wood = b.of("oak");
  const rod = (a: V3, z: V3, r = 0.022): void => wood.pipe([a, z], r, 8);
  for (const x of [-0.3, 0.3]) {
    rod([x, 0.02, 0.55], [x, 0.98, -0.45]);
    rod([x * 0.92, 0.02, -0.5], [x * 0.92, 0.5, 0.28]);
    rod([x * 0.96, 0.02, -0.35], [x * 0.96, 0.66, -0.12], 0.016);
  }
  for (const [y, z] of [
    [0.98, -0.45],
    [0.5, 0.28],
    [0.04, 0.53],
    [0.04, -0.48],
  ] as const)
    rod([-0.3, y, z], [0.3, y, z], 0.018);
  drape(b, {
    at: (s, t) => [(s - 0.5) * 0.54, sling(t)[0] + Math.sin(s * Math.PI) * -0.02, sling(t)[1]],
    color: "#f1e9d6",
    width: 0.54,
    height: 1.05,
    columns: 16,
    rows: 20,
    paint: (c, _r, w, h) => {
      for (let x = 20; x < w; x += 90) fill(c, "#c4402c", x, 0, 45, h);
    },
  });
  drape(b, {
    at: (s, t) => {
      const k = lerp(0.08, 0.55, t);
      return [
        (s - 0.5) * 0.36 + 0.05,
        sling(k)[0] + 0.012 + Math.sin(s * 11) * 0.006,
        sling(k)[1] + 0.012,
      ];
    },
    color: "#2a7f9e",
    width: 0.36,
    height: 0.6,
    columns: 12,
    rows: 16,
    paint: (c, _r, w, h) => {
      for (const y of [0.1, 0.18, 0.82, 0.9]) fill(c, "#f4f1e6", 0, h * y, w, h * 0.035);
    },
  });
  card(b, 0.15, 0.09, text, {
    at: [0.05, sling(0.36)[0] + 0.05, sling(0.36)[1] + 0.06],
    rx: -0.75,
    rz: -0.05,
    color: "#ffe45c",
    italic: true,
    finish: "yellowPaper",
  });
}

/** A folding chair, the blanket left on it and a thermos beside. */
function campChair(b: Build): void {
  const steel = b.of("darkSteel");
  for (const x of [-0.23, 0.23]) {
    steel.pipe(
      [
        [x, 0.012, 0.25],
        [x, 0.46, -0.1],
        [x, 0.9, -0.27],
      ],
      0.013,
      8,
    );
    steel.pipe(
      [
        [x * 0.9, 0.012, -0.27],
        [x * 0.9, 0.46, 0.14],
      ],
      0.013,
      8,
    );
  }
  soft(b.of("greyPlastic"), [0, 0.45, 0.02], 0.46, 0.025, 0.4, 0.04, 0.006);
  posed(b.of("greyPlastic"), { at: [0, 0.79, -0.228], rx: -0.36 }, (m) =>
    soft(m, [0, -0.06, 0], 0.45, 0.17, 0.018, 0.008, 0.004),
  );
  drape(b, {
    at: (s, t) => {
      const fold = Math.sin(s * 13) * 0.012;
      const x = (s - 0.5) * 0.44;
      if (t < 0.55) return [x, 0.483 + Math.abs(fold) * 0.6, lerp(-0.14, 0.232, t / 0.55)];
      const k = (t - 0.55) / 0.45;
      return [x, 0.483 - k * 0.3, 0.232 + Math.sin(Math.min(1, k * 4) * 1.57) * 0.012 + fold * k];
    },
    color: "#6b2f2a",
    width: 0.44,
    height: 0.7,
    columns: 20,
    rows: 20,
    paint: (c, _r, w, h) => {
      for (let x = 0; x < w; x += 110) fill(c, "rgba(240,220,180,.35)", x, 0, 24, h);
      for (let y = 0; y < h; y += 110) fill(c, "rgba(240,220,180,.35)", 0, y, w, 24);
    },
  });
  cyl(b.of("steel"), [0.38, 0, 0.1], 0.047, 0.27, 28, 0.008);
  cyl(b.of("redPlastic"), [0.38, 0.27, 0.1], 0.04, 0.06, 24, 0.008);
  turned(
    b.of("redPlastic"),
    [0.38, 0.06, 0.1],
    [
      [0, 0.048],
      [0.07, 0.048],
    ],
    28,
  );
  // The cup, still half full.
  turned(
    b.of("redPlastic"),
    [0.37, 0, 0.23],
    [
      [0, 0],
      [0, 0.03],
      [0.055, 0.038],
      [0.055, 0.035],
      [0.006, 0.027],
    ],
    20,
  );
  cyl(b.of("coffee"), [0.37, 0.028, 0.23], 0.031, 0.006, 20);
}

/** A pigeon at rest, a tag on its leg. */
function pigeon(b: Build, text: string): void {
  const body = b.of("greyPlastic");
  const y = 0.105;
  posed(body, { at: [0, y, 0], rx: -0.22 }, (m) => ball(m, [0, 0, 0], 0.06, 0.058, 0.095, 22));
  posed(b.of("fabric"), { at: [0, y - 0.01, -0.1], rx: -0.12 }, (m) =>
    loft(
      m,
      [0, 0, 0],
      [
        [0, 0.02, 0.06, 0.02],
        [0.012, 0.03, 0.062, 0.028],
        [0.018, 0.016, 0.05, 0.015],
      ],
    ),
  );
  for (const s of [-1, 1]) {
    posed(b.of("darkSteel"), { at: [s * 0.046, y - 0.006, -0.03], rx: -0.2, ry: s * 0.08 }, (m) =>
      ball(m, [0, 0, 0], 0.016, 0.03, 0.072, 16),
    );
    for (const z of [-0.035, -0.062])
      posed(
        b.of("blackPlastic"),
        { at: [s * 0.058, y - 0.006 + z * 0.15, z - 0.012], rx: -0.35 },
        (m) => ball(m, [0, 0, 0], 0.006, 0.024, 0.007, 8),
      );
  }
  // Neck with its green and purple sheen, head, eyes and beak.
  posed(b.of("leaf"), { at: [0, y + 0.048, 0.055], rx: 0.45 }, (m) =>
    ball(m, [0, 0, 0], 0.033, 0.05, 0.032, 16),
  );
  posed(b.of("darkSteel"), { at: [0, y + 0.032, 0.058], rx: 0.45 }, (m) =>
    ball(m, [0, 0, 0], 0.038, 0.03, 0.036, 16),
  );
  ball(body, [0, y + 0.1, 0.075], 0.031, 0.03, 0.034, 18);
  for (const s of [-1, 1]) {
    ball(b.of("orangeFelt"), [s * 0.027, y + 0.107, 0.088], 0.0065, 0.0065, 0.0045, 10);
    ball(b.of("blackPlastic"), [s * 0.0305, y + 0.108, 0.09], 0.0033, 0.0033, 0.003, 8);
  }
  posed(b.of("darkSteel"), { at: [0, y + 0.092, 0.104], rx: Math.PI / 2 + 0.25 }, (m) =>
    cyl(m, [0, 0, 0], 0.009, 0.026, 10, 0.001, 0.002),
  );
  ball(b.of("whitePlastic"), [0, y + 0.1, 0.108], 0.008, 0.005, 0.008, 8);
  for (const s of [-1, 1]) {
    const x = s * 0.024;
    b.of("redCeramic").pipe(
      [
        [x, y - 0.045, 0.01],
        [x, 0.006, 0.018],
      ],
      0.0045,
      7,
    );
    for (const [dx, dz] of [
      [-0.016, 0.026],
      [0, 0.032],
      [0.016, 0.026],
      [0, -0.022],
    ] as const)
      b.of("redCeramic").pipe(
        [
          [x, 0.006, 0.018],
          [x + dx, 0.0035, 0.018 + dz],
        ],
        0.0035,
        5,
      );
  }
  cyl(b.of("brass"), [0.024, 0.026, 0.0165], 0.0075, 0.01, 12);
  card(b, 0.062, 0.034, text.replace(", ", "\n"), {
    at: [0.055, 0.019, 0.045],
    ry: 0.25,
    family: "monospace",
  });
  b.of("steel").pipe(
    [
      [0.03, 0.033, 0.02],
      [0.04, 0.034, 0.043],
    ],
    0.0008,
    4,
  );
}

/** A tin of burnt sparklers. */
function sparklerTin(b: Build, text: string, random: Random): void {
  turned(
    b.of("steel"),
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.055],
      [0.008, 0.058],
      [0.012, 0.055],
      [0.11, 0.055],
      [0.116, 0.058],
      [0.116, 0.052],
      [0.02, 0.05],
      [0.02, 0],
    ],
    32,
  );
  cyl(b.of("soil"), [0, 0.018, 0], 0.05, 0.07, 24);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + random();
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    const bend = between(random, 0.03, 0.08);
    const path: V3[] = [
      [dx * 0.015, 0.07, dz * 0.015],
      [dx * 0.04, 0.17, dz * 0.04],
      [dx * (0.04 + bend), 0.27 - bend * 0.5, dz * (0.04 + bend)],
    ];
    b.of("steel").pipe(path, 0.0016, 5);
    // The burnt coat on the upper part.
    b.of("darkSteel").pipe([path[1]!, path[2]!], 0.0045, 7);
  }
  card(b, 0.09, 0.04, text, { at: [0, 0.06, 0.0562], italic: true });
}

export const OUTDOORS: Makers = {
  deckchair: thing(["deck chair"], (b, { text }) => deckChair(b, text ?? "requested, not used")),
  campchair: thing(["folding chair"], campChair),
  pigeon: thing(["pigeon"], (b, { text }) =>
    pigeon(b, text ?? "backup link, 0.4 Mbit/s, prefers sourdough"),
  ),
  sparklertin: thing(["tin of sparklers"], (b, { text, random }) =>
    sparklerTin(b, text ?? "green all day", random),
  ),
};
