/** Keys, locks, hammers and the button. */
import type { V3 } from "@vektor/shell";
import { cyl, fill, label, posed, soft, thing, tint, turned, write, TAU } from "./kit";
import type { Makers } from "./types";

const circle = (x: number, z: number, r: number): V3[] =>
  Array.from({ length: 21 }, (_v, i): V3 => [
    x + Math.sin((i / 20) * TAU) * r,
    0.002,
    z + Math.cos((i / 20) * TAU) * r,
  ]);

const coneRadius = (y: number): number => 0.11 - (y - 0.03) * 0.195;

/** A ring of the cone between two heights. */
const part = (from: number, to: number) =>
  [
    [from, coneRadius(from)],
    [to, coneRadius(to)],
  ] as const;

export const HARDWARE: Makers = {
  keyring: thing(["keyring", "keys on a ring", "key ring", "key", "keychain"], (b) => {
    b.of("steel").pipe(circle(0, 0, 0.018), 0.0015, 6);
    [-0.7, 0.05, 0.8].forEach((a, i) =>
      posed(b.of(i === 1 ? "steel" : "brass"), { at: [0, i * 0.0006, 0], ry: a }, (m) => {
        m.pipe(circle(0, 0.026, 0.01), 0.0024, 6);
        m.box([0, 0.0016, 0.055], [0.0035, 0.0012, 0.021], 0.0006);
        for (const [z, l] of [
          [0.062, 0.006],
          [0.07, 0.004],
          [0.074, 0.007],
        ] as const)
          m.box([l / 2 + 0.002, 0.0016, z], [l / 2, 0.0012, 0.0015]);
      }),
    );
    soft(b.of("redPlastic"), [0, 0, -0.045], 0.03, 0.005, 0.05, 0.008, 0.001);
    label(
      b,
      0.026,
      0.04,
      (c, _r, w, h) => {
        write(c, "PROD", w / 2, h / 2, 8, "#fff", "center", "bold sans-serif", w - 3);
      },
      { at: [0, 0.0053, -0.046], rx: -Math.PI / 2, finish: "redPlastic" },
    );
  }),
  lockbox: thing(["lockbox", "lock box", "safe", "cash box", "vault"], (b) => {
    soft(b.of("darkSteel"), [0, 0.008, 0], 0.3, 0.19, 0.22, 0.012, 0.004);
    soft(b.of("darkSteel"), [0, 0.015, 0.111], 0.27, 0.165, 0.008, 0.006, 0.002);
    for (const x of [-0.12, 0.12])
      for (const z of [-0.08, 0.08]) cyl(b.of("blackPlastic"), [x, 0, z], 0.014, 0.01, 10);
    posed(b.of("steel"), { at: [0.06, 0.1, 0.113], rx: Math.PI / 2 }, (m) =>
      turned(
        m,
        [0, 0, 0],
        [
          [0, 0.033],
          [0.012, 0.031],
          [0.018, 0.018],
          [0.02, 0],
        ],
        28,
      ),
    );
    b.of("steel").pipe(
      [
        [-0.09, 0.07, 0.115],
        [-0.09, 0.07, 0.135],
        [-0.09, 0.125, 0.135],
        [-0.09, 0.125, 0.115],
      ],
      0.006,
      8,
    );
    label(
      b,
      0.1,
      0.03,
      (c, _r, w, h) => {
        fill(c, "#f4f1e6", 0, 0, w, h);
        write(c, "PIN: ask Vault", w / 2, h / 2, 10, "#111", "center", "italic serif", w - 6);
      },
      { at: [0.02, 0.043, 0.1155] },
    );
  }),
  toolwrench: thing(["wrench", "spanner", "toolwrench"], (b) => {
    const steel = b.of("steel");
    soft(steel, [0, 0, 0], 0.17, 0.008, 0.022, 0.003, 0.002);
    for (const s of [-1, 1]) {
      const outline = Array.from({ length: 17 }, (_v, i): [number, number] => {
        const a = 0.55 + (i / 16) * (TAU - 1.1);
        return [s * (0.103 + Math.cos(a) * 0.027), Math.sin(a) * 0.027];
      });
      outline.push([s * 0.103, 0]);
      // A fan of slices: the jaw is not convex.
      for (let i = 0; i < 16; i++)
        steel.prism(
          [outline[i]!, outline[i + 1]!, outline[17]!],
          [0, 0.004, 0],
          [1, 0, 0],
          [0, 0, -1],
          0.004,
        );
    }
  }),
  banhammer: thing(["banhammer", "ban hammer", "hammer", "mallet"], (b) => {
    posed(b.of("darkSteel"), { at: [0, 0.075, 0] }, (m) =>
      m.lathe(
        [
          [-0.13, 0],
          [-0.13, 0.062],
          [-0.115, 0.075],
          [0.115, 0.075],
          [0.13, 0.062],
          [0.13, 0],
        ],
        12,
        [0, 0, 0],
        "x",
      ),
    );
    for (const x of [-0.085, 0.085])
      b.of("brass").lathe(
        [
          [x - 0.01, 0.0765],
          [x + 0.01, 0.0765],
        ],
        12,
        [0, 0.075, 0],
        "x",
      );
    b.of("oak").pipe(
      [
        [0, 0.075, 0.05],
        [0, 0.032, 0.5],
      ],
      0.022,
      12,
    );
    b.of("redFabric").pipe(
      [
        [0, 0.043, 0.38],
        [0, 0.031, 0.51],
      ],
      0.025,
      12,
    );
    label(
      b,
      0.11,
      0.05,
      (c, _r, w, h) => write(c, "BAN", w / 2, h / 2, 42, "#ff4a3a", "center", "bold sans-serif"),
      {
        at: [0, 0.1505, 0],
        rx: -Math.PI / 2,
        finish: "darkSteel",
      },
    );
  }),
  cone: thing(["cone", "traffic cone", "pylon"], (b) => {
    soft(b.of("blackPlastic"), [0, 0, 0], 0.3, 0.03, 0.3, 0.02, 0.008);
    tint(b, "#e8540a", (m) => {
      turned(m, [0, 0, 0], part(0.03, 0.17), 28);
      turned(m, [0, 0, 0], part(0.25, 0.33), 28);
      turned(m, [0, 0, 0], [...part(0.39, 0.48), [0.485, 0]], 28);
    });
    turned(b.of("whitePlastic"), [0, 0, 0], part(0.17, 0.25), 28);
    turned(b.of("whitePlastic"), [0, 0, 0], part(0.33, 0.39), 28);
  }),
  megabutton: thing(
    ["big red button", "red button", "megabutton", "button", "emergency button"],
    (b) => {
      soft(b.of("yellowPaper"), [0, 0, 0], 0.2, 0.06, 0.2, 0.015, 0.006);
      cyl(b.of("steel"), [0, 0.06, 0], 0.07, 0.014, 32);
      turned(
        b.of("redCeramic"),
        [0, 0.074, 0],
        [
          [0, 0.052],
          [0.018, 0.055],
          [0.034, 0.045],
          [0.042, 0.025],
          [0.045, 0],
        ],
        32,
      );
      // The guard: a frame where the glass would be.
      const s = 0.085;
      for (const [x, z] of [
        [-s, -s],
        [s, -s],
        [s, s],
        [-s, s],
      ] as const)
        b.of("aluminium").pipe(
          [
            [x, 0.058, z],
            [x, 0.15, z],
          ],
          0.004,
          8,
        );
      b.of("aluminium").pipe(
        [
          [-s, 0.15, -s],
          [s, 0.15, -s],
          [s, 0.15, s],
          [-s, 0.15, s],
          [-s, 0.15, -s],
        ],
        0.004,
        8,
      );
      label(
        b,
        0.17,
        0.038,
        (c, _r, w, h) => {
          for (let x = -h; x < w; x += 16) {
            c.fillStyle = "#111";
            c.beginPath();
            c.moveTo(x, h);
            c.lineTo(x + h, 0);
            c.lineTo(x + h + 8, 0);
            c.lineTo(x + 8, h);
            c.fill();
          }
          fill(c, "#fff", 18, 7, w - 36, h - 14);
          write(c, "DO NOT PRESS", w / 2, h / 2, 15, "#a00", "center", "bold sans-serif", w - 44);
        },
        { at: [0, 0.031, 0.1006], finish: "yellowPaper" },
      );
    },
  ),
};
