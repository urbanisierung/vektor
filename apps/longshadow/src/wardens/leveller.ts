/** The Leveller: a roller as large as a house on two hind legs, a bronze cowl over its works, a blade behind. */
import { FoeAct } from "@vektor/longshadow-wasm";
import { add, cross, dot, type Mesher, mix, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine } from "./rig";
import { from, rivet, slim, smooth } from "./roller";
import {
  beam as timber,
  chain,
  ring,
  rod,
  sheet,
  spring,
  straw,
  turned,
  weight,
  wheel,
} from "./shapes";

const [sin, cos, abs, min, max, exp, PI] = [
  Math.sin,
  Math.cos,
  Math.abs,
  Math.min,
  Math.max,
  Math.exp,
  Math.PI,
];
const SIDES = [-1, 1] as const;
const R = 1.5;
/** Pivot of the frame: between the hips, so that the drum rises when it rears. */
const HIPS: V3 = [0, 2.2, 1.0];
const YOKE: V3 = [0, 2.38, 0.62];
const DRUM: V3 = [0, R, -1.2];
const BLADE: V3 = [0, 1.75, 1.6];
const WEIGHTS = 5;

/** A beaten plate between four corners, riveted, with its face turned to `out`. */
function plate(
  m: Mesher,
  fine: boolean,
  corners: readonly [V3, V3, V3, V3],
  out: V3,
  bulge = 0.04,
): void {
  let [a, b, c, d] = corners;
  if (dot(cross(sub(b, a), sub(c, a)), out) < 0) [a, b, c, d] = [b, a, d, c];
  const n = unit(cross(sub(b, a), sub(c, a)));
  const at = (u: number, v: number): V3 =>
    add(mix(mix(a, b, u), mix(c, d, u), v), scale(n, bulge * 16 * u * (1 - u) * v * (1 - v)));
  sheet(m, at, fine ? 3 : 1, fine ? 3 : 1, 0.025);
  if (!fine) return;
  for (const u of [0.07, 0.5, 0.93]) {
    rivet(m, at(u, 0.07), n, 0.035);
    rivet(m, at(u, 0.93), n, 0.035);
  }
  rivet(m, at(0.07, 0.5), n, 0.035);
  rivet(m, at(0.93, 0.5), n, 0.035);
}

