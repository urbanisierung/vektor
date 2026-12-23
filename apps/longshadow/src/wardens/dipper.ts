/**
 * The Dipper: it lifted water into the fields. A boat's ribs on four wading legs, a scoop wheel turning in the middle,
 * and above it a long balance beam with a box of stones behind and a great bronze pan in front.
 */
import { FoeAct } from "@vektor/longshadow-wasm";
import { add, type Mesher, mix, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine, Stuff } from "./rig";
import {
  beam,
  chain,
  curve,
  ring,
  rivet,
  rivets,
  rod,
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

const HULL: V3 = [0, 2.15, 0.1];
/** The legs: name, side, fore (-1) or aft, which take turns. */
const LEGS = [
  ["FL", -1, -1, 0],
  ["FR", 1, -1, 1],
  ["BL", -1, 1, 1],
  ["BR", 1, 1, 0],
] as const;
const hip = (s: number, f: number): V3 => [s * 0.78, 2.12, 0.1 + f * 0.82];
const knee = (s: number, f: number): V3 => [s * 1.42, 1.62, 0.1 + f * 1.12];
const ankle = (s: number, f: number): V3 => [s * 1.34, 0.17, 0.1 + f * 1.24];

/** The bearing of the balance beam, and where the sliding jib ends. */
const PIVOT: V3 = [0, 4.22, 0.2];
const JIB: V3 = [0, 5.14, -1.76];
const PAN: V3 = [0, 5.14, -2.74];
/** Along the beam, towards its tail. */
const BACK = unit(sub(PIVOT, JIB));
const along = (d: number): V3 => scale(BACK, d);
const TAIL = add(PIVOT, along(1.85));
const WHEEL: V3 = [0, 2.72, 0.15];

const rel = (p: V3, from: V3): V3 => [p[0] - from[0], p[1] - from[1], p[2] - from[2]];
/** Half the width of the boat at `z` from the middle of the hull, and how high its rim is. */
const girth = (z: number): number => 1.12 * (1 - ((z - 0.05) / 1.75) ** 2);
const rim = (z: number): number => 0.3 + 0.12 * z * z * 0.6;
/** A point of the skin: `u` 0 at the keel, 1 at the rim. */
const skin = (s: number, u: number, z: number): V3 => [
  s * (0.4 + (girth(z) - 0.4) * sin((u * PI) / 2)),
  -0.4 + (rim(z) + 0.4) * (1 - cos((u * PI) / 2)),
  z,
];

export const dipper: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    k.stride = 1.35;
    const seg = fine ? 9 : 5;
    const gear: typeof wheel = (m, at, axis, r, thick, look) => {
      if (fine) wheel(m, at, axis, r, thick, look);
      else ring(m, at, axis, r * 0.7, r, thick, 0, 7);
    };
    const pipe = (bone: string, stuff: Stuff, path: readonly V3[], r: number, to?: string): void =>
      k.part(
        bone,
        stuff,
        (m) => m.pipe(path, r, fine ? 5 : 3),
        to === undefined ? {} : { to: k.of(to) },
      );
    const pin = (m: Mesher, at: V3, r: number, wide: number, axis: V3 = [1, 0, 0]): void =>
      turned(
        m,
        sub(at, scale(axis, wide / 2)),
        axis,
        [
          [0, 0],
          [0, r * 0.75],
          [r * 0.2, r],
          [wide - r * 0.2, r],
          [wide, r * 0.75],
          [wide, 0],
        ],
        seg,
      );

    k.bone("hull", null, HULL);
    for (const [n, s, f, group] of LEGS) {
      k.bone(`thigh${n}`, "hull", hip(s, f), true);
      k.bone(`shin${n}`, `thigh${n}`, knee(s, f), true);
      k.bone(`foot${n}`, `shin${n}`, ankle(s, f));
      k.leg(`thigh${n}`, `shin${n}`, `foot${n}`, group, [s, 0.3, f * 0.45]);
    }
    k.bone("wheel", "hull", WHEEL, true);
    k.bone("cog", "hull", [0.42, 3.34, 0.6]);
    k.bone("beam", "hull", PIVOT, true);
    k.bone("jib", "beam", JIB);
    k.bone("yoke", "jib", JIB, true);
    k.bone("pan", "yoke", PAN, true);
    k.bone("water", "pan", add(PAN, [0, -0.24, 0]));
    k.bone("box", "beam", TAIL, true);
    k.hang("box");
    k.bone("bucket", "hull", [-0.92, 2.5, -0.55], true);
    k.hang("bucket");

    // The hull: two keels with the wheel between them, ribs, a few strakes, one missing.
    const ribs = fine ? [-1.2, -0.75, -0.3, 0.2, 0.7, 1.15, 1.5] : [-1.15, -0.3, 0.55, 1.4];
    k.part("hull", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, [s * 0.4, -0.42, -1.3], [s * 0.4, -0.42, 1.55], 0.13, 0.17);
        beam(m, [s * 0.4, -0.42, -1.3], [s * 0.16, 0.34, -1.72], 0.11, 0.14, { taper: 0.6 });
        beam(m, [s * 0.4, -0.42, 1.55], [s * 0.2, 0.42, 1.82], 0.11, 0.14, { taper: 0.6 });
        for (const z of ribs) {
          const n = fine ? 4 : 2;
          for (let i = 0; i < n; i++)
            beam(m, skin(s, i / n, z), skin(s, (i + 1) / n, z), 0.085, 0.085);
        }
        // Gunwale.
        for (let i = 0; i + 1 < ribs.length; i++)
          beam(m, skin(s, 1, ribs[i]!), skin(s, 1.02, ribs[i + 1]!), 0.12, 0.1);
      }
      for (const z of [-1.2, 1.15]) beam(m, skin(-1, 0.9, z), skin(1, 0.9, z), 0.12, 0.1);
    });
    k.part("hull", "ash", (m) => {
      const step = fine ? 7 : 2;
      for (const s of SIDES)
        for (const [j, u] of [0.3, 0.57, 0.82].entries()) {
          if (s > 0 && j === 1) continue;
          const end = s < 0 && j === 2 ? 0.35 : 1.4;
          for (let i = 0; i < step; i++) {
            const at = (t: number): V3 => add(skin(s, u, -1.3 + (end + 1.3) * t), [s * 0.04, 0, 0]);
            beam(m, at(i / step), at((i + 1) / step), 0.03, 0.2, {
              up: [-s * cos(u * 1.4), sin(u * 1.4), 0],
              bevel: 0.006,
            });
          }
        }
    });
    k.part("hull", "bronze", (m) => {
      for (const [, s, f] of LEGS) {
        const h = rel(hip(s, f), HULL);
        pin(m, h, 0.17, 0.3, [0, 0, 1]);
        beam(m, [s * 0.4, -0.38, h[2]], h, 0.14, 0.18);
      }
      if (!fine) return;
      for (const s of SIDES)
        for (const z of ribs) rivet(m, add(skin(s, 0.95, z), [s * 0.06, 0, 0]), [s, 0, 0], 0.028);
      // Prow plate.
      beam(m, [0, 0.18, -1.66], [0, 0.46, -1.8], 0.36, 0.08);
    });
    if (fine) {
      k.part("hull", "iron", (m) => {
        for (const s of SIDES)
          for (const f of SIDES) {
            const h = rel(hip(s, f), HULL);
            rod(m, h, [s * 0.4, 0.3, h[2] * 0.6], 0.018, 6);
            spring(
              m,
              mix(h, [s * 0.4, 0.3, h[2] * 0.6], 0.25),
              mix(h, [s * 0.4, 0.3, h[2] * 0.6], 0.75),
              0.055,
              5,
              0.012,
            );
          }
      });
      k.part("hull", "straw", (m) => {
        straw(m, [-0.68, -0.12, 0.75], 0.3, 60, 3);
        straw(m, [0.55, -0.25, -0.8], 0.2, 30, 4);
      });
    }

    // Two trestles carry the bearing high above the wheel.
    const bearing = rel(PIVOT, HULL);
    k.part("hull", "ash", (m) => {
      for (const s of SIDES) {
        const top = add(bearing, [s * 0.44, 0, 0]);
        beam(m, [s * 0.62, -0.1, -1.05], top, 0.13, 0.15, { taper: 0.75 });
        beam(m, [s * 0.62, -0.1, 0.98], top, 0.13, 0.15, { taper: 0.75 });
        beam(
          m,
          mix([s * 0.62, -0.1, -1.05], top, 0.55),
          mix([s * 0.62, -0.1, 0.98], top, 0.55),
          0.08,
          0.1,
        );
        // The wheel's own bearing.
        const axle = add(rel(WHEEL, HULL), [s * 0.5, 0, 0]);
        beam(m, [s * 0.55, -0.35, axle[2] - 0.45], axle, 0.09, 0.1);
        beam(m, [s * 0.55, -0.35, axle[2] + 0.45], axle, 0.09, 0.1);
      }
    });
    k.part("hull", "bronze", (m) => {
      for (const s of SIDES) {
        pin(m, add(bearing, [s * 0.46, 0, 0]), 0.19, 0.18);
        pin(m, add(rel(WHEEL, HULL), [s * 0.52, 0, 0]), 0.13, 0.12);
      }
    });
    k.part("hull", "iron", (m) =>
      rod(m, add(bearing, [-0.6, 0, 0]), add(bearing, [0.6, 0, 0]), 0.055, seg),
    );
    k.part("hull", "iron", (m) =>
      rod(m, rel([0.32, 3.34, 0.6], HULL), rel([0.62, 3.34, 0.6], HULL), 0.03, fine ? 6 : 3),
    );
    k.part("cog", "bronze", (m) =>
      gear(m, [0, 0, 0], [1, 0, 0], 0.26, 0.06, { teeth: fine ? 16 : 0, spokes: 4, segments: 10 }),
    );

    // The scoop wheel.
    const scoops = 10;
    k.part("wheel", "ash", (m) => {
      const n = fine ? scoops : 6;
      for (const x of [-0.27, 0.27])
        for (let i = 0; i < n; i++) {
          const [a, b] = [(i / n) * PI * 2, ((i + 1) / n) * PI * 2];
          beam(
            m,
            [x, sin(a) * 0.96, cos(a) * 0.96],
            [x, sin(b) * 0.96, cos(b) * 0.96],
            0.07,
            0.11,
            {
              up: [0, sin(a), cos(a)],
            },
          );
          if (fine && i % 2 === 0)
            beam(m, [x, 0, 0], [x, sin(a) * 0.94, cos(a) * 0.94], 0.06, 0.08);
        }
    });
    k.part(
      "wheel",
      "bronze",
      (m) => {
        const n = fine ? scoops : 6;
        for (let i = 0; i < n; i++) {
          if (i === 3) continue;
          const a = (i / n) * PI * 2;
          const out: V3 = [0, sin(a), cos(a)];
          const on: V3 = [0, cos(a), -sin(a)];
          const at = (r: number, t: number, x: number): V3 => [
            x,
            out[1] * r + on[1] * t,
            out[2] * r + on[2] * t,
          ];
          // A scoop: floor, lip and two cheeks.
          beam(m, at(0.9, -0.14, 0), at(1.14, 0.17, 0), 0.5, 0.025, { up: out, bevel: 0.004 });
          beam(m, at(0.9, -0.14, 0), at(1.13, -0.13, 0), 0.5, 0.025, { up: on, bevel: 0.004 });
          if (fine)
            for (const x of [-0.245, 0.245])
              m.face([at(0.9, -0.14, x), at(1.13, -0.13, x), at(1.14, 0.17, x)], [x, 0, 0]);
          if (fine)
            for (const x of [-0.245, 0.245])
              m.face([at(1.14, 0.17, x), at(1.13, -0.13, x), at(0.9, -0.14, x)], [-x, 0, 0]);
        }
        // Hoops that bind the rim: they make the wheel read from far.
        for (const x of [-0.27, 0.27])
          ring(m, [x, 0, 0], [1, 0, 0], 0.93, 1.02, 0.09, 0, fine ? 30 : 10);
        pin(m, [0, 0, 0], 0.19, 0.7);
        gear(m, [0.42, 0, 0], [1, 0, 0], 0.5, 0.06, {
          teeth: fine ? 26 : 0,
          spokes: 5,
          segments: 12,
        });
      },
      { crease: 30 },
    );
    k.part("wheel", "iron", (m) => rod(m, [-0.54, 0, 0], [0.56, 0, 0], 0.045, seg));

    // The balance beam: two spars with the jib sliding between them, braced by rods over a king post.
    const tail = rel(TAIL, PIVOT);
    const front = along(-1.65);
    k.part("beam", "ash", (m) => {
      for (const x of [-0.17, 0.17])
        beam(m, add(tail, [x, 0, 0]), add(front, [x, 0, 0]), 0.11, 0.2, { bevel: 0.025 });
      beam(m, [0, 0.05, 0], [0, 0.82, 0.08], 0.12, 0.14, { taper: 0.65 });
    });
    k.part("beam", "bronze", (m) => {
      pin(m, [0, 0, 0], 0.2, 0.56);
      for (const d of [1.55, -0.85, -1.55]) {
        const at = along(d);
        beam(m, add(at, along(-0.08)), add(at, along(0.08)), 0.5, 0.27, { bevel: 0.03 });
      }
      if (fine)
        rivets(
          m,
          [-0.26, front[1] + 0.05, front[2] + 0.1],
          [-0.26, front[1] - 0.05, front[2] + 0.1],
          2,
          [-1, 0, 0],
          0.025,
        );
    });
    k.part("beam", "iron", (m) => {
      const post: V3 = [0, 0.82, 0.08];
      for (const x of [-0.14, 0.14]) {
        rod(m, add(post, [x * 0.4, 0, 0]), add(front, [x, 0.12, 0]), 0.018, fine ? 6 : 3);
        rod(m, add(post, [x * 0.4, 0, 0]), add(tail, [x, 0.12, 0]), 0.018, fine ? 6 : 3);
      }
      rod(m, add(tail, [-0.34, 0, 0]), add(tail, [0.34, 0, 0]), 0.035, fine ? 8 : 4);
    });
    k.part("jib", "ash", (m) => beam(m, [0, 0, 0], along(2.9), 0.17, 0.15, { bevel: 0.03 }));
    k.part("jib", "bronze", (m) => {
      pin(m, [0, 0, 0], 0.13, 0.34);
      if (fine)
        for (let i = 0; i < 14; i++) {
          // The rack that the beam's pinion pushes it out by.
          const at = add(along(0.35 + i * 0.17), [0, -0.11, 0]);
          beam(m, at, add(at, along(0.08)), 0.1, 0.06, { bevel: 0.008 });
        }
    });
    if (fine) k.part("jib", "straw", (m) => straw(m, [0, 0.12, 0.3], 0.2, 45, 8));

    // The yoke and the pan: beaten thin, rolled rim, ribs under it.
    const reach = rel(PAN, JIB);
    k.part("yoke", "ash", (m) => {
      beam(m, [-0.98, 0, -0.08], [0.98, 0, -0.08], 0.12, 0.11);
      for (const x of SIDES) beam(m, [x * 0.93, 0, -0.08], [x * 0.95, 0, reach[2]], 0.08, 0.1);
    });
    k.part("yoke", "bronze", (m) => {
      for (const x of SIDES) pin(m, [x * 0.96, 0, reach[2]], 0.09, 0.14);
    });
    if (fine)
      k.part("yoke", "iron", (m) => {
        for (const x of SIDES) rod(m, [x * 0.08, 0, 0.02], [x * 0.93, 0.02, -0.55], 0.016, 6);
      });
    k.part(
      "pan",
      "bronze",
      (m) => {
        const dish: [number, number][] = [
          [-0.3, 0],
          [-0.29, 0.34],
          [-0.2, 0.62],
          [-0.04, 0.83],
          [0.04, 0.88],
          [0.07, 0.86],
          [0.04, 0.82],
          [-0.1, 0.7],
          [-0.21, 0.48],
          [-0.26, 0],
        ];
        turned(m, [0, 0, 0], [0, 1, 0], dish, fine ? 26 : 10);
        if (!fine) return;
        ring(m, [0, -0.205, 0], [0, 1, 0], 0.56, 0.645, 0.035, 0, 20);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * PI * 2;
          const [x, z] = [cos(a), sin(a)];
          m.pipe(
            [
              [x * 0.2, -0.315, z * 0.2],
              [x * 0.63, -0.215, z * 0.63],
              [x * 0.86, -0.02, z * 0.86],
            ],
            0.018,
            4,
          );
          rivet(m, [x * 0.885, 0.02, z * 0.885], [x, 0, z], 0.024);
        }
      },
      { crease: 50 },
    );
    k.part("water", "glow", (m) =>
      turned(
        m,
        [0, 0, 0],
        [0, 1, 0],
        [
          [-0.012, 0],
          [-0.008, 0.45],
          [0.008, 0.45],
          [0.012, 0],
        ],
        fine ? 20 : 8,
      ),
    );

    // Brimming: a thread of light along the rim, to be seen from below.
    k.part("pan", "glow", (m) =>
      ring(m, [0, 0.062, 0], [0, 1, 0], 0.855, 0.9, 0.022, 0, fine ? 26 : 10),
    );
    // The box of stones at the tail, iron bound.
    k.part("box", "iron", (m) => {
      for (const x of [-0.26, 0.26]) rod(m, [x, 0, 0], [x, -0.38, 0], 0.022, fine ? 6 : 3);
    });
    k.part("box", "ash", (m) => {
      const n = fine ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const y = -0.98 + ((i + 0.5) * 0.6) / n;
        beam(m, [-0.42, y, 0], [0.42, y, 0], 0.62, 0.58 / n, { bevel: 0.02 });
      }
    });
    k.part("box", "bronze", (m) => {
      for (const x of [-0.27, 0.27])
        beam(m, [x, -1.01, 0], [x, -0.36, 0], 0.66, 0.07, { up: [1, 0, 0] });
      if (fine) for (const x of [-0.15, 0.16]) weight(m, [x, -0.98, 0.05], 0.09, 0.2, 10);
    });
    if (fine) {
      k.part("box", "straw", (m) => straw(m, [0.1, -0.34, 0.05], 0.22, 40, 12));
      // The rope that works the beam, from the cog to the tail.
      pipe(
        "hull",
        "rope",
        [rel([0.42, 3.34, 0.86], HULL), rel(add(TAIL, [0.3, 0, 0]), HULL)],
        0.018,
        "beam",
      );
    }
    k.part("bucket", "ash", (m) =>
      turned(
        m,
        [0, -0.72, 0],
        [0, 1, 0],
        [
          [0, 0],
          [0, 0.16],
          [0.34, 0.2],
          [0.36, 0.17],
          [0.08, 0.14],
          [0.08, 0],
        ],
        fine ? 12 : 6,
      ),
    );
    k.part("bucket", "rope", (m) => {
      m.pipe(
        [
          [0, 0, 0],
          [-0.19, -0.38, 0],
        ],
        0.012,
        3,
      );
      m.pipe(
        [
          [0, 0, 0],
          [0.19, -0.38, 0],
        ],
        0.012,
        3,
      );
    });

    // Legs: thin, braced, with a flat shoe for mud.
    for (const [n, s, f] of LEGS) {
      const up = rel(knee(s, f), hip(s, f));
      const down = rel(ankle(s, f), knee(s, f));
      k.part(`thigh${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], up, 0.12, 0.15, { taper: 0.75, up: [0, 1, 0] }),
      );
      k.part(`thigh${n}`, "bronze", (m) => pin(m, up, 0.13, 0.22, [0, 0, 1]));
      k.part(`shin${n}`, "ash", (m) => beam(m, [0, 0, 0], down, 0.1, 0.1, { taper: 0.6 }));
      if (fine) {
        k.part(`thigh${n}`, "iron", (m) => rod(m, [0, 0.19, 0], add(up, [0, 0.11, 0]), 0.014, 6));
        k.part(`shin${n}`, "iron", (m) => {
          const out: V3 = [s * 0.13, 0, f * 0.05];
          rod(m, [0, 0, 0], add(mix([0, 0, 0], down, 0.35), out), 0.016, 6);
          rod(m, add(mix([0, 0, 0], down, 0.35), out), mix([0, 0, 0], down, 0.94), 0.012, 6);
          rod(m, mix([0, 0, 0], down, 0.35), add(mix([0, 0, 0], down, 0.35), out), 0.016, 6);
        });
        k.part(`shin${n}`, "leather", (m) =>
          beam(m, mix([0, 0, 0], down, 0.32), mix([0, 0, 0], down, 0.4), 0.13, 0.13),
        );
        k.part(`shin${n}`, "bronze", (m) =>
          beam(m, mix([0, 0, 0], down, 0.8), mix([0, 0, 0], down, 0.97), 0.11, 0.11),
        );
      }
      k.part(`foot${n}`, "bronze", (m) => {
        turned(
          m,
          [0, -0.165, 0],
          [0, 1, 0],
          [
            [0, 0],
            [0, 0.28],
            [0.03, 0.29],
            [0.08, 0.13],
            [0.2, 0.07],
            [0.22, 0],
          ],
          fine ? 12 : 6,
        );
      });
    }
    if (fine)
      k.part("hull", "iron", (m) =>
        chain(
          m,
          curve(
            [
              rel([-0.3, 2.4, -1.5], HULL),
              rel([0, 1.95, -1.66], HULL),
              rel([0.3, 2.4, -1.5], HULL),
            ],
            4,
          ),
          0.13,
        ),
      );
  },

  pose(p: Pose, s: State): void {
    const t = s.time;
    const breath = sin(t * 0.8 + s.own * 6);
    const pace = min(1, s.speed / 2.4);
    const sway = s.lift[0]! - s.lift[1]!;
    // Hull: down, forward, pitch, roll. Beam: pitch and yaw, how far the jib is out, how the pan is tipped.
    let [drop, fwd, pitch, roll] = [0.03 + 0.08 * pace, 0, 0.012 * breath, 0.035 * sway];
    let [lift, swing, out, tip] = [0.02 * breath, 0.05 * sway, 0, 0];
    let [wheeled, off, fill, shake] = [t * 0.25 + s.walked * 0.9, 0, 0, 0];

    switch (s.act) {
      case FoeAct.rest: {
        // Still lifting water: down with the empty pan, up, and tip it into a field that is gone.
        const w = sin(t * 0.55);
        lift = -0.2 + 0.24 * w;
        out = 0.3 - 0.3 * w;
        tip = -0.7 * max(0, sin(t * 0.55 - 1.1)) ** 4;
        swing = 0.25 * sin(t * 0.21);
        drop += 0.06 - 0.05 * w;
        p.rate = 4;
        break;
      }
      case FoeAct.walk:
        lift = 0.02 + 0.03 * sway;
        break;
      case FoeAct.notice:
        [drop, lift, out] = [-0.08, 0.2, 0.4];
        p.rate = 5;
        break;
      case FoeAct.chase:
        [lift, out, pitch] = [-0.12 + 0.03 * sway, 0.3, -0.06];
        wheeled = s.walked * 2.2;
        break;
      case FoeAct.search:
        swing = 0.85 * sin(t * 0.6);
        [lift, tip] = [-0.05, -0.35];
        p.rate = 4;
        break;
      case FoeAct.stagger: {
        const hit = Math.exp(-s.since * 1.3);
        [drop, pitch, roll] = [0.4 * hit + 0.05, 0.16 * hit, 0.18 * sin(s.since * 7) * hit];
        [lift, swing, tip] = [
          -0.5 * hit,
          0.5 * sin(s.since * 4) * hit,
          0.5 * sin(s.since * 9) * hit,
        ];
        p.rate = 12;
        break;
      }
      case FoeAct.drink:
        // The pan held flat and high to the light, trembling with the weight.
        [drop, pitch, lift, out] = [-0.05, 0.03, 0.34, 0.9];
        shake = 1;
        fill = min(1, s.since / 2.8);
        wheeled = t * 0.9;
        p.rate = 5;
        break;
      case FoeAct.open:
        // Run down: the beam lies on its nose, the wheel has slipped from its bearing.
        [drop, pitch, roll] = [0.8, -0.06, 0.07];
        [lift, swing, out, tip, off] = [-0.98, 0.22, 0.5, 0.35, 1];
        wheeled = 0.7;
        p.rate = 4;
        break;
      case FoeAct.sleep:
        // Settled in the mud like a wreck, the pan laid down before it.
        [drop, pitch, roll] = [1.12, 0, 0.05];
        [lift, swing, out, tip] = [-0.83, -0.1, 0, 0.12];
        wheeled = 0.4;
        p.rate = 3;
        break;
      case FoeAct.move: {
        const { stage, done } = s;
        const back = 1 - done;
        const [ax, az] = [s.aim[0]!, s.aim[2]!];
        const toward = max(-1, min(1, Math.atan2(-ax, -az)));
        if (s.move === "stamp") {
          // Rears up on its hind legs and comes down with the front two.
          if (stage === 0) {
            const up = min(1, done * 1.4);
            [drop, pitch, lift] = [-0.3 * up, 0.42 * up, 0.2 * up];
            p.rate = 7;
          } else if (stage === 1) {
            [drop, pitch, lift] = [0.6, -0.16, -0.4];
            p.rate = 28;
          } else {
            [drop, pitch, lift] = [0.55 * back, -0.14 * back, -0.35 * back];
            p.rate = 4;
          }
        } else if (s.move === "flash") {
          swing = toward;
          if (stage === 0) {
            const up = min(1, done * 1.5);
            [drop, pitch, lift, out] = [-0.05 * up, 0.14 * up, 0.42 * up, 0.5 * up];
            [fill, shake] = [1, done];
            tip = 0.35 * up;
            p.rate = 7;
          } else if (stage === 1) {
            // Over it goes, its mouth towards her.
            [drop, pitch, lift, out, tip] = [0.25, -0.14, -0.1, 1.2, -1.45];
            fill = back;
            p.rate = 30;
          } else {
            const hold = max(0, 1 - done * 1.7);
            [drop, pitch, lift, out, tip] = [
              0.25 * hold,
              -0.14 * hold,
              -0.1 * hold,
              1.2 * hold,
              -1.45 * hold,
            ];
            swing = toward * back;
            p.rate = 4;
          }
        } else {
          // The haul: far out to one side and low, then across and in.
          const length = min(1, max(0.3, (hypot(ax, az) - 2) / 4));
          if (stage === 0) {
            const up = min(1, done * 1.4);
            swing = toward - 1.2 * up;
            [drop, lift, out] = [0.45 * up, -0.55 * up, 2.4 * length * up];
            [pitch, roll, tip] = [-0.05 * up, -0.1 * up, 0.25 * up];
            p.rate = 7;
          } else if (stage === 1) {
            swing = toward - 1.2 + 2.3 * done;
            [drop, fwd, lift] = [0.75, 0.7 * length, -0.9];
            [out, pitch, roll] = [2.4 * length * (1 - 0.6 * done * done), -0.14, 0.1 * done];
            p.rate = 26;
          } else {
            swing = (toward + 1.1) * back;
            [drop, lift, out] = [0.7 * back, -0.85 * back, 1 * length * back];
            [pitch, tip] = [-0.12 * back, -0.2 * back];
            p.rate = 4;
          }
        }
        break;
      }
    }

    const tremble = shake * sin(t * 31) * 0.012;
    lift += tremble;
    p.move("hull", -0.05 * sway, -drop, -fwd);
    p.turn("hull", pitch, 0.05 * sway, roll);
    p.turn("beam", lift, swing, 0);
    p.move("jib", 0, -BACK[1] * out, -BACK[2] * out);
    // The yoke stays level whatever the beam does.
    p.turn("yoke", -pitch - lift + tremble, 0, -roll);
    p.turn("pan", tip + tremble * 1.5, 0, tremble);
    p.move("water", 0, fill * 0.17, 0);
    p.spin("wheel", -wheeled, 0, 0);
    p.spin("cog", wheeled * 1.9 - s.walked, 0, 0);
    p.move("wheel", 0.14 * off, -0.5 * off, 0.1 * off);
    p.turn("wheel", 0, 0.12 * off, -0.3 * off);
    if (s.jolt > 0) {
      p.turn("hull", 0.05 * s.jolt, 0, 0.07 * sin(t * 37) * s.jolt);
      p.turn("beam", 0.14 * sin(t * 29) * s.jolt, 0.1 * s.jolt, 0);
    }
  },

  shine(s: State): number {
    if (s.act === FoeAct.drink) return min(1, s.since / 2.8);
    if (s.act !== FoeAct.move || s.move !== "flash") return 0;
    return s.stage === 0 ? 1 : s.stage === 1 ? 1 - s.done : 0;
  },
  lights: [{ bone: "pan", at: [0, 5.8, -2.74], color: [6, 6.4, 6.6], range: 16 }],
};
