/** The field roller: a cast drum in an ash fork, a plough of bronze over it, and the bare engine behind. */
import { FoeAct } from "@vektor/longshadow-wasm";
import { add, cross, type Mesher, scale, sub, type V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine } from "./rig";
import {
  across,
  beam as timber,
  type BeamLook,
  chain,
  ring,
  rivet as head,
  rod,
  sheet,
  spring,
  straw,
  turned,
  weight,
  wheel,
} from "./shapes";

const [sin, cos, abs, min, max, PI] = [Math.sin, Math.cos, Math.abs, Math.min, Math.max, Math.PI];
const SIDES = [-1, 1] as const;
const DRUM = 0.55;
const REAR = 0.45;
/** Pivot of the frame: the drum's axle, so that a lean leaves the drum on the ground. */
const AXLE: V3 = [0, DRUM, -0.85];
/** A point of the model, from a bone's pivot. */
export const from = (pivot: V3, x: number, y: number, z: number): V3 => [
  x - pivot[0],
  y - pivot[1],
  z - pivot[2],
];
export const smooth = (t: number): number => {
  const c = max(0, min(1, t));
  return c * c * (3 - 2 * c);
};

/** A rivet of four sides. */
export const rivet = (m: Mesher, at: V3, out: V3, r: number): void => head(m, at, out, r, 4);
const rivets = (m: Mesher, a: V3, b: V3, out: V3, r: number): void => {
  rivet(m, a, out, r);
  rivet(m, b, out, r);
};
/** A timber of four faces, for afar. */
export function slim(m: Mesher, a: V3, b: V3, w: number, h = w, look: BeamLook = {}): void {
  const [v, u] = across(sub(b, a), look.up);
  const [x, y] = [scale(u, w / 2), scale(v, h / 2)];
  const rows = [a, b].map((p) => [
    add(add(p, x), y),
    add(sub(p, x), y),
    sub(sub(p, x), y),
    sub(add(p, x), y),
  ]);
  if (cross(sub(rows[0]![1]!, rows[0]![0]!), sub(b, a)).reduce((q, c, i) => q + c * v[i]!, 0) > 0)
    for (const row of rows) row.reverse();
  m.grid(rows, true);
}

const SHIELD: V3 = [0, 1.6, -0.65];
/** The face of the plough, from its hinge: `x` to the side, `v` from the edge (0) to the top (1). */
const face = (x: number, v: number, out = 0): V3 => [
  x * (1 - 0.14 * v * v),
  -0.46 + 0.92 * v - 0.07 * (abs(x) / 1.05) * v,
  -0.93 + 0.66 * v * v + 0.12 * v + 0.23 * abs(x) - out,
];

