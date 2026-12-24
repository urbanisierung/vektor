/**
 * The Rake: it raked weed off the shore. A small body high on a wading bird's legs under a ragged rain roof, one
 * immense jointed arm over its shoulder with a hay rake wider than a door, and a short one with a hook and a stone.
 */
import { FoeAct } from "@vektor/longshadow-wasm";
import { add, type Mesher, mix, type V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine, Stuff } from "./rig";
import {
  beam,
  blade,
  chain,
  chance,
  curve,
  ring,
  rivet,
  rivets,
  rod,
  sheet,
  spring,
  straw,
  turned,
  weight,
  wheel,
} from "./shapes";

const [sin, cos, min, max, hypot, PI] = [
  Math.sin,
  Math.cos,
  Math.min,
  Math.max,
  Math.hypot,
  Math.PI,
];
const SIDES = [-1, 1] as const;

const HIPS: V3 = [0, 3.74, 0.1];
const hip = (s: number): V3 => [s * 0.48, 3.72, 0.1];
const knee = (s: number): V3 => [s * 0.64, 2.04, 0.86];
const ankle = (s: number): V3 => [s * 0.74, 0.24, 0.12];
const TRUNK: V3 = [0, 3.88, 0.15];
const SHOULDER: V3 = [0.72, 4.68, 0.36];
const ELBOW: V3 = [1.58, 7.34, 1.76];
const WRIST: V3 = [0.5, 6.02, -2.24];
const SMALL: V3 = [-0.66, 4.62, 0.18];
const SMALL_ELBOW: V3 = [-1.16, 3.86, 0.5];
const SMALL_HAND: V3 = [-1.12, 3.42, -0.34];
const ROOF: V3 = [-0.34, 5.4, -0.05];

const rel = (p: V3, from: V3): V3 => [p[0] - from[0], p[1] - from[1], p[2] - from[2]];

const dome = (u: number, v: number): V3 => [
  (u - 0.5) * (0.92 - v * 0.2),
  -v * 0.88,
  0.04 + sin(u * PI) * 0.22 * (1 - v * 0.3) - v * 0.14,
];

const edge = (a: number): number => 1.36 + 0.14 * sin(a * 3 + 1) + 0.09 * sin(a * 7);
const cone = (a: number, v: number): V3 => {
  const r = 0.1 + (edge(a) - 0.1) * (1 - v);
  return [sin(a) * r, 0.8 * v ** 0.75 - 0.06 * (1 - v) * (1 + sin(a * 5)), -cos(a) * r];
};