const round = (x: number, a: number, r: number): V3 => [x, cos(a) * r, sin(a) * r];
const brow = (x: number, h: number, z: number): V3 => from([0, 3.7, 1.68], x, h, z);
const atRack = (x: number, h: number, z: number): V3 => from([0, 2.3, 1.8], x, h, z);
export const leveller: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    const n = (a: number, b: number): number => (fine ? a : b);
    const beam = fine ? timber : slim;
    k.stride = 1.5;
    k.bone("hips", null, HIPS);
    // Where they stand in this list decides how the pieces tumble when it breaks: keep the order.
    k.bone("blade", "hips", BLADE, true);
    k.bone("rack", "hips", [0, 2.3, 1.8], true);
    k.bone("yoke", "hips", YOKE, true);
    const hang = (i: number): void => {
      k.bone(`weight${i}`, "rack", [(i - 2) * 0.5, 3.98, 2.0], i === 1 || i === 3);
      k.hang(`weight${i}`);
    };
    hang(0);
    hang(1);
    k.bone("cab", "hips", HIPS, true);
    hang(2);
    // The other half of the drum ("shell"): they come apart.
    k.bone("drum", "yoke", DRUM, true);
    k.bone("shell", "drum", DRUM, true);
    hang(3);
    hang(4);
    k.bone("doorL", "cab", [-1.22, 3.55, 0.85], true);
    k.bone("doorR", "cab", [1.22, 3.55, 0.85], true);
    k.bone("visor", "cab", [0, 3.7, 1.68], true);
    k.bone("great", "cab", [-0.82, 2.95, 1.0]);
    k.bone("pinion", "cab", [-0.86, 3.52, 0.6]);
    k.bone("third", "cab", [-0.9, 2.45, 1.45]);
    k.bone("fly", "cab", [0.85, 2.95, 1.05]);
    for (const s of SIDES) {
      const name = s < 0 ? "L" : "R";
      k.bone(`thigh${name}`, "hips", [s * 1.45, 2.2, 1.0], true);
      k.bone(`shin${name}`, `thigh${name}`, [s * 1.62, 1.35, 1.66], true);
      k.bone(`foot${name}`, `shin${name}`, [s * 1.68, 0.36, 1.22]);
      k.leg(`thigh${name}`, `shin${name}`, `foot${name}`, s < 0 ? 0 : 1, [0, 0, 1]);
    }

    // The drum: ash staves, bronze plates riveted over them, iron hoops. Two half shells.
    for (const [half, bone] of [
      [0, "drum"],
      [1, "shell"],
    ] as const) {
      const start = half * PI - PI / 2;
      k.part(bone, "ash", (m) => {
        const staves = n(11, 4);
        for (let i = 0; i < staves; i++) {
          const a = start + ((i + 0.5) / staves) * PI;
          const wide = ((PI * 1.42) / staves) * 0.96;
          beam(m, round(-1.64, a, 1.39), round(1.64, a, 1.39), wide, 0.09, {
            up: round(0, a, 1),
          });
        }
      });
      k.part(
        bone,
        "bronze",
        (m) => {
          for (let col = 0; col < 3; col++)
            for (let row = 0; row < 3; row++) {
              // One plate is gone, and the staves show.
              if (half === 0 && col === 0 && row === 0) continue;
              const shift = col === 1 ? 0.12 : 0;
              const a0 = start + (row / 3) * PI + shift + 0.02;
              const a1 = start + ((row + 1) / 3) * PI + shift - 0.03;
              const x0 = -1.66 + col * 1.11 + 0.02;
              const x1 = x0 + 1.07;
              const dented = (col * 3 + row + half) % 4 === 0 ? 0.07 : 0.012;
              const at = (u: number, v: number): V3 =>
                round(
                  x1 - (x1 - x0) * u,
                  a0 + (a1 - a0) * v,
                  1.49 - dented * sin(u * PI) * sin(v * PI) + (row % 2) * 0.01,
                );
              sheet(m, at, n(3, 1), n(5, 3), 0.05);
              if (!fine) continue;
              for (const u of [0.07, 0.5, 0.93])
                for (const v of [0.08, 0.92]) {
                  const p = at(u, v);
                  rivet(m, p, [0, p[1], p[2]], 0.04);
                }
            }
          // The ends: a rim, a boss and bars across.
          for (const s of SIDES) {
            const arc = Array.from({ length: n(10, 5) + 1 }, (_, i) => start + (i / n(10, 5)) * PI);
            const rows = arc.map((a) => [
              round(s * 1.62, a, 1.3),
              round(s * 1.74, a, 1.3),
              round(s * 1.74, a, 1.52),
              round(s * 1.62, a, 1.52),
            ]);
            if (s < 0) for (const row of rows) row.reverse();
            m.grid(rows, true);
            for (const i of [0, rows.length - 1])
              m.face(rows[i]!, [0, sin(arc[i]!) * (i ? -1 : 1), cos(arc[i]!) * (i ? 1 : -1)]);
          }
        },
        { crease: 35 },
      );
      k.part(bone, "iron", (m) => {
        for (const s of SIDES)
          for (const a of [0.2, 0.5, 0.8].map((q) => start + q * PI)) {
            beam(m, round(s * 1.66, a, 0.2), round(s * 1.66, a, 1.34), 0.13, 0.08, {
              up: [s, 0, 0],
            });
            if (fine) rivet(m, round(s * 1.7, a, 1.15), [s, 0, 0], 0.05);
          }
      });
    }
    // The axle stays with the yoke.
    k.part("yoke", "iron", (m) =>
      rod(m, from(YOKE, -2.12, R, -1.2), from(YOKE, 2.12, R, -1.2), 0.11, n(12, 5)),
    );
    // The yoke: doubled timbers from the axle to the frame.
    const y = (x: number, h: number, z: number): V3 => from(YOKE, x, h, z);
    k.part("yoke", "ash", (m) => {
      for (const s of SIDES) {
        for (const h of [-0.15, 0.17]) {
          beam(m, y(s * 1.93, R + h * 0.9, -1.36), y(s * 1.93, 2.38 + h * 1.25, 0.66), 0.14, 0.17, {
            bevel: 0.03,
          });
        }
        for (const t of [0.35, 0.68])
          beam(
            m,
            y(s * 1.93, 1.32 + t * 0.83, -1.3 + t * 1.9),
            y(s * 1.93, 1.72 + t * 0.95, -1.3 + t * 1.9),
            0.11,
            0.12,
          );
      }
      for (const h of [2.2, 2.55])
        beam(m, y(-2.05, h, 0.64), y(2.05, h, 0.64), 0.17, 0.18, { bevel: 0.03 });
    });
    k.part("yoke", "bronze", (m) => {
      for (const s of SIDES) {
        turned(
          m,
          y(s * 1.6, R, -1.2),
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.34],
            [0.14, 0.34],
            [0.18, 0.22],
            [0.2, 0],
          ],
          n(16, 6),
        );
        turned(
          m,
          y(s * 1.82, R, -1.2),
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.27],
            [0.22, 0.27],
            [0.28, 0.16],
            [0.34, 0.12],
            [0.35, 0],
          ],
          n(16, 6),
        );
        beam(m, y(s * 1.93, 2.1, 0.5), y(s * 1.93, 2.66, 0.66), 0.19, 0.3);
        if (!fine) continue;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * PI * 2;
          rivet(m, y(s * 2.1, R + cos(a) * 0.21, -1.2 + sin(a) * 0.21), [s, 0, 0], 0.033);
        }
        for (const h of [2.18, 2.34, 2.56]) rivet(m, y(s * 2.03, h, 0.6), [s, 0, 0], 0.035);
      }
    });
    if (fine)
      k.part("yoke", "iron", (m) => {
        for (const s of SIDES)
          chain(
            m,
            [
              y(s * 2.02, 2.3, 0.45),
              y(s * 2.04, 1.95, 0.0),
              y(s * 2.04, 1.8, -0.45),
              y(s * 2.02, 1.7, -0.9),
            ],
            0.2,
          );
      });

    // The cab: a frame of ash, a dozen plates of bronze, each mended its own way.
    const c = (x: number, h: number, z: number): V3 => from(HIPS, x, h, z);
    k.part("cab", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, c(s * 1.25, 2.1, 0.45), c(s * 1.14, 3.55, 0.3), 0.14, 0.15, { bevel: 0.025 });
        beam(m, c(s * 1.25, 2.1, 1.6), c(s * 1.14, 3.6, 1.55), 0.14, 0.15, { bevel: 0.025 });
        beam(m, c(s * 1.22, 2.18, 0.3), c(s * 1.22, 2.18, 1.85), 0.16, 0.22, { bevel: 0.03 });
        beam(m, c(s * 1.14, 3.55, 0.25), c(s * 1.14, 3.6, 1.62), 0.12, 0.14);
        beam(m, c(s * 1.14, 3.55, 0.3), c(s * 0.95, 3.9, -0.3), 0.09, 0.11);
        beam(m, c(s * 1.2, 2.3, 0.5), c(s * 1.16, 3.4, 1.45), 0.07, 0.08);
      }
      for (const [h, z] of [
        [2.18, 0.45],
        [2.18, 1.65],
        [3.56, 0.3],
        [3.6, 1.55],
      ])
        beam(m, c(-1.2, h!, z!), c(1.2, h!, z!), 0.11, 0.14);
    });
    k.part(
      "cab",
      "bronze",
      (m) => {
        // A skirt under the doors, and low plates in front.
        for (const s of SIDES) {
          plate(
            m,
            fine,
            [
              c(s * 1.32, 2.12, 0.3),
              c(s * 1.32, 2.1, 1.1),
              c(s * 1.33, 2.45, 0.3),
              c(s * 1.33, 2.4, 1.08),
            ],
            [s, 0, 0],
          );
          plate(
            m,
            fine,
            [c(0, 2.5, 0.3), c(s * 1.2, 2.46, 0.34), c(0, 2.95, 0.22), c(s * 1.18, 2.9, 0.25)],
            [0, 0, -1],
          );
        }
      },
      { crease: 40 },
    );
    k.part("cab", "iron", (m) => {
      // Axles across, and the drum of the ropes.
      rod(m, c(-1.15, 2.95, 1.0), c(1.15, 2.95, 1.05), 0.06, n(8, 4));
      rod(m, c(-1.02, 3.52, 0.6), c(-0.3, 3.52, 0.6), 0.045, n(8, 4));
      rod(m, c(-1.05, 2.45, 1.45), c(-0.3, 2.45, 1.45), 0.045, n(8, 4));
      turned(
        m,
        c(-0.5, 2.95, 1.02),
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.36],
          [0.08, 0.36],
          [0.08, 0.24],
          [0.92, 0.24],
          [0.92, 0.36],
          [1.0, 0.36],
          [1.0, 0],
        ],
        n(14, 6),
      );
      for (const x of [-0.3, 0.5])
        beam(m, c(x, 2.2, 1.0), c(x, 3.56, 1.05), 0.07, 0.1, { up: [0, 0, 1] });
    });
    if (fine) {
      k.part("cab", "rope", (m) => {
        turned(
          m,
          c(-0.3, 2.95, 1.02),
          [1, 0, 0],
          [
            [0, 0.22],
            [0, 0.3],
            [0.6, 0.3],
            [0.6, 0.22],
          ],
          14,
        );
      });
      k.part("cab", "iron", (m) => {
        spring(m, c(0.45, 2.25, 0.55), c(0.45, 3.45, 0.5), 0.13, 6, 0.03);
        spring(m, c(-0.45, 2.25, 0.55), c(-0.45, 3.45, 0.5), 0.13, 6, 0.03);
      });
      k.part("cab", "straw", (m) => {
        straw(m, c(0.72, 3.45, 0.55), 0.3, 45, 7);
        straw(m, c(-1.0, 2.35, 0.55), 0.22, 25, 2);
      });
    }

    // The visor: the brow that leans out over the drum.
    k.part(
      "visor",
      "bronze",
      (m) => {
        // The roof, in four plates.
        for (const s of SIDES) {
          plate(
            m,
            fine,
            [
              brow(0, 4.12, 0.24),
              brow(s * 1.28, 3.86, 0.24),
              brow(0, 4.1, 0.95),
              brow(s * 1.3, 3.8, 0.95),
            ],
            [0, 1, 0],
          );
          plate(
            m,
            fine,
            [
              brow(0, 4.07, 0.9),
              brow(s * 1.33, 3.75, 0.9),
              brow(0, 3.92, 1.68),
              brow(s * 1.28, 3.6, 1.72),
            ],
            [0, 1, 0],
          );
        }
        for (const s of SIDES) {
          plate(
            m,
            fine,
            [
              brow(0, 4.12, 0.27),
              brow(s * 1.26, 3.86, 0.27),
              brow(0, 3.86, -0.52),
              brow(s * 1.2, 3.62, -0.34),
            ],
            [0, 1, -0.5],
            0.06,
          );
          plate(
            m,
            fine,
            [
              brow(0, 3.9, -0.52),
              brow(s * 1.2, 3.65, -0.34),
              brow(0, 3.16, -0.46),
              brow(s * 1.12, 3.1, -0.2),
            ],
            [0, 0, -1],
            s < 0 ? 0.08 : -0.03,
          );
        }
      },
      { crease: 40 },
    );
    k.part("visor", "iron", (m) => {
      beam(m, brow(0, 4.14, 0.27), brow(0, 3.9, -0.55), 0.14, 0.07);
      beam(m, brow(0, 3.9, -0.55), brow(0, 3.14, -0.49), 0.14, 0.07, { up: [0, 0, -1] });
      for (const s of SIDES) {
        beam(m, brow(0, 3.14, -0.48), brow(s * 1.13, 3.08, -0.22), 0.07, 0.11);
        rod(m, brow(s * 1.0, 3.66, 1.68), brow(s * 1.3, 3.66, 1.68), 0.07, n(8, 4));
      }
    });

    // The side plates hang from the top edge of the cab; they swing out when it is jammed.
    for (const s of SIDES) {
      const bone = s < 0 ? "doorL" : "doorR";
      const d = (h: number, z: number, out = 0): V3 =>
        from([s * 1.22, 3.55, 0.85], s * (1.34 + out), h, z);
      k.part(
        bone,
        "bronze",
        (m) => {
          const face = (z0: number, z1: number, h0: number, h1: number, out: number): void =>
            plate(
              m,
              fine,
              [d(h0, z0, out), d(h0, z1, out), d(h1, z0, out - 0.07), d(h1, z1, out - 0.07)],
              [s, 0, 0],
              0.05,
            );
          face(0.32, 1.02, 2.55, 3.56, 0.02);
          // On the left one is missing low at the back.
          face(0.98, 1.68, s < 0 ? 3.08 : 2.5, 3.6, 0.05);
          if (s > 0) face(0.6, 1.3, 2.42, 2.95, 0.085);
        },
        { crease: 40 },
      );
      k.part(bone, "iron", (m) => {
        rod(m, d(3.58, 0.3, -0.08), d(3.62, 1.7, -0.08), 0.045, n(8, 4));
        for (const z of [0.55, 1.45])
          beam(m, d(3.6, z, -0.02), d(2.75, z, 0.08), 0.1, 0.03, { up: [s, 0, 0] });
      });
    }

    // The works.
    const gear = (bone: string, r: number, teeth: number, thick: number): void =>
      k.part(bone, "bronze", (m) =>
        wheel(m, [0, 0, 0], [1, 0, 0], r, thick, {
          teeth: fine ? teeth : 0,
          spokes: fine ? 6 : 0,
          rim: fine ? r * 0.17 : r * 0.5,
          segments: 10,
        }),
      );
    gear("great", 0.6, 28, 0.11);
    gear("pinion", 0.18, 12, 0.14);
    gear("third", 0.33, 16, 0.1);
    k.part("fly", "iron", (m) => {
      ring(m, [0, 0, 0], [1, 0, 0], 0.5, 0.64, 0.17, 0, n(24, 10));
      wheel(m, [0, 0, 0], [1, 0, 0], 0.52, 0.09, { spokes: n(5, 3), rim: 0.04, segments: 8 });
    });

    // The rack of falling weights.
    k.part("rack", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, atRack(s * 1.3, 2.1, 1.85), atRack(s * 1.3, 4.14, 2.02), 0.16, 0.16, {
          bevel: 0.03,
        });
        beam(m, atRack(s * 1.3, 3.7, 1.95), atRack(s * 1.14, 3.56, 1.5), 0.1, 0.12);
        beam(m, atRack(s * 1.3, 2.18, 2.0), atRack(s * 1.14, 2.18, 1.4), 0.12, 0.14);
      }
      for (const h of [2.2, 3.98])
        beam(m, atRack(-1.45, h, 2.0), atRack(1.45, h, 2.0), 0.13, 0.16, { bevel: 0.025 });
    });
    if (fine)
      k.part("rack", "bronze", (m) => {
        for (let i = 0; i < WEIGHTS; i++)
          wheel(m, atRack((i - 2) * 0.5, 4.09, 2.0), [1, 0, 0], 0.11, 0.07, {
            spokes: 3,
            segments: 10,
            rim: 0.035,
          });
      });
    if (fine)
      k.part("rack", "rope", (m) => {
        for (const x of [-0.2, 0.2])
          m.pipe([atRack(x, 3.25, 1.05), atRack(x * 2.5, 4.16, 1.98)], 0.03, 5);
      });
    for (let i = 0; i < WEIGHTS; i++) {
      const drop = [0.55, 1.05, 0.3, 0.8, 0.45][i]!;
      k.part(`weight${i}`, "iron", (m) => weight(m, [0, -drop, 0.12], 0.17, 0.52, n(12, 4)));
      k.part(`weight${i}`, "rope", (m) =>
        m.pipe(
          [
            [0, 0.08, 0.11],
            [0, -drop - 0.04, 0.12],
          ],
          0.025,
          n(5, 3),
        ),
      );
    }

    // The levelling blade, on two arms.
    const b = (x: number, h: number, z: number): V3 => from(BLADE, x, h, z);
    k.part(
      "blade",
      "bronze",
      (m) =>
        sheet(
          m,
          (u, w) => b(-2.05 + 4.1 * u, 0.5 + w * 0.82, 2.48 + 0.3 * (w - 0.45) * (w - 0.45)),
          n(8, 3),
          n(4, 2),
          0.06,
        ),
      { crease: 45 },
    );
    k.part("blade", "iron", (m) => {
      beam(m, b(-2.08, 0.52, 2.55), b(2.08, 0.52, 2.55), 0.06, 0.16);
      beam(m, b(-2.08, 1.32, 2.6), b(2.08, 1.32, 2.6), 0.09, 0.09);
      if (fine)
        for (let i = 0; i < 13; i++) rivet(m, b(-1.92 + i * 0.32, 0.56, 2.59), [0, 0, 1], 0.04);
    });
    k.part("blade", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, b(s * 1.0, 1.75, 1.6), b(s * 1.0, 1.0, 2.44), 0.13, 0.17, { bevel: 0.03 });
        beam(m, b(s * 1.0, 2.25, 1.75), b(s * 1.0, 1.25, 2.43), 0.08, 0.1);
      }
      beam(m, b(-1.15, 1.75, 1.6), b(1.15, 1.75, 1.6), 0.13, 0.13);
    });

    // The hind legs.
    for (const s of SIDES) {
      const name = s < 0 ? "L" : "R";
      const knee: V3 = [s * 0.17, -0.85, 0.66];
      const ankle: V3 = [s * 0.06, -0.99, -0.44];
      k.part(`thigh${name}`, "ash", (m) => {
        for (const dx of [-0.13, 0.13])
          beam(m, [dx, 0, 0], add(knee, [dx * 0.8, 0, 0]), 0.16, 0.3, {
            taper: 0.75,
            up: [0, 0.6, 0.8],
            bevel: 0.04,
          });
      });
      k.part(`thigh${name}`, "bronze", (m) => {
        for (const [at, q] of [
          [[0, 0, 0], 0.27],
          [knee, 0.2],
        ] as const) {
          turned(
            m,
            add(at, [-0.27, 0, 0]),
            [1, 0, 0],
            [
              [0, 0],
              [0, q * 0.8],
              [0.04, q],
              [0.5, q],
              [0.54, q * 0.8],
              [0.54, 0],
            ],
            n(14, 6),
          );
          if (fine)
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * PI * 2;
              rivet(m, add(at, [s * 0.27, cos(a) * q * 0.6, sin(a) * q * 0.6]), [s, 0, 0], 0.035);
            }
        }
      });
      k.part(`shin${name}`, "ash", (m) => {
        beam(m, [0, 0, 0], ankle, 0.24, 0.3, { taper: 0.7, up: [0, 0, 1], bevel: 0.05 });
      });
      k.part(`shin${name}`, "bronze", (m) => {
        for (const t of [0.3, 0.75])
          beam(m, scale(ankle, t), scale(ankle, t + 0.11), 0.27 - t * 0.07, 0.32 - t * 0.09, {
            up: [0, 0, 1],
            bevel: 0.05,
          });
      });
      k.part(`shin${name}`, "iron", (m) => {
        rod(m, [s * 0.02, 0.1, 0.3], add(ankle, [0, 0.14, 0.2]), 0.04, n(8, 4));
        if (fine) spring(m, [s * 0.02, -0.1, 0.27], [s * 0.035, -0.55, 0.05], 0.09, 7, 0.022);
      });
      // A broad iron shoe with three claws; its sole is on the ground.
      k.part(`foot${name}`, "bronze", (m) => {
        turned(
          m,
          [0, 0.04, 0],
          [0, -1, 0],
          [
            [0, 0],
            [0, 0.17],
            [0.12, 0.2],
            [0.22, 0.38],
            [0.34, 0.42],
            [0.34, 0],
          ],
          n(14, 6),
        );
      });
      k.part(`foot${name}`, "iron", (m) => {
        rod(m, [-0.22, 0, 0], [0.22, 0, 0], 0.09, n(10, 5));
        for (const a of [-0.55, 0, 0.55])
          beam(
            m,
            [sin(a) * 0.3, -0.24, -cos(a) * 0.3],
            [sin(a) * 0.68, -0.31, -cos(a) * 0.68],
            0.18,
            0.1,
            { taper: 0.45 },
          );
        beam(m, [0, -0.24, 0.3], [0, -0.3, 0.55], 0.16, 0.11, { taper: 0.5 });
      });
    }
  },

  pose(p: Pose, s: State): void {
    const sway = s.lift[0]! - s.lift[1]!;
    const up = s.lift[0]! + s.lift[1]!;
    // `rear` pitches the frame and `yoke` raises the drum on its own; `drop` lowers the hips.
    let [rear, yoke, drop, roll, slide, yaw] = [0, 0, 0, 0, 0, 0];
    let [lid, doorL, doorR, lean, shake, wind, blade] = [0, 0, 0, 0, 0, 0, 0];
    switch (s.act) {
      case FoeAct.rest:
        slide = 0.22 * sin(s.time * 0.4);
        lean = -0.03 + 0.025 * sin(s.time * 0.8);
        p.rate = 4;
        break;
      case FoeAct.walk:
        lean = -0.04;
        break;
      case FoeAct.notice:
        drop = -0.08;
        lean = 0.07;
        lid = 0.18;
        p.rate = 5;
        break;
      case FoeAct.chase:
        lean = -0.12;
        lid = -0.06;
        wind = s.time * 3;
        shake = 0.006;
        break;
      case FoeAct.search:
        yaw = 0.22 * sin(s.time * 0.55);
        lean = 0.04;
        lid = 0.15 + 0.1 * sin(s.time * 1.1);
        p.rate = 4;
        break;
      case FoeAct.stagger: {
        const e = exp(-s.since * 1.3);
        rear = 0.17 * e;
        drop = 0.22 * e;
        roll = 0.11 * sin(s.since * 7) * e;
        lid = 0.4 * e;
        doorL = 0.35 * e * abs(sin(s.since * 9));
        doorR = 0.35 * e * abs(cos(s.since * 8));
        p.rate = 12;
        break;
      }
      case FoeAct.open:
      case FoeAct.drink:
        // Jammed: down on the left, plates hanging out, the works bare.
        roll = 0.085;
        drop = 0.3;
        rear = 0.1;
        lid = 0.75;
        doorL = 1.15;
        doorR = 0.85;
        lean = -0.05;
        shake = 0.005;
        p.rate = 5;
        break;
      case FoeAct.sleep:
        drop = 0.72;
        rear = 0.34;
        yoke = -0.03;
        lean = -0.4;
        lid = -0.12;
        doorL = 0.12;
        blade = -0.2;
        p.rate = 4;
        break;
      case FoeAct.move:
        if (s.move === "roll") {
          const t = s.since;
          const full = 62 / 60;
          wind = t < full ? 7 * t * t : 7 * full * full + 14 * full * (t - full);
          if (s.stage === 0) {
            // Rears the yoke and lets the drum run free in the air.
            const a = smooth(s.done * 1.6);
            yoke = 0.27 * a;
            rear = 0.14 * a;
            drop = 0.3 * a;
            lid = 0.3 * a;
            shake = 0.02 * s.done;
            p.rate = 7;
          } else if (s.stage === 1) {
            lean = -0.24;
            drop = 0.12;
            lid = -0.15;
            shake = 0.022;
            blade = 0.12;
            p.rate = 24;
          } else {
            const tired = 1 - smooth((s.done - 0.55) / 0.45);
            drop = 0.3 * tired;
            lean = 0.06 * tired;
            lid = 0.35 * tired;
            doorL = 0.3 * tired;
            p.rate = 5;
          }
        } else if (s.stage === 0) {
          // Stamp: the whole drum up over its head.
          const a = smooth(s.done * 1.35);
          rear = 0.4 * a;
          yoke = 0.2 * a;
          drop = 0.12 * a;
          lid = 0.25 * a;
          p.rate = 8;
        } else if (s.stage === 1) {
          lean = -0.18;
          drop = 0.16;
          lid = -0.2;
          p.rate = 34;
        } else {
          const back = 1 - smooth(s.done * 1.2 - 0.2);
          drop = 0.28 * back;
          lean = -0.14 * back;
          doorL = 0.4 * back * back;
          doorR = 0.3 * back * back;
          p.rate = 7;
        }
        break;
    }
    const jolt = s.jolt * sin(s.time * 38);
    p.move("hips", -0.07 * sway, -drop - 0.05 * up + abs(sin(s.time * 29)) * shake, 0);
    p.turn("hips", rear, yaw, roll + 0.035 * sway + 0.012 * jolt);
    p.turn("yoke", yoke, 0, 0);
    // What the hips come down, the yoke gives back, so the drum stays on the ground.
    const sunk = drop + 0.05 * up - 2.2 * sin(rear);
    p.move("yoke", 0, rear > 0.02 ? max(0, sunk) : sunk, -slide);
    p.turn("cab", lean + 0.04 * s.jolt, 0, 0.03 * jolt - 0.03 * sway);
    p.turn("visor", lid + 0.12 * jolt, 0, 0);
    p.turn("doorL", 0, 0, -doorL - 0.12 * abs(jolt));
    p.turn("doorR", 0, 0, doorR + 0.12 * abs(jolt));
    p.turn("rack", -lean * 0.3, 0, 0.02 * sway);
    p.turn("blade", blade - rear * 0.55, 0, 0);
    p.move("blade", 0, drop * 0.9 + rear * 0.7, 0);
    const rolled = s.walked + slide;
    p.spin("drum", -rolled / R - wind, 0, 0);
    const works = s.time * (s.act === FoeAct.sleep ? 0 : 0.35) + s.walked + wind;
    p.spin("great", -works, 0, 0);
    p.spin("pinion", works * 3.2, 0, 0);
    p.spin("third", works * 1.8, 0, 0);
    p.spin("fly", works * 2.4 * min(1, 0.5 + abs(s.speed)), 0, 0);
    for (let i = 0; i < WEIGHTS; i++)
      p.move(`weight${i}`, 0, 0.14 * sin(s.time * 0.21 + i * 1.7) - (drop > 0.5 ? 0.35 : 0), 0);
  },
};