export const roller: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    const beam = fine ? timber : slim;
    const n = (a: number, b: number): number => (fine ? a : b);
    const tower: V3 = [0, 0.85, 0.5];
    const stay: V3 = [0, 0.95, 0.4];
    const fly: V3 = [0.46, 1.42, 0.55];
    const gearA: V3 = [-0.4, 1.36, 0.52];
    const gearB: V3 = [-0.4, 1.75, 0.38];
    const gearC: V3 = [-0.4, 1.02, 0.82];
    k.bone("hips", null, AXLE);
    k.bone("drum", "hips", AXLE, true);
    k.bone("posts", "hips", AXLE, true);
    k.bone("shield", "hips", SHIELD, true);
    k.bone("tower", "hips", tower, true);
    k.bone("fly", "tower", fly, true);
    k.bone("gearA", "tower", gearA, true);
    k.bone("gearB", "tower", gearB);
    k.bone("gearC", "tower", gearC);
    for (const s of SIDES) {
      const name = s < 0 ? "weightL" : "weightR";
      k.bone(name, "tower", [s * 0.09, 2.05, 0.5], true);
      k.hang(name);
    }
    k.bone("tag", "hips", [1.14, 0.84, -0.15], true);
    k.hang("tag");
    k.bone("stay", "hips", stay, true);
    k.bone("wheelL", "stay", [-0.78, REAR, 1.22], true);
    k.bone("wheelR", "stay", [0.78, REAR, 1.22], true);

    // The drum: three cast rings on one axle, each with its ribs.
    for (const [i, x] of [-0.95, -0.31, 0.33].entries()) {
      const w = 0.62;
      k.part(
        "drum",
        "bronze",
        (m) =>
          turned(
            m,
            [x, 0, 0],
            [1, 0, 0],
            fine
              ? [
                  [0, 0],
                  [0, 0.15],
                  [0.07, 0.17],
                  [0.07, 0.37],
                  [0, 0.4],
                  [0, 0.49],
                  [0.035, 0.515],
                  [w - 0.035, 0.515],
                  [w, 0.49],
                  [w, 0.4],
                  [w - 0.07, 0.37],
                  [w - 0.07, 0.17],
                  [w, 0.15],
                  [w, 0],
                ]
              : [
                  [0, 0],
                  [0, 0.515],
                  [w, 0.515],
                  [w, 0],
                ],
            n(18, 10),
          ),
        { crease: 30 },
      );
      k.part("drum", "iron", (m) => {
        const ribs = n(9, 5);
        for (let r = 0; r < ribs; r++) {
          const a = ((r + i / 3) / ribs) * PI * 2;
          const at = (dx: number, q: number): V3 => [x + dx, cos(a) * q, sin(a) * q];
          beam(m, at(0.035, 0.53), at(w - 0.035, 0.53), 0.09, 0.05, {
            up: [0, cos(a), sin(a)],
            bevel: 0.012,
          });
          if (fine && r % 3 === 0) rivet(m, at(0.12, 0.555), [0, cos(a), sin(a)], 0.024);
        }
      });
    }
    k.part("drum", "iron", (m) => {
      rod(m, [-1.14, 0, 0], [1.14, 0, 0], 0.055, n(10, 5));
      // Spokes across the hollow ends.
      if (fine)
        for (const s of SIDES)
          for (let r = 0; r < 6; r++) {
            const a = (r / 6) * PI * 2;
            beam(
              m,
              [s * 0.89, cos(a) * 0.12, sin(a) * 0.12],
              [s * 0.89, cos(a) * 0.4, sin(a) * 0.4],
              0.05,
              0.07,
              { up: [s, 0, 0] },
            );
          }
    });

    // The fork and the sills.
    const hips = (x: number, y: number, z: number): V3 => from(AXLE, x, y, z);
    k.part("hips", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, hips(s * 1.05, 0.55, -0.93), hips(s * 1.05, 0.83, -0.12), 0.1, 0.16, {
          bevel: 0.022,
        });
        beam(m, hips(s * 0.64, 0.84, -0.26), hips(s * 0.6, 0.86, 0.98), 0.11, 0.15, {
          bevel: 0.022,
        });
      }
      beam(m, hips(-1.14, 0.84, -0.14), hips(1.14, 0.84, -0.14), 0.15, 0.17, { bevel: 0.025 });
      beam(m, hips(-0.7, 0.86, 0.9), hips(0.7, 0.86, 0.9), 0.1, 0.12, { bevel: 0.02 });
    });
    // Up to the hinge of the plough.
    k.part("posts", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, hips(s * 0.63, 0.86, -0.18), hips(s * 0.63, 1.62, -0.66), 0.09, 0.11, {
          bevel: 0.018,
        });
        beam(m, hips(s * 0.63, 0.9, 0.34), hips(s * 0.63, 1.36, -0.45), 0.065, 0.075);
      }
    });
    k.part("hips", "bronze", (m) => {
      for (const s of SIDES) {
        // Bearing caps on the axle ends.
        turned(
          m,
          hips(s * 0.99, DRUM, -0.85),
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.135],
            [0.11, 0.135],
            [0.135, 0.09],
            [0.17, 0.07],
            [0.18, 0],
          ],
          n(16, 6),
        );
        if (!fine) continue;
        for (let r = 0; r < 6; r++) {
          const a = (r / 6) * PI * 2;
          rivet(
            m,
            hips(s * 1.125, DRUM + cos(a) * 0.105, -0.85 + sin(a) * 0.105),
            [s, 0, 0],
            0.016,
          );
        }
        // Straps round the joints.
        beam(m, hips(s * 1.05, 0.8, -0.28), hips(s * 1.05, 0.83, -0.18), 0.118, 0.18);
        rivets(m, hips(s * 1.11, 0.85, -0.16), hips(s * 1.11, 0.82, -0.28), [s, 0, 0], 0.015);
      }
    });
    k.part("posts", "bronze", (m) => {
      for (const s of SIDES)
        turned(
          m,
          hips(s * 0.56, 1.6, -0.65),
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.085],
            [0.15, 0.085],
            [0.17, 0],
          ],
          n(12, 6),
        );
    });
    k.part("posts", "iron", (m) =>
      rod(m, hips(-0.73, 1.6, -0.65), hips(0.73, 1.6, -0.65), 0.035, n(8, 4)),
    );
    k.part("hips", "iron", (m) => {
      // The scraper that keeps the drum clean.
      beam(m, hips(-0.93, 0.9, -0.28), hips(0.93, 0.9, -0.28), 0.015, 0.1, { up: [0, 1, -0.6] });
    });
    if (fine)
      k.part("hips", "iron", (m) =>
        chain(
          m,
          [
            hips(-1.05, 0.78, -0.08),
            hips(-0.93, 0.45, 0.02),
            hips(-0.78, 0.38, 0.12),
            hips(-0.66, 0.8, 0.22),
          ],
          0.09,
        ),
      );
    // A marker plate on a chain, only on the right.
    k.part("tag", "bronze", (m) => beam(m, [0.02, -0.2, 0], [0.02, -0.46, 0], 0.02, 0.2));
    k.part("tag", "iron", (m) =>
      fine
        ? chain(
            m,
            [
              [0, 0, 0],
              [0.02, -0.22, 0],
            ],
            0.055,
          )
        : rod(m, [0, 0, 0], [0.02, -0.22, 0], 0.012, 3),
    );

    // The plough: two beaten halves that meet in a ridge.
    for (const s of SIDES) {
      k.part(
        "shield",
        "bronze",
        (m) =>
          sheet(m, (u, v) => face(s < 0 ? -u * 1.08 : (1 - u) * 1.08, v), n(7, 3), n(6, 3), 0.028),
        { crease: 45 },
      );
    }
    k.part("shield", "iron", (m) => {
      const line = (at: (t: number) => V3, parts: number, w: number, h: number): void => {
        for (let i = 0; i < parts; i++)
          beam(m, at(i / parts), at((i + 1) / parts), w, h, { up: [0, 0, -1], bevel: 0.008 });
      };
      line((t) => face(0, t, 0.015), n(6, 2), 0.085, 0.05);
      for (const s of SIDES) {
        line((t) => face(s * 1.08 * t, 0, 0.012), n(3, 1), 0.11, 0.055);
        line((t) => face(s * 1.08 * t, 1, 0.01), n(3, 1), 0.06, 0.04);
        line((t) => face(s * 1.08, t, 0.008), n(4, 2), 0.05, 0.04);
      }
      if (fine) {
        for (const s of SIDES)
          for (let i = 1; i < 6; i++) {
            rivet(m, face(s * i * 0.19, 0, 0.042), [0, -0.3, -1], 0.022);
          }
        for (let i = 1; i < 6; i++)
          for (const x of [-0.075, 0.075]) rivet(m, face(x, i / 6, 0.004), [0, 0.3, -1], 0.018);
        for (const s of SIDES)
          for (let i = 1; i < 5; i++)
            rivet(m, face(s * 1.01, i / 5, 0.004), [s * 0.2, 0.3, -1], 0.016);
      }
    });
    // A patch, newer than the rest and askew.
    k.part(
      "shield",
      "bronze",
      (m) => sheet(m, (u, v) => face(0.66 - u * 0.4, 0.3 + v * 0.36 + u * 0.05, 0.02), 3, 3, 0.012),
      { crease: 45 },
    );
    if (fine)
      k.part("shield", "iron", (m) => {
        for (const [x, v] of [
          [0.29, 0.38],
          [0.46, 0.39],
          [0.63, 0.37],
          [0.29, 0.66],
          [0.46, 0.65],
          [0.63, 0.62],
        ])
          rivet(m, face(x!, v!, 0.022), [0.2, 0.3, -1], 0.016);
      });
    k.part("shield", "ash", (m) => {
      for (const s of SIDES) {
        const back = face(s * 0.5, 0.55, -0.05);
        beam(m, [s * 0.5, 0, 0.02], back, 0.09, 0.1);
        beam(m, [s * 0.5, -0.02, -0.02], face(s * 0.5, 0.14, -0.05), 0.06, 0.07);
      }
      beam(m, face(-0.85, 0.55, -0.075), face(0, 0.55, -0.075), 0.06, 0.09);
      beam(m, face(0, 0.55, -0.075), face(0.85, 0.55, -0.075), 0.06, 0.09);
    });

    // The engine: a tower of four posts, weights inside, the wheels of the works outside.
    const t = (x: number, y: number, z: number): V3 => from(tower, x, y, z);
    k.part("tower", "ash", (m) => {
      for (const s of SIDES) {
        for (const z of [0.2, 0.82])
          beam(m, t(s * 0.27, 0.82, z), t(s * 0.21, z < 0.5 ? 2.14 : 2.1, z), 0.08, 0.09, {
            bevel: 0.016,
          });
        beam(m, t(s * 0.22, 2.12, 0.1), t(s * 0.22, 2.09, 0.94), 0.08, 0.09);
        beam(m, t(s * 0.255, 1.0, 0.22), t(s * 0.245, 1.3, 0.8), 0.04, 0.06);
      }
      for (const z of [0.2, 0.82]) beam(m, t(-0.3, 2.04, z), t(0.3, 2.04, z), 0.06, 0.08);
      beam(m, t(-0.34, 1.42, 0.82), t(0.34, 1.42, 0.82), 0.05, 0.07);
    });
    k.part("tower", "iron", (m) => {
      // Axles of the wheels, and the arbor of the drum for the ropes.
      for (const [from_, to] of [
        [
          [0.18, fly[1], fly[2]],
          [0.6, fly[1], fly[2]],
        ],
        [
          [-0.52, gearA[1], gearA[2]],
          [0.24, gearA[1], gearA[2]],
        ],
        [
          [-0.5, gearB[1], gearB[2]],
          [-0.18, gearB[1], gearB[2]],
        ],
        [
          [-0.5, gearC[1], gearC[2]],
          [-0.2, gearC[1], gearC[2]],
        ],
      ] as [V3, V3][])
        rod(m, t(...from_), t(...to), 0.032, n(8, 4));
      rod(m, t(-0.26, 2.16, 0.5), t(0.26, 2.16, 0.5), 0.03, n(8, 4));
    });
    k.part("tower", "bronze", (m) => {
      for (const s of SIDES)
        wheel(m, t(s * 0.09, 2.14, 0.5), [1, 0, 0], 0.095, 0.05, {
          spokes: 3,
          segments: n(14, 6),
          rim: 0.03,
        });
      turned(
        m,
        t(-0.15, gearA[1], gearA[2]),
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.15],
          [0.03, 0.15],
          [0.03, 0.1],
          [0.27, 0.1],
          [0.27, 0.15],
          [0.3, 0.15],
          [0.3, 0],
        ],
        n(16, 6),
      );
      if (!fine) return;
      // The pawl that holds the fly until it is let go.
      beam(m, t(0.33, 2.06, 0.86), t(0.46, 1.91, 0.68), 0.03, 0.05);
      for (const s of SIDES)
        for (const y of [0.98, 2.02])
          for (const z of [0.2, 0.82])
            rivet(m, t(s * (0.31 - (y > 1.5 ? 0.045 : 0)), y, z), [s, 0, 0], 0.018);
    });
    if (fine) {
      k.part("tower", "rope", (m) => {
        turned(
          m,
          t(-0.11, gearA[1], gearA[2]),
          [1, 0, 0],
          [
            [0, 0.09],
            [0, 0.125],
            [0.22, 0.125],
            [0.22, 0.09],
          ],
          14,
        );
        for (const s of SIDES)
          m.pipe([t(s * 0.09, gearA[1] + 0.12, 0.51), t(s * 0.09, 2.12, 0.41)], 0.014, 5);
      });
      k.part("tower", "iron", (m) => {
        spring(m, t(0.33, 2.02, 0.84), t(0.3, 1.5, 0.86), 0.035, 6, 0.009);
        spring(m, t(-0.29, 1.95, 0.2), t(-0.31, 1.55, 0.2), 0.03, 4, 0.008);
      });
      k.part("tower", "straw", (m) => straw(m, t(0.12, 2.12, 0.8), 0.17, 34, 4));
    }

    k.part("fly", "iron", (m) => {
      ring(m, [0, 0, 0], [1, 0, 0], 0.4, 0.52, 0.13, 0, n(32, 10));
      for (let r = 0; r < n(5, 3); r++) {
        const a = (r / n(5, 3)) * PI * 2;
        // Curved spokes, as cast.
        const at = (q: number, b: number): V3 => [0, cos(a + b) * q, sin(a + b) * q];
        beam(m, at(0.08, 0), at(0.25, 0.22), 0.05, 0.08, { up: [1, 0, 0] });
        beam(m, at(0.25, 0.22), at(0.42, 0.2), 0.05, 0.065, { up: [1, 0, 0] });
      }
    });
    k.part("fly", "bronze", (m) => {
      turned(
        m,
        [-0.1, 0, 0],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.11],
          [0.18, 0.11],
          [0.2, 0.07],
          [0.24, 0],
        ],
        n(12, 6),
      );
      // Lead let into the rim on one side, to carry it over.
      for (let r = 0; r < 3; r++) {
        const a = 0.5 + r * 0.32;
        rivet(m, [0.065, cos(a) * 0.46, sin(a) * 0.46], [1, 0, 0], 0.045);
      }
    });
    const gear = (bone: string, r: number, teeth: number, spokes: number): void =>
      k.part(bone, "bronze", (m: Mesher) =>
        wheel(m, [0, 0, 0], [1, 0, 0], r, 0.065, {
          teeth: fine ? teeth : 0,
          spokes: fine ? spokes : 0,
          rim: fine ? r * 0.2 : r * 0.5,
          segments: 10,
        }),
      );
    gear("gearA", 0.3, 26, 6);
    gear("gearB", 0.135, 13, 3);
    gear("gearC", 0.19, 18, 4);

    for (const s of SIDES) {
      const name = s < 0 ? "weightL" : "weightR";
      const drop = s < 0 ? 0.3 : 0.62;
      k.part(name, "iron", (m) => weight(m, [0, -drop, 0], 0.1, 0.34, n(10, 6)));
      k.part(name, "rope", (m) =>
        m.pipe(
          [
            [0, 0.08, 0],
            [0, -drop - 0.02, 0],
          ],
          0.014,
          n(6, 3),
        ),
      );
    }

    // Two braced struts that push, on spoked wheels.
    const b = (x: number, y: number, z: number): V3 => from(stay, x, y, z);
    k.part("stay", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, b(s * 0.66, 0.98, 0.4), b(s * 0.67, REAR, 1.22), 0.09, 0.12, { bevel: 0.02 });
        beam(m, b(s * 0.66, 1.3, 0.66), b(s * 0.67, 0.64, 1.04), 0.055, 0.07);
      }
      beam(m, b(-0.66, 0.72, 0.8), b(0.66, 0.72, 0.8), 0.07, 0.09);
    });
    k.part("stay", "iron", (m) => {
      rod(m, b(-0.9, REAR, 1.22), b(0.9, REAR, 1.22), 0.035, n(8, 4));
      for (const s of SIDES) {
        rod(m, b(s * 0.66, 1.42, 0.55), b(s * 0.66, 0.6, 1.07), 0.022, n(6, 3));
        if (fine) spring(m, b(s * 0.66, 1.25, 0.66), b(s * 0.66, 0.85, 0.91), 0.055, 7, 0.011);
      }
    });
    if (fine)
      k.part("stay", "leather", (m) => {
        for (const s of SIDES)
          beam(m, b(s * 0.665, 0.73, 0.77), b(s * 0.667, 0.64, 0.91), 0.105, 0.135);
      });
    for (const s of SIDES) {
      const name = s < 0 ? "wheelL" : "wheelR";
      k.part(name, "ash", (m) =>
        wheel(m, [0, 0, 0], [1, 0, 0], fine ? REAR - 0.035 : REAR, 0.09, {
          spokes: n(6, 4),
          rim: 0.08,
          hub: 0.09,
          segments: n(18, 10),
        }),
      );
      if (fine)
        k.part(name, "iron", (m) => ring(m, [0, 0, 0], [1, 0, 0], 0.405, REAR, 0.11, 0, 24));
      k.part(name, "bronze", (m) => {
        turned(
          m,
          [s * 0.04, 0, 0],
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.095],
            [0.07, 0.08],
            [0.12, 0.045],
            [0.13, 0],
          ],
          n(12, 6),
        );
        if (fine)
          for (let r = 0; r < 8; r++) {
            const a = (r / 8) * PI * 2;
            rivet(m, [s * 0.058, cos(a) * 0.427, sin(a) * 0.427], [s, 0, 0], 0.015);
          }
      });
    }
  },

  pose(p: Pose, s: State): void {
    let lean = 0; // pitch of the whole frame, forward down is negative
    let slide = 0; // metres forwards
    let plough = 0; // the shield alone
    let wind = 0; // extra turns of the fly, radians
    let shake = 0.004 * min(1, abs(s.speed));
    let [roll, rear, lift, yaw, sag] = [0, 0, 0, 0, 0];
    switch (s.act) {
      case FoeAct.rest: {
        // Still rolling its strip of ground, back and forth.
        slide = 0.16 * sin(s.time * 0.55);
        plough = -0.04 + 0.025 * sin(s.time * 1.1);
        p.rate = 4;
        break;
      }
      case FoeAct.walk:
        lean = 0.008 * sin(s.walked * 7);
        break;
      case FoeAct.notice:
        plough = 0.14;
        lean = 0.012;
        p.rate = 6;
        break;
      case FoeAct.chase:
        lean = -0.04;
        plough = -0.1;
        wind = s.time * 5;
        shake = 0.012;
        break;
      case FoeAct.search:
        yaw = 0.3 * sin(s.time * 0.7);
        plough = 0.08 + 0.06 * sin(s.time * 1.4);
        p.rate = 4;
        break;
      case FoeAct.stagger: {
        // Thrown over on its tail, drum in the air; it comes down again at the end.
        const over = smooth(s.since / 0.25) * (1 - smooth((s.since - 1.25) / 0.7));
        lean = 0.42 * over;
        roll = 0.5 * over;
        lift = 0.87 * over;
        rear = -0.3 * over;
        plough = -0.2 * over;
        wind = s.since * 9;
        p.rate = 14;
        break;
      }
      case FoeAct.drink:
      case FoeAct.open:
      case FoeAct.sleep:
        sag = 1;
        lean = -0.03;
        plough = -0.3;
        p.rate = 4;
        break;
      case FoeAct.move:
        if (s.move === "charge") {
          const t = s.since;
          const full = 55 / 60;
          wind = t < full ? 14 * t * t : 14 * full * full + 28 * full * (t - full);
          if (s.stage === 0) {
            const a = smooth(s.done * 1.5);
            lean = -0.2 * a;
            slide = -0.45 * a;
            plough = -0.3 * a;
            shake = 0.022 * s.done;
            p.rate = 7;
          } else if (s.stage === 1) {
            lean = -0.11;
            slide = 0.12;
            plough = -0.36;
            shake = 0.02;
            p.rate = 26;
          } else {
            const tired = 1 - smooth((s.done - 0.6) / 0.4);
            lean = -0.04 * tired;
            sag = tired;
            plough = -0.3 * tired;
            p.rate = 5;
          }
        } else if (s.stage === 0) {
          slide = -0.26 * smooth(s.done * 1.4);
          plough = 0.22 * s.done;
          lean = 0.05 * s.done;
          p.rate = 9;
        } else if (s.stage === 1) {
          slide = 0.42;
          plough = -0.32;
          lean = -0.09;
          p.rate = 32;
        } else {
          const back = 1 - smooth(s.done);
          slide = 0.3 * back;
          plough = -0.25 * back;
          lean = -0.05 * back;
          p.rate = 5;
        }
        break;
    }
    const jolt = s.jolt * sin(s.time * 40);
    p.move("hips", 0, lift + abs(sin(s.time * 31)) * shake * 0.6, -slide);
    p.turn("hips", lean + 0.03 * s.jolt, yaw, roll + 0.03 * jolt);
    // The wheels stay on the ground under a leaning frame.
    p.turn("stay", (lean < 0 && lift === 0 ? -2.5 * lean : 0) + rear, 0, 0);
    p.turn("shield", plough + 0.08 * jolt, 0, 0.02 * jolt - 0.035 * sag);
    p.turn("tower", -0.09 * sag + shake * sin(s.time * 27) + 0.05 * jolt, 0, 0.05 * sag);
    const rolled = s.walked + slide;
    p.spin("drum", -rolled / DRUM, 0, 0);
    p.spin("wheelL", -rolled / REAR, 0, 0);
    p.spin("wheelR", -rolled / REAR, 0, 0);
    const works = s.time * (sag > 0.5 ? 0.15 : 0.9) + s.walked * 2 + wind;
    p.spin("fly", -works, 0, 0);
    p.spin("gearA", -works * 0.5, 0, 0);
    p.spin("gearB", works * 1.12, 0, 0);
    p.spin("gearC", works * 0.82, 0, 0);
    p.move("weightL", 0, 0.05 * sin(s.time * 0.23) - 0.1 * sag, 0);
    p.move("weightR", 0, -0.05 * sin(s.time * 0.23), 0);
  },
};