export const rake: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    k.stride = 2.1;
    const seg = fine ? 10 : 5;
    const gear: typeof wheel = (m, at, axis, r, thick, look) => {
      if (fine) wheel(m, at, axis, r, thick, look);
      else ring(m, at, axis, r * 0.65, r, thick, 0, 6);
    };
    const pipe = (bone: string, stuff: Stuff, path: readonly V3[], r: number, to?: string): void =>
      k.part(
        bone,
        stuff,
        (m) => m.pipe(path, r, fine ? 5 : 3),
        to === undefined ? {} : { to: k.of(to) },
      );
    const pin = (m: Mesher, at: V3, r: number, wide: number, axis: 0 | 2 = 0): void =>
      turned(
        m,
        axis ? [at[0], at[1], at[2] - wide / 2] : [at[0] - wide / 2, at[1], at[2]],
        axis ? [0, 0, 1] : [1, 0, 0],
        [
          [0, 0],
          [0, r * 0.72],
          [r * 0.2, r],
          [wide - r * 0.2, r],
          [wide, r * 0.72],
          [wide, 0],
        ],
        seg,
      );

    k.bone("hips", null, HIPS);
    k.bone("trunk", "hips", TRUNK);
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.bone(`thigh${n}`, "hips", hip(s), true);
      k.bone(`shin${n}`, `thigh${n}`, knee(s), true);
      k.bone(`foot${n}`, `shin${n}`, ankle(s));
      k.leg(`thigh${n}`, `shin${n}`, `foot${n}`, s < 0 ? 0 : 1, [0, 0, 1]);
    }
    k.bone("upper", "trunk", SHOULDER, true);
    k.bone("fore", "upper", ELBOW, true);
    k.bone("head", "fore", WRIST, true);
    k.arm("upper", "fore", "head", [0.25, 1, 0.6]);
    k.bone("small", "trunk", SMALL, true);
    k.bone("smallFore", "small", SMALL_ELBOW, true);
    k.bone("hook", "smallFore", SMALL_HAND);
    k.bone("stone", "hook", add(SMALL_HAND, [0, -0.1, -0.06]));
    k.hang("stone");
    k.bone("roof", "trunk", ROOF, true);
    k.bone("lid", "trunk", [0, 4.86, 0.66], true);
    k.bone("drum", "trunk", [0, 4.34, 0.3]);
    k.bone("gear", "trunk", [0.36, 4.68, 0.42]);
    k.bone("ballast", "trunk", [0, 4.1, 1.45], true);
    k.hang("ballast");
    k.bone("weedL", "head", add(WRIST, [-0.7, -0.4, 0]));
    k.bone("weedR", "head", add(WRIST, [0.55, -0.4, 0]));
    k.hang("weedL");
    k.hang("weedR");

    // The hips: a short stout axle tree.
    k.part("hips", "ash", (m) => beam(m, [-0.44, 0, 0], [0.44, 0, 0], 0.26, 0.24, { bevel: 0.05 }));
    k.part("hips", "bronze", (m) => {
      for (const s of SIDES) pin(m, [s * 0.48, -0.02, 0], 0.2, 0.22);
      pin(m, [0, 0.06, 0.02], 0.22, 0.3, 2);
    });

    // The body: a small open frame, tail booms for the stones, the works inside.
    const t = (p: V3): V3 => rel(p, TRUNK);
    k.part("trunk", "ash", (m) => {
      for (const s of SIDES) {
        const x = s * 0.42;
        beam(m, t([x * 0.7, 3.86, -0.2]), t([x, 4.92, -0.36]), 0.1, 0.11);
        beam(m, t([x * 0.7, 3.86, 0.5]), t([x, 4.92, 0.66]), 0.1, 0.11);
        for (const [y, z] of [
          [3.92, 0],
          [4.9, 0.04],
        ] as const)
          beam(
            m,
            t([x * (y > 4 ? 1 : 0.72), y, z - 0.42]),
            t([x * (y > 4 ? 1 : 0.72), y, z + 0.68]),
            0.09,
            0.11,
          );
        // Booms back to the ballast, and a stay up to their ends.
        beam(m, t([x * 0.8, 3.98, 0.5]), t([x * 0.55, 4.1, 1.5]), 0.09, 0.12, { taper: 0.7 });
      }
      for (const [y, z] of [
        [3.92, -0.34],
        [3.92, 0.6],
        [4.9, -0.36],
        [4.9, 0.68],
      ] as const)
        beam(m, t([-0.46, y, z]), t([0.46, y, z]), 0.08, 0.1);
      // Out to the great shoulder, and the post for the roof.
      beam(m, t([-0.66, 4.62, 0.18]), t([0.7, 4.68, 0.36]), 0.15, 0.17);
      beam(m, t([-0.1, 4.9, -0.05]), t([-0.1, 5.55, -0.05]), 0.13, 0.13, { taper: 0.7 });
    });
    k.part("trunk", "ash", (m) => {
      if (!fine) return;
      // Boards on the flanks, one gone and one slipped.
      for (const [s, z, tilt] of [
        [-1, -0.18, 0],
        [-1, 0.08, 0.02],
        [-1, 0.34, 0],
        [1, -0.18, 0],
        [1, 0.34, 0.16],
      ] as const)
        beam(m, t([s * 0.37, 3.94, z]), t([s * 0.47, 4.7, z + tilt]), 0.035, 0.22, {
          up: [0, 0, 1],
          bevel: 0.006,
        });
    });
    k.part("trunk", "bronze", (m) => {
      pin(m, t([SHOULDER[0], SHOULDER[1], SHOULDER[2]]), 0.25, 0.36);
      pin(m, t(SMALL), 0.15, 0.22);
      // Breastplate.
      sheet(
        m,
        (u, v) =>
          t([(0.5 - u) * (0.56 + v * 0.28), 3.95 + v * 0.8, -0.4 - sin(u * PI) * 0.2 - v * 0.04]),
        fine ? 8 : 3,
        fine ? 5 : 2,
        0.016,
      );
      if (fine) {
        for (const v of [4.0, 4.7])
          rivets(m, t([-0.22, v, -0.55]), t([0.22, v, -0.55]), 5, [0, 0, -1], 0.022);
      }
    });
    k.part("trunk", "iron", (m) => {
      rod(m, t([-0.46, 4.34, 0.3]), t([0.46, 4.34, 0.3]), 0.035, seg);
      for (const s of SIDES)
        rod(m, t([s * 0.42, 4.9, 0.66]), t([s * 0.24, 4.14, 1.48]), 0.018, fine ? 6 : 3);
      rod(m, t([-0.3, 4.1, 1.45]), t([0.3, 4.1, 1.45]), 0.04, fine ? 8 : 4);
    });
    k.part("drum", "bronze", (m) => {
      for (const x of [-0.24, 0.24])
        gear(m, [x, 0, 0], [1, 0, 0], 0.3, 0.05, {
          teeth: fine && x > 0 ? 18 : 0,
          spokes: 4,
          segments: 12,
        });
    });
    k.part("drum", "rope", (m) =>
      turned(
        m,
        [-0.21, 0, 0],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.19],
          [0.42, 0.19],
          [0.42, 0],
        ],
        seg,
      ),
    );
    k.part("gear", "bronze", (m) =>
      gear(m, [0, 0, 0], [1, 0, 0], 0.17, 0.05, {
        teeth: fine ? 12 : 0,
        spokes: 3,
        segments: 8,
      }),
    );
    k.part("ballast", "iron", (m) => rod(m, [0, 0, 0], [0, -0.3, 0], 0.025, fine ? 6 : 3));
    k.part("ballast", "bronze", (m) => {
      if (fine) {
        weight(m, [-0.17, -0.25, 0], 0.19, 0.5, 10);
        weight(m, [0.19, -0.3, 0.02], 0.16, 0.36, 10);
      } else beam(m, [0, -0.3, 0], [0, -0.85, 0], 0.6, 0.36);
    });

    // The back: a domed door over the works, hinged at the top.
    k.part(
      "lid",
      "bronze",
      (m) => {
        sheet(m, dome, fine ? 8 : 3, fine ? 6 : 2, 0.018);
        if (fine)
          for (const v of [0.08, 0.9])
            for (let i = 0; i < 5; i++) rivet(m, dome(0.1 + i * 0.2, v), [0, 0, 1], 0.024);
      },
      { crease: 50 },
    );
    if (fine) k.part("trunk", "straw", (m) => straw(m, t([-0.28, 3.98, 0.1]), 0.3, 60, 21));

    // The roof: beaten sheets on ribs, ragged at the edge, some of them gone.
    const sheets = 11;
    k.part(
      "roof",
      "bronze",
      (m) => {
        for (let i = 0; i < sheets; i++) {
          if (i === 3) continue;
          const [a, b] = [(i / sheets) * PI * 2, ((i + 1.06) / sheets) * PI * 2];
          // Torn short, or broken off half way down.
          const from = i === 7 ? 0.45 : chance(i) * 0.12;
          const lay = (i % 2) * 0.022;
          sheet(
            m,
            (u, v) => {
              const torn = fine && v === 0 ? 0.07 * chance(i * 13 + u * 4) : 0;
              const p = cone(a + (b - a) * u, from + torn + (1 - from - torn) * v);
              return [p[0], p[1] + lay, p[2]];
            },
            fine ? 4 : 1,
            fine ? 4 : 2,
            0.014,
          );
          if (fine)
            for (const v of [0.2, 0.62]) {
              const p = cone(a + (b - a) * 0.08, max(v, from + 0.05));
              rivet(m, [p[0], p[1] + lay + 0.004, p[2]], [p[0] * 0.5, 1, p[2] * 0.5], 0.028);
            }
        }
        turned(
          m,
          [0, 0.76, 0],
          [0, 1, 0],
          [
            [0, 0],
            [0, 0.2],
            [0.08, 0.17],
            [0.14, 0.07],
            [0.3, 0.05],
            [0.34, 0],
          ],
          seg,
        );
      },
      { crease: 40 },
    );
    k.part("roof", "ash", (m) => {
      for (let i = 0; i < (fine ? sheets : 5); i++) {
        const a = (i / (fine ? sheets : 5)) * PI * 2 + 0.03;
        const low = cone(a, 0.04);
        beam(m, [low[0] * 1.04, low[1] - 0.06, low[2] * 1.04], [0, 0.68, 0], 0.055, 0.07);
        if (fine && i % 3 === 0) beam(m, [0, 0.2, 0], mix([0, 0.68, 0], low, 0.6), 0.05, 0.05);
      }
    });
    if (fine)
      k.part("roof", "straw", (m) => {
        straw(m, [0.2, 0.74, 0.15], 0.3, 50, 31);
        for (const a of [0.6, 2.4, 4.1, 5.3])
          straw(m, add(cone(a, 0.05), [0, -0.1, 0]), 0.2, 24, a * 10, 1.1);
      });

    // The great arm: two spars each, braced, bound, and a rope from the drum to work it.
    const up = rel(ELBOW, SHOULDER);
    const out = rel(WRIST, ELBOW);
    const spar = (bone: string, to: V3, half: number, fat: number, rungs: number): void => {
      k.part(bone, "ash", (m) => {
        for (const s of SIDES)
          beam(m, [s * half, 0, 0], add(to, [s * half * 0.55, 0, 0]), fat, fat * 1.4, {
            taper: 0.75,
            bevel: fat * 0.2,
          });
        for (let i = 1; i <= (fine ? rungs : 2); i++) {
          const at = i / ((fine ? rungs : 2) + 1);
          const w = half * (1 - 0.45 * at) + 0.05;
          const p = mix([0, 0, 0], to, at);
          beam(m, add(p, [-w, 0, 0]), add(p, [w, 0, 0]), 0.07, 0.07);
        }
      });
      const mid = add(mix([0, 0, 0], to, 0.5), [
        0,
        bone === "upper" ? 0.14 : 0.46,
        bone === "upper" ? 0.3 : 0,
      ]);
      k.part(bone, "iron", (m) => {
        rod(m, [0, 0.12, 0.06], mid, 0.018, fine ? 6 : 3);
        rod(m, mid, add(to, [0, 0.09, 0.05]), 0.018, fine ? 6 : 3);
        rod(m, mix([0, 0, 0], to, 0.5), mid, 0.028, fine ? 6 : 3);
      });
      if (fine) {
        k.part(bone, "leather", (m) => {
          for (const at of [0.12, 0.7]) {
            const w = half * (1 - 0.45 * at) * 2 + fat;
            beam(m, mix([0, 0, 0], to, at), mix([0, 0, 0], to, at + 0.045), w, fat * 1.6);
          }
        });
        k.part(bone, "bronze", (m) => {
          for (const at of [0.04, 0.34, 0.92])
            for (const s of SIDES) {
              const p = add(mix([0, 0, 0], to, at), [s * half * (1 - 0.45 * at), 0, 0]);
              beam(m, p, add(p, mix([0, 0, 0], to, 0.06)), fat * 1.2, fat * 1.6);
              rivet(m, add(p, [s * fat * 0.62, 0, 0]), [s, 0, 0], 0.03);
            }
        });
      }
    };
    spar("upper", up, 0.17, 0.13, 6);
    spar("fore", out, 0.12, 0.11, 7);
    k.part("upper", "bronze", (m) => {
      pin(m, [0, 0, 0], 0.2, 0.56);
      gear(m, [0.34, 0, 0], [1, 0, 0], 0.34, 0.07, {
        teeth: fine ? 20 : 0,
        spokes: 4,
        segments: 12,
      });
    });
    k.part("fore", "bronze", (m) => {
      pin(m, [0, 0, 0], 0.17, 0.52);
      gear(m, [-0.28, 0, 0], [1, 0, 0], 0.24, 0.06, { spokes: 4, segments: 14 });
    });
    if (fine) {
      k.part("fore", "straw", (m) => straw(m, [0, 0.16, -0.16], 0.24, 60, 41));
      k.part("fore", "iron", (m) =>
        spring(
          m,
          add(mix([0, 0, 0], out, 0.04), [0, -0.17, 0]),
          add(mix([0, 0, 0], out, 0.28), [0, -0.13, 0]),
          0.07,
          6,
          0.014,
        ),
      );
    }
    pipe(
      "trunk",
      "rope",
      [t([0.1, 4.52, 0.42]), t(add(mix(SHOULDER, ELBOW, 0.82), [-0.18, 0, 0]))],
      0.022,
      "upper",
    );
    pipe(
      "upper",
      "rope",
      [add(mix([0, 0, 0], up, 0.82), [-0.18, 0, 0]), add(up, [-0.3, 0.2, -0.1])],
      0.022,
      "fore",
    );
    pipe(
      "fore",
      "rope",
      [[-0.28, 0.24, -0.06], add(mix([0, 0, 0], out, 0.9), [0, 0.1, 0])],
      0.02,
      "head",
    );

    // The rake: a heavy bar, curved iron tines, stays from the wrist, weed that never dried off.
    const wide = 1.22;
    k.part("head", "bronze", (m) => {
      pin(m, [0, 0, 0], 0.13, 0.36);
      for (const s of SIDES)
        beam(m, [s * 0.12, 0, 0], [s * 0.12, -0.24, 0], 0.07, 0.17, { up: [1, 0, 0] });
    });
    k.part("head", "ash", (m) =>
      beam(m, [-wide, -0.27, 0], [wide, -0.27, 0], 0.16, 0.15, { bevel: 0.035 }),
    );
    k.part("head", "iron", (m) => {
      for (const s of SIDES) {
        rod(m, [s * 0.14, 0, 0.02], [s * 0.92, -0.24, 0.05], 0.022, fine ? 6 : 3);
        ring(m, [s * (wide - 0.03), -0.27, 0], [1, 0, 0], 0.05, 0.125, 0.07, 0, fine ? 10 : 5);
      }
    });
    k.part(
      "head",
      "iron",
      (m) => {
        for (let i = 0; i < 11; i++) {
          const x = -wide + 0.1 + (i * (wide * 2 - 0.2)) / 10;
          const long = i === 7 ? 0.5 : 1 - 0.08 * chance(i * 3);
          const bent = (chance(i * 7) - 0.5) * 0.07;
          const path: V3[] = [
            [x, -0.3, -0.02],
            [x + bent * 0.3, -0.3 - 0.3 * long, -0.13 * long],
            [x + bent * 0.6, -0.3 - 0.56 * long, -0.09 * long],
            [x + bent, -0.3 - 0.68 * long, 0.12 * long],
          ];
          blade(m, fine ? curve(path, 3) : path, [0, 0, 1], (at) => 0.075 * (1 - at * 0.9), 0.034);
        }
      },
      { crease: 28 },
    );
    if (fine) {
      k.part("head", "bronze", (m) => {
        for (let i = 0; i < 11; i++) {
          const x = -wide + 0.1 + (i * (wide * 2 - 0.2)) / 10;
          beam(m, [x, -0.185, 0], [x, -0.365, 0], 0.09, 0.18, { up: [0, 0, 1] });
        }
      });
      k.part("head", "straw", (m) => {
        straw(m, [-0.34, -0.42, 0], 0.2, 40, 51, 0.8);
        straw(m, [0.92, -0.5, 0], 0.22, 40, 52, 0.9);
      });
    }
    for (const n of ["weedL", "weedR"] as const) {
      const long = n === "weedL" ? 0.8 : 0.55;
      k.part(n, "straw", (m) => {
        for (let i = 0; i < (fine ? 12 : 3); i++) {
          const c = (j: number): number => chance(i * 11 + j + long * 9) - 0.5;
          const [x, z] = [c(1) * 0.36, c(2) * 0.14];
          const low: V3 = [x * 1.5 + c(3) * 0.1, -long * (0.7 + c(4) * 0.6), z * 2];
          const path: V3[] = [[x * 0.4, 0.14, z], [x, -0.1, z * 1.8], low];
          blade(m, path, [1, 0, c(5)], (at) => 0.035 * (1 - at * 0.8), 0.004);
        }
      });
    }

    // The short arm: a hook for the heaps, and a stone against the great one's weight.
    const e = rel(SMALL_ELBOW, SMALL);
    const h = rel(SMALL_HAND, SMALL_ELBOW);
    k.part("small", "ash", (m) => beam(m, [0, 0, 0], e, 0.12, 0.13, { taper: 0.8 }));
    k.part("small", "bronze", (m) => pin(m, e, 0.11, 0.22));
    k.part("smallFore", "ash", (m) => beam(m, [0, 0, 0], h, 0.1, 0.11, { taper: 0.8 }));
    k.part("hook", "bronze", (m) => pin(m, [0, 0, 0], 0.09, 0.18));
    k.part("hook", "iron", (m) =>
      blade(
        m,
        curve(
          [
            [0, 0, 0],
            [0, 0.02, -0.34],
            [0, -0.12, -0.6],
            [0, -0.36, -0.62],
            [0, -0.46, -0.42],
          ],
          fine ? 4 : 1,
        ),
        [0, -0.6, 0.8],
        (at) => 0.1 * (1 - at * 0.85),
        0.04,
      ),
    );
    k.part("stone", "iron", (m) => {
      if (fine)
        chain(
          m,
          [
            [0, 0, 0],
            [0, -0.66, 0],
          ],
          0.11,
        );
      else
        m.pipe(
          [
            [0, 0, 0],
            [0, -0.66, 0],
          ],
          0.016,
          3,
        );
    });
    k.part("stone", "bronze", (m) => {
      if (fine) weight(m, [0, -0.66, 0], 0.17, 0.38, 10);
      else beam(m, [0, -0.66, 0], [0, -1.1, 0], 0.3, 0.3);
    });

    // Legs: long and thin, two laths and their ties, three long toes and a spur.
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const down = rel(knee(s), hip(s));
      const shin = rel(ankle(s), knee(s));
      const leg = (bone: string, to: V3, half: number, fat: number): void => {
        k.part(bone, "ash", (m) => {
          for (const x of SIDES)
            beam(m, [x * half, 0, 0], add(to, [x * half * 0.5, 0, 0]), fat, fat * 1.5, {
              up: [0, 0, 1],
              taper: 0.75,
              bevel: fat * 0.2,
            });
          for (let i = 1; i < (fine ? 6 : 2); i++) {
            const at = i / (fine ? 6 : 2);
            const w = half * (1 - 0.5 * at) + 0.04;
            const p = mix([0, 0, 0], to, at);
            beam(m, add(p, [-w, 0, 0]), add(p, [w, 0, 0]), 0.05, 0.055);
          }
        });
        if (!fine) return;
        k.part(bone, "bronze", (m) => {
          for (const at of [0.08, 0.92]) {
            const w = half * (1 - 0.5 * at) * 2 + fat + 0.03;
            beam(m, mix([0, 0, 0], to, at - 0.03), mix([0, 0, 0], to, at + 0.03), w, fat * 1.7, {
              up: [0, 0, 1],
            });
          }
        });
      };
      leg(`thigh${n}`, down, 0.11, 0.085);
      leg(`shin${n}`, shin, 0.075, 0.07);
      k.part(`thigh${n}`, "bronze", (m) => pin(m, down, 0.15, 0.3));
      if (fine) {
        k.part(`shin${n}`, "iron", (m) => {
          const stay: V3 = [0, -0.34, 0.26];
          rod(m, [0, 0.12, 0.08], stay, 0.016, 6);
          rod(m, stay, add(shin, [0, 0.16, 0.04]), 0.016, 6);
          rod(m, mix([0, 0, 0], shin, 0.22), stay, 0.022, 6);
          if (s < 0) spring(m, mix(stay, shin, 0.1), mix(stay, shin, 0.34), 0.05, 6, 0.011);
        });
        k.part(`thigh${n}`, "iron", (m) =>
          rod(m, [0, 0.14, -0.14], add(down, [0, 0.14, -0.04]), 0.016, 6),
        );
      }
      k.part(`foot${n}`, "bronze", (m) => pin(m, [0, 0, 0], 0.11, 0.24));
      k.part(`foot${n}`, "ash", (m) => {
        for (const a of [-0.6, 0, 0.6])
          beam(m, [0, -0.08, 0], [sin(a) * 0.6, -0.195, -cos(a) * 0.66], 0.095, 0.08, {
            taper: 0.45,
          });
        beam(m, [0, -0.08, 0], [0, -0.195, 0.38], 0.08, 0.07, { taper: 0.5 });
      });
    }
  },

  pose(p: Pose, s: State): void {
    const t = s.time;
    const breath = sin(t * 0.7 + s.own * 6);
    const pace = min(1, s.speed / 2.2);
    const sway = s.lift[0]! - s.lift[1]!;
    let [drop, fwd, shift, roll] = [0.03 + 0.14 * pace, 0, -0.1 * sway, 0.06 * sway];
    let [lean, twist, pitch] = [-0.1 * pace + 0.012 * breath, 0.08 * sway, 0];
    // The great arm by its joints, the tilt of the rake, the short arm, the door on its back, the roof.
    let [upper, fore, tip, small, smallFore] = [0.015 * breath, -0.02 * breath, 0, 0.14 * sway, 0];
    let [lid, nod] = [0.02 * sway, 0];

    switch (s.act) {
      case FoeAct.rest: {
        // Still raking: the head goes far out, comes down, and is drawn slowly home.
        const c = (t * 0.11 + s.own) % 1;
        const out = c < 0.35 ? c / 0.35 : c < 0.75 ? 1 - (c - 0.35) / 0.4 : 0;
        const down = c < 0.2 ? 0 : c < 0.35 ? (c - 0.2) / 0.15 : c < 0.75 ? 1 : (1 - c) / 0.25;
        p.reach(0, 0.4, 5.6 - 4.5 * down, -2.6 - 2.3 * out, 1);
        [lean, drop] = [-0.14 - 0.2 * down, 0.1 + 0.3 * down];
        tip = -0.25 * down;
        small = 0.15 * sin(t * 0.5);
        p.rate = 4;
        break;
      }
      case FoeAct.walk:
        fore = 0.03 * sway;
        break;
      case FoeAct.notice:
        // Stands to its full height and holds still; the roof lifts.
        [drop, lean, upper, fore] = [-0.02, 0.07, 0.08, 0.24];
        [small, smallFore, nod] = [0.4, 0.5, 0.08];
        p.rate = 5;
        break;
      case FoeAct.chase:
        [upper, fore, lean] = [-0.1, -0.06, lean - 0.12];
        [drop, small] = [drop + 0.15, small + 0.25];
        break;
      case FoeAct.search:
        twist = 0.55 * sin(t * 0.55);
        [upper, fore, tip] = [-0.15, -0.25 - 0.1 * sin(t * 1.1), -0.3];
        [lean, nod] = [-0.25, -0.1];
        p.rate = 4;
        break;
      case FoeAct.stagger: {
        const hit = Math.exp(-s.since * 1.3);
        [drop, fwd, roll] = [0.8 * hit + 0.1, -0.4 * hit, 0.12 * sin(s.since * 7) * hit];
        [lean, twist] = [0.35 * hit, 0.3 * sin(s.since * 5) * hit];
        [upper, fore, tip] = [0.35 * hit, 0.5 * hit, 0.6 * sin(s.since * 8) * hit];
        [small, lid, nod] = [0.8 * hit, 0.5 * hit, 0.3 * hit];
        p.rate = 12;
        break;
      }
      case FoeAct.open:
        // The rake is fast in the ground and its own arm has dragged it down.
        [drop, fwd, lean] = [1.85, 0.55, -0.78 + 0.02 * breath];
        p.reach(0, 0.55, 1.03, -4.9, 1);
        [tip, small, smallFore] = [0, -0.4, -0.3];
        [lid, nod] = [1, 0.55];
        p.rate = 5;
        break;
      case FoeAct.drink:
      case FoeAct.sleep:
        // Folded like a heron: down between its knees, the rake laid on the sand before it.
        [drop, fwd, lean] = [2.3, -0.2, -0.16];
        [upper, fore, tip] = [0.42, -1.07, 0.5];
        [small, smallFore, nod] = [-0.25, 0.4, -0.16];
        p.rate = 3;
        break;
      case FoeAct.move: {
        const { stage, done } = s;
        const back = 1 - done;
        if (s.move === "stamp") {
          if (stage === 0) {
            const u = min(1, done * 1.4);
            [drop, roll, shift] = [-0.45 * u, 0.75 * u, -0.34 * u];
            [upper, fore, small] = [0.1 * u, 0.3 * u, 0.7 * u];
            p.rate = 7;
          } else if (stage === 1) {
            [drop, lean, small, lid] = [0.9, -0.22, -0.2, 0.3];
            p.rate = 28;
          } else {
            [drop, lean] = [0.8 * back, -0.2 * back];
            p.rate = 4;
          }
          break;
        }
        const [ax, az] = [s.aim[0]!, s.aim[2]!];
        const far = hypot(ax, az) || 1;
        const length = min(far, 10);
        const [ux, uz] = [ax / far, az / far];
        const toward = max(-0.8, min(0.8, Math.atan2(-ax, -az)));
        const ground = max(0, s.aim[1]!) + 0.98;
        // How much it has to throw itself after the rake.
        const near = min(1, max(0, (length - 4) / 5));
        if (stage === 0) {
          const u = min(1, done * 1.6);
          p.reach(0, 0.4, 8.9, 0.7, u);
          [lean, twist, drop, fwd] = [0.24 * u, toward * u, 0.1 * u, -0.45 * u];
          [tip, small, smallFore, nod] = [1.1 * u, 0.9 * u, 0.6 * u, 0.16 * u];
          p.rate = 6;
        } else if (stage === 1) {
          p.reach(0, ux * length, ground, uz * length, 1);
          [lean, twist] = [-0.45 - 0.55 * near, toward];
          [drop, fwd] = [0.9 + 0.8 * near, 0.5 + 1.3 * near];
          [tip, small, nod] = [0, -0.5, -0.2];
          // The tines stay upright however far it bends.
          p.rate = 26;
        } else {
          // Stuck a moment, then dragged home through the sand.
          const drag = max(0, (done - 0.25) / 0.75);
          const home = max(0, 1 - drag * 1.5);
          const d = length + (min(length, 3.4) - length) * min(1, drag * 1.3);
          p.reach(
            0,
            ux * d,
            ground + 3.6 * max(0, drag - 0.6) ** 2 * 6,
            uz * d,
            1 - max(0, drag - 0.7) / 0.3,
          );
          [lean, twist] = [(-0.45 - 0.55 * near) * home - 0.12, toward * home];
          [drop, fwd] = [(0.9 + 0.8 * near) * home + 0.15, (0.5 + 1.3 * near) * home];
          p.rate = 5;
        }
        break;
      }
    }

    p.move("hips", shift, -drop, -fwd);
    p.turn("hips", 0, twist * 0.35, roll);
    p.turn("trunk", lean, twist * 0.65, -roll * 0.8 - 0.04 * sway);
    p.turn("upper", upper, 0, 0);
    p.turn("fore", fore, 0, 0);
    pitch = p.turned("trunk", 0) + upper + fore;
    p.turn("head", tip - pitch, 0, -p.turned("hips", 2) - p.turned("trunk", 2));
    p.turn("small", small, 0, -0.1 * small);
    p.turn("smallFore", smallFore, 0, 0);
    p.turn("roof", nod - lean * 0.6, 0.02 * breath, -roll * 0.2 + 0.03 * sin(t * 1.3) * (1 + pace));
    p.turn("lid", -1.75 * lid, 0, 0);

    const wind = s.walked * 1.2 + t * 0.16 + (s.act === FoeAct.move ? s.since * 2.6 : 0);
    p.spin("drum", wind, 0, 0);
    p.spin("gear", -wind * 1.76, 0, 0);
    if (s.jolt > 0) {
      p.turn("trunk", 0.16 * s.jolt, 0.08 * sin(t * 37) * s.jolt, 0);
      p.turn("roof", 0.2 * sin(t * 31) * s.jolt, 0, 0.16 * sin(t * 43) * s.jolt);
      p.turn("lid", -0.4 * s.jolt, 0, 0);
    }
  },
};
