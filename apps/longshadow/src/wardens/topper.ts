/**
 * The Topper: it topped the crowns and put out the lamps in the wood. Two braced stilts under a wide hip, a hunched
 * ladder for a back, pruning beak on the right arm, a candle snuffer the size of a bell on the left.
 */
import { FoeAct } from "@vektor/longshadow-wasm";
import { add, type Mesher, mix, type V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine, Stuff } from "./rig";
import {
  beam,
  blade,
  chain,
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

const [sin, cos, min, max, hypot] = [Math.sin, Math.cos, Math.min, Math.max, Math.hypot];
const SIDES = [-1, 1] as const;

const HIP: V3 = [0.68, 2.7, 0.15];
const KNEE: V3 = [0.84, 1.52, -0.3];
const ANKLE: V3 = [0.94, 0.22, 0.12];
const SHOULDER: V3 = [0.84, 4.4, 0.36];
const ELBOW: V3 = [1.46, 3.26, 1.28];
const WRIST: V3 = [1.5, 2.28, -0.46];

/** Mirrored to side `s`, and as seen from `from`. */
const side = (s: number, p: V3, from: V3 = [0, 0, 0]): V3 => [
  s * p[0] - s * from[0],
  p[1] - from[1],
  p[2] - from[2],
];
const rel = (p: V3, from: V3): V3 => [p[0] - from[0], p[1] - from[1], p[2] - from[2]];

/** A bronze boss with a pin through, at a joint. */
function boss(m: Mesher, at: V3, r: number, wide: number, segments: number): void {
  const h = wide / 2;
  turned(
    m,
    [at[0] - h, at[1], at[2]],
    [1, 0, 0],
    [
      [0, 0],
      [0, r * 0.75],
      [r * 0.15, r],
      [wide - r * 0.15, r],
      [wide, r * 0.75],
      [wide, 0],
    ],
    segments,
  );
}

const dome = (u: number, v: number): V3 => {
  const a = (u - 0.5) * 2.5;
  const b = (v - 0.5) * 2.1;
  return [sin(a) * 0.29 * cos(b * 0.5), 0.04 + cos(a) * cos(b) * 0.19, -sin(b) * 0.34];
};

export const topper: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    k.stride = 1.7;
    const seg = fine ? 9 : 5;
    /** A wheel; from afar only its rim. */
    const gear: typeof wheel = (m, at, axis, r, thick, look) => {
      if (fine) wheel(m, at, axis, r, thick, look);
      else ring(m, at, axis, r * 0.6, r, thick, 0, 6);
    };
    const pipe = (bone: string, stuff: Stuff, path: readonly V3[], r: number, to?: string): void =>
      k.part(
        bone,
        stuff,
        (m) => m.pipe(path, r, fine ? 5 : 3),
        to === undefined ? {} : { to: k.of(to) },
      );

    k.bone("hips", null, [0, 2.7, 0.15]);
    k.bone("trunk", "hips", [0, 2.9, 0.18]);
    k.bone("chest", "trunk", [0, 3.7, 0.6], true);
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.bone(`thigh${n}`, "hips", side(s, HIP), true);
      k.bone(`shin${n}`, `thigh${n}`, side(s, KNEE), true);
      k.bone(`foot${n}`, `shin${n}`, side(s, ANKLE));
      k.leg(`thigh${n}`, `shin${n}`, `foot${n}`, s < 0 ? 0 : 1, [0, 0, -1]);
    }
    // Right first: arm 0 has the beak, arm 1 the snuffer.
    for (const s of [1, -1]) {
      const n = s < 0 ? "L" : "R";
      k.bone(`shoulder${n}`, "chest", side(s, SHOULDER), true);
      k.bone(`fore${n}`, `shoulder${n}`, side(s, ELBOW), true);
      k.bone(`hand${n}`, `fore${n}`, side(s, WRIST), true);
      k.arm(`shoulder${n}`, `fore${n}`, `hand${n}`, [s * 0.5, -0.1, 1]);
    }
    const [wr, wl] = [WRIST, side(-1, WRIST)];
    k.bone("jawUp", "handR", add(wr, [0, -0.1, -0.42]));
    k.bone("jawLow", "handR", add(wr, [0, -0.2, -0.4]));
    k.bone("pole", "handL", wl);
    k.bone("crown", "chest", [0, 4.95, 0.12], true);
    k.bone("sheaveL", "crown", [-0.2, 5.42, 0.02]);
    k.bone("sheaveR", "crown", [0.2, 5.42, 0.02]);
    k.bone("drum", "chest", [0, 4.0, 0.42]);
    k.bone("gear", "chest", [0.2, 4.34, 0.42]);
    k.bone("winch", "hips", [0, 2.56, 0.16]);
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.bone(`lid${n}`, "chest", add(side(s, SHOULDER), [0, 0.1, 0]), true);
      k.bone(`weight${n}`, "hips", [s * 0.3, 2.5, 0.2]);
      k.hang(`weight${n}`);
    }
    k.bone("flap", "trunk", [0, 3.55, 0.72]);

    // The hip: a wide yoke of two timbers, a winch between them.
    k.part("hips", "ash", (m) => {
      for (const z of [-0.2, 0.2])
        beam(m, [-0.82, 0.02, z], [0.82, 0.02, z * 0.9], 0.13, 0.2, {
          bow: 0.07,
          parts: fine ? 4 : 1,
        });
      for (const x of [-0.42, 0.42]) beam(m, [x, 0.08, -0.26], [x, 0.08, 0.26], 0.14, 0.12);
      for (const s of SIDES) beam(m, [s * 0.34, 0.1, 0], [s * 0.3, 0.3, 0.03], 0.12, 0.16);
    });
    k.part("hips", "bronze", (m) => {
      for (const s of SIDES) {
        boss(m, [s * HIP[0], 0, 0], 0.2, 0.3, seg);
        for (const z of [-0.29, 0.29]) {
          beam(m, [s * 0.5, 0.05, z * 0.95], [s * 0.78, 0.0, z * 0.9], 0.02, 0.22);
          if (fine)
            rivets(m, [s * 0.52, 0.1, z], [s * 0.74, 0.07, z * 0.95], 4, [0, 0, z > 0 ? 1 : -1]);
        }
      }
    });
    if (fine) k.part("hips", "iron", (m) => rod(m, [-0.86, 0, 0], [0.86, 0, 0], 0.04, seg));
    k.part("winch", "bronze", (m) => {
      for (const x of fine ? [-0.24, 0.24] : [0.24])
        gear(m, [x, 0, 0], [1, 0, 0], 0.24, 0.05, {
          teeth: x > 0 && fine ? 16 : 0,
          spokes: fine ? 5 : 3,
          segments: 10,
        });
    });
    k.part("winch", "rope", (m) =>
      turned(
        m,
        [-0.21, 0, 0],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.13],
          [0.42, 0.13],
          [0.42, 0],
        ],
        seg,
      ),
    );
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const drop = s < 0 ? 0.62 : 0.34;
      pipe(
        `weight${n}`,
        "rope",
        [
          [0, 0, 0],
          [0, -drop, 0],
        ],
        0.014,
      );
      k.part(`weight${n}`, "bronze", (m) => {
        if (fine) weight(m, [0, -drop, 0], 0.14, 0.34, 10);
        else beam(m, [0, -drop, 0], [0, -drop - 0.4, 0], 0.26, 0.26);
      });
    }
    if (fine) {
      k.part("hips", "straw", (m) => straw(m, [-0.52, 0.14, 0.08], 0.22, 45, 5));
      k.part("hips", "iron", (m) =>
        chain(
          m,
          curve(
            [
              [0.75, -0.08, -0.24],
              [0.45, -0.38, -0.28],
              [0.12, -0.1, -0.26],
            ],
            4,
          ),
          0.09,
        ),
      );
    }

    // Stilts: two laths each with braces between, iron tie rods, climbing spikes on flat feet.
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const knee = side(s, KNEE, HIP);
      const ankle = side(s, ANKLE, KNEE);
      const stilt = (bone: string, end: V3, wide: number, narrow: number): void => {
        k.part(bone, "ash", (m) => {
          for (const x of [-1, 1])
            beam(m, [x * wide, 0, 0], add(end, [x * narrow, 0, 0]), 0.085, 0.13, {
              up: [0, 0, 1],
              taper: 0.8,
              bevel: 0.018,
            });
          if (!fine) return;
          for (let i = 1; i < 4; i++) {
            const t = i / 4;
            const w = wide + (narrow - wide) * t;
            const at = mix([0, 0, 0], end, t);
            beam(m, add(at, [-w - 0.05, 0, 0]), add(at, [w + 0.05, 0, 0]), 0.06, 0.07);
          }
        });
        k.part(bone, "iron", (m) => {
          for (let i = 0; i < 2; i++) {
            const [a, b] = [0.25 * (2 * i + 1) - 0.22, 0.25 * (2 * i + 1) + 0.22];
            const x = i ? -1 : 1;
            rod(
              m,
              add(mix([0, 0, 0], end, a), [x * wide * 0.9, 0, 0.03]),
              add(mix([0, 0, 0], end, b), [-x * narrow, 0, 0.03]),
              0.014,
              fine ? 6 : 3,
            );
          }
        });
        if (fine)
          k.part(bone, "bronze", (m) => {
            for (const t of [0.14, 0.86]) {
              const w = wide + (narrow - wide) * t + 0.06;
              for (const x of [-1, 1]) {
                const at = add(mix([0, 0, 0], end, t), [x * w, 0, 0]);
                beam(m, add(at, [0, 0.07, 0]), add(at, [0, -0.07, 0]), 0.025, 0.17, {
                  up: [0, 0, 1],
                });
                rivet(m, add(at, [x * 0.013, 0, 0.04]), [x, 0, 0], 0.022);
                rivet(m, add(at, [x * 0.013, 0, -0.04]), [x, 0, 0], 0.022);
              }
            }
          });
      };
      stilt(`thigh${n}`, knee, 0.15, 0.1);
      stilt(`shin${n}`, ankle, 0.1, 0.065);
      k.part(`thigh${n}`, "bronze", (m) => boss(m, knee, 0.15, 0.36, seg));
      if (fine) {
        // A knee plate and the tendon behind the shin.
        k.part(
          `shin${n}`,
          "bronze",
          (m) =>
            sheet(
              m,
              (u, v) => {
                const a = (u - 0.5) * 2.2;
                return [sin(a) * 0.19, 0.24 - v * 0.46, -0.1 - cos(a) * 0.11 - v * v * -0.1];
              },
              5,
              3,
              0.015,
            ),
          { crease: 50 },
        );
        k.part(`shin${n}`, "iron", (m) => {
          rod(m, [0, -0.05, 0.19], add(ankle, [0, 0.2, 0.1]), 0.018, 6);
          if (s < 0) spring(m, [0, -0.3, 0.19], [0, -0.66, 0.29], 0.055, 5, 0.012);
        });
        k.part(`shin${n}`, "leather", (m) => {
          const at = mix([0, 0, 0], ankle, 0.62);
          beam(m, add(at, [0, 0.08, 0]), add(at, [0, -0.08, 0]), 0.24, 0.17, { up: [0, 0, 1] });
        });
      }
      k.part(`foot${n}`, "bronze", (m) => boss(m, [0, 0, 0], 0.11, 0.3, seg));
      k.part(`foot${n}`, "ash", (m) => {
        for (const a of [-0.55, 0.55])
          beam(m, [0, -0.1, 0.02], [sin(a) * 0.46, -0.16, -cos(a) * 0.5], 0.13, 0.1, {
            taper: 0.7,
          });
        beam(m, [0, -0.1, 0], [0, -0.16, 0.42], 0.12, 0.09, { taper: 0.7 });
      });
      k.part(`foot${n}`, "iron", (m) => {
        for (const a of [-0.55, 0.55, Math.PI]) {
          const r = a > 1 ? 0.4 : 0.47;
          blade(
            m,
            [
              [sin(a) * r * 0.85, -0.11, -cos(a) * r * 0.85],
              [sin(a) * r * 1.1, -0.14, -cos(a) * r * 1.1],
              [sin(a) * r * 1.25, -0.215, -cos(a) * r * 1.25],
            ],
            [0, -1, 0],
            (t) => 0.07 * (1 - t) + 0.004,
            0.02,
          );
        }
      });
    }

    // The back: a ladder that hunches over, with the works between its rails.
    const low: V3[] = [
      [0.3, -0.06, -0.02],
      [0.34, 0.42, 0.3],
      [0.37, 0.82, 0.43],
    ];
    const high: V3[] = [
      [0.37, 0, 0.02],
      [0.41, 0.55, 0.1],
      [0.38, 1.02, -0.06],
      [0.27, 1.34, -0.48],
    ];
    const rails = (bone: string, path: V3[], rungs: number, gap: number): void => {
      const smooth = curve(path, fine ? 3 : 1);
      k.part(bone, "ash", (m) => {
        for (const s of SIDES)
          for (let i = 1; i < smooth.length; i++)
            beam(m, side(s, smooth[i - 1]!), side(s, smooth[i]!), 0.1, 0.14, {
              up: [0, 0, 1],
              bevel: 0.018,
            });
        for (let i = 0; i < rungs; i += fine ? 1 : 2) {
          if (i === gap) continue;
          const at = smooth[Math.round(((i + 0.5) / rungs) * (smooth.length - 1))]!;
          const y = at[1] + (fine ? 0 : 0.02);
          rod(
            m,
            [-at[0] - 0.12, y, at[2] + 0.05],
            [at[0] + 0.12, y + 0.01, at[2] + 0.05],
            0.04,
            fine ? 6 : 3,
          );
        }
      });
      if (fine)
        k.part(bone, "bronze", (m) => {
          for (const s of SIDES)
            for (let i = 1; i < smooth.length; i += 2) {
              const p = side(s, smooth[i]!);
              rivet(m, add(p, [s * 0.052, 0, 0]), [s, 0, 0], 0.026);
            }
        });
    };
    rails("trunk", low, 4, 9);
    rails("chest", high, 8, 5);
    k.part("trunk", "iron", (m) => {
      rod(m, [-0.34, 0, 0], [0.34, 0, 0], 0.035, seg);
      for (const s of SIDES) rod(m, [s * 0.3, -0.02, -0.04], [-s * 0.36, 0.76, 0.38], 0.014, 6);
    });
    k.part("flap", "bronze", (m) => {
      // A patched sheet over the small of the back.
      sheet(
        m,
        (u, v) => [(u - 0.5) * -0.68, -v * 0.56, 0.06 + sin(u * 3.14) * 0.09 - v * v * 0.1],
        fine ? 8 : 3,
        fine ? 5 : 2,
        0.014,
      );
      if (fine) rivets(m, [-0.3, -0.04, 0.09], [0.3, -0.04, 0.09], 7, [0, 0, 1], 0.018);
    });

    // Shoulder yoke, saddle plates and the hood over the top of the ladder.
    const yoke = rel([0, 4.4, 0.36], [0, 3.7, 0.6]);
    k.part("chest", "ash", (m) => {
      beam(m, add(yoke, [-0.76, 0, 0]), add(yoke, [0.76, 0, 0]), 0.17, 0.2, {
        bow: 0.06,
        parts: 4,
      });
      for (const s of SIDES)
        beam(m, add(yoke, [s * 0.66, -0.02, 0]), [s * 0.36, 0.2, 0.06], 0.08, 0.1);
      beam(m, [-0.38, 0.14, -0.1], [0.38, 0.14, -0.1], 0.08, 0.1);
    });
    k.part("chest", "bronze", (m) => {
      for (const s of SIDES) boss(m, add(yoke, [s * 0.78, 0, 0]), 0.2, 0.22, seg);
      if (!fine) return;
      for (const s of SIDES) beam(m, [s * 0.27, 0.14, -0.18], [s * 0.27, 0.86, -0.18], 0.03, 0.09);
    });
    k.part(
      "crown",
      "bronze",
      (m) =>
        sheet(
          m,
          (u, v) => {
            const a = (u - 0.5) * 2.9;
            const r = 0.5 - v * 0.16;
            return [
              -sin(a) * r,
              -0.18 + cos(a) * 0.3 - v * v * 0.34 - (u < 0.5 ? 0.02 : 0),
              -0.1 - v * 0.62 + (1 - cos(a)) * 0.1,
            ];
          },
          fine ? 14 : 6,
          fine ? 5 : 2,
          0.018,
        ),
      { crease: 50 },
    );
    k.part("crown", "ash", (m) => {
      for (const s of SIDES)
        beam(m, [s * 0.27, -0.1, -0.1], [s * 0.34, 0.5, -0.08], 0.08, 0.09, { taper: 0.8 });
      beam(m, [-0.44, 0.34, -0.09], [0.44, 0.34, -0.09], 0.07, 0.08);
    });
    k.part("crown", "iron", (m) => rod(m, [-0.36, 0.47, -0.1], [0.36, 0.47, -0.1], 0.025, 6));
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.part(`sheave${n}`, "bronze", (m) =>
        gear(m, [0, 0, 0], [1, 0, 0], 0.17, 0.05, { spokes: 3, segments: fine ? 16 : 7 }),
      );
    }
    if (fine) {
      k.part("crown", "straw", (m) => {
        straw(m, [-0.05, 0.1, -0.32], 0.32, 80, 11);
        straw(m, [0.3, 0.36, -0.08], 0.14, 20, 12);
      });
      k.part("chest", "straw", (m) => straw(m, [-0.5, 0.8, -0.2], 0.24, 45, 13, 0.7));
    }

    // Works in the ladder.
    k.part("drum", "bronze", (m) => {
      for (const x of fine ? [-0.24] : [0])
        gear(m, [x, 0, 0], [1, 0, 0], 0.27, 0.04, { spokes: fine ? 4 : 3, segments: 12 });
      if (fine)
        gear(m, [0.29, 0, 0], [1, 0, 0], 0.22, 0.05, {
          teeth: fine ? 24 : 0,
          spokes: fine ? 4 : 0,
          segments: 10,
        });
    });
    k.part("drum", "rope", (m) =>
      turned(
        m,
        [-0.22, 0, 0],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.15],
          [0.2, 0.17],
          [0.44, 0.15],
          [0.44, 0],
        ],
        seg,
      ),
    );
    if (fine) k.part("drum", "iron", (m) => rod(m, [-0.4, 0, 0], [0.4, 0, 0], 0.03, 6));
    k.part("gear", "bronze", (m) =>
      gear(m, [0.09, 0, 0], [1, 0, 0], 0.13, 0.05, {
        teeth: fine ? 14 : 0,
        spokes: 0,
        rim: 0.07,
        hub: 0.05,
        segments: 8,
      }),
    );
    if (fine)
      k.part("chest", "iron", (m) => rod(m, [-0.38, 0.64, -0.18], [0.38, 0.64, -0.18], 0.025, 6));

    // Ropes from the drum over the sheaves and down to both forearms.
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const top: V3 = [s * 0.2, 5.6, 0.02];
      pipe(
        "chest",
        "rope",
        [rel([s * 0.12, 4.15, 0.5], [0, 3.7, 0.6]), rel(top, [0, 3.7, 0.6])],
        0.018,
      );
      pipe(
        "crown",
        "rope",
        [
          rel(top, [0, 4.95, 0.12]),
          rel(mix(side(s, ELBOW), side(s, WRIST), 0.45), [0, 4.95, 0.12]),
        ],
        0.018,
        `fore${n}`,
      );
    }

    // Arms: a spar with a truss rod under it, elbow sheaves, leather where ropes chafe.
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const elbow = side(s, ELBOW, SHOULDER);
      const wrist = side(s, WRIST, ELBOW);
      k.part(`shoulder${n}`, "ash", (m) => {
        for (const x of [-0.08, 0.08])
          beam(m, [x, 0, 0], add(elbow, [x * 0.7, 0, 0]), 0.09, 0.13, { taper: 0.8 });
        if (fine)
          beam(
            m,
            mix([0, 0, 0], elbow, 0.5),
            add(mix([0, 0, 0], elbow, 0.5), [0.01, 0.22, 0]),
            0.07,
          );
      });
      k.part(`shoulder${n}`, "bronze", (m) => {
        boss(m, [0, 0, 0], 0.17, 0.34, seg);
        boss(m, elbow, 0.14, 0.32, seg);
      });
      k.part(`shoulder${n}`, "iron", (m) => {
        const mid = add(mix([0, 0, 0], elbow, 0.5), [0.01, 0.24, 0]);
        rod(m, [0, 0.14, 0], mid, 0.014, fine ? 6 : 3);
        rod(m, mid, add(elbow, [0, 0.1, 0]), 0.014, fine ? 6 : 3);
        if (fine)
          spring(m, mix([0, -0.1, 0], elbow, 0.55), mix([0, -0.1, 0], elbow, 0.88), 0.05, 5, 0.012);
      });
      k.part(`fore${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], wrist, 0.14, 0.17, { taper: 0.7, bevel: 0.03 }),
      );
      k.part(`fore${n}`, "iron", (m) => {
        const mid = add(mix([0, 0, 0], wrist, 0.45), [0, 0.3, 0]);
        rod(m, [0, 0.13, 0], mid, 0.014, fine ? 6 : 3);
        rod(m, mid, add(wrist, [0, 0.08, 0]), 0.014, fine ? 6 : 3);
        rod(m, mix([0, 0, 0], wrist, 0.45), mid, 0.02, fine ? 6 : 3);
      });
      if (fine) {
        k.part(`fore${n}`, "leather", (m) => {
          for (const t of [0.14, 0.45, 0.82])
            beam(m, mix([0, 0, 0], wrist, t), mix([0, 0, 0], wrist, t + 0.06), 0.17, 0.2);
        });
        k.part(`fore${n}`, "bronze", (m) =>
          gear(m, [s * 0.11, wrist[1] * 0.2, wrist[2] * 0.2], [1, 0, 0], 0.13, 0.045, {
            spokes: 3,
            segments: 14,
          }),
        );
      }
      k.part(`hand${n}`, "bronze", (m) => boss(m, [0, 0, 0], 0.12, 0.28, seg));
    }
    if (fine) k.part("foreR", "straw", (m) => straw(m, [0, 0.14, -0.2], 0.17, 25, 17));
    // Where the lid sits: a shoulder full of works.
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const at = add(yoke, [s * 0.52, 0.17, 0]);
      k.part("chest", "bronze", (m) => {
        if (!fine) return;
        gear(m, at, [0, 0, 1], 0.15, 0.05, {
          teeth: fine ? 13 : 0,
          spokes: fine ? 4 : 3,
          segments: 10,
        });
        if (s > 0) return;
        gear(m, add(at, [s * 0.19, -0.05, 0.02]), [0, 0, 1], 0.08, 0.06, {
          teeth: 10,
          spokes: 0,
          rim: 0.04,
          hub: 0.025,
        });
        spring(m, add(at, [-0.14, 0.02, -0.13]), add(at, [0.14, 0.02, -0.13]), 0.045, 5, 0.012);
      });
      // The lid: a domed, riveted plate, hinged at the inner edge.
      k.part(
        `lid${n}`,
        "bronze",
        (m) => {
          sheet(m, (u, v) => dome(u, 1 - v), fine ? 7 : 4, fine ? 4 : 2, 0.018);
          if (fine)
            for (let i = 0; i < 5; i++)
              rivet(m, dome(0.1 + (i * 0.8) / 4, 0.12), [0, 0.5, -1], 0.022);
        },
        { at: [s * 0.02, 0, 0], crease: 50 },
      );
    }

    // The pruning beak: a fixed hook above, the cutting jaw below, worked by a cord over a pulley.
    k.part("handR", "bronze", (m) => {
      for (const x of [-0.085, 0.085])
        beam(m, [x, 0.02, 0.06], [x * 0.7, -0.13, -0.45], 0.035, 0.2, { taper: 0.75 });
      boss(m, [0, -0.1, -0.42], 0.09, 0.26, seg);
      gear(m, [0, 0.19, -0.14], [1, 0, 0], 0.11, 0.05, { spokes: 3, segments: fine ? 14 : 6 });
    });
    k.part("handR", "iron", (m) => rod(m, [0, 0, -0.06], [0, 0.19, -0.14], 0.025, 6));
    const jaw = (bone: string, path: V3[], edge: V3, wide: number): void =>
      k.part(
        bone,
        "bronze",
        (m) => {
          blade(m, curve(path, fine ? 5 : 2), edge, (t) => wide * (1 - t * t * 0.9), 0.035);
          if (fine)
            rivets(
              m,
              [0.04, path[1]![1], path[1]![2]],
              [0.04, path[2]![1], path[2]![2]],
              3,
              [1, 0, 0],
              0.02,
            );
        },
        { crease: 28 },
      );
    jaw(
      "jawUp",
      [
        [0, 0, 0],
        [0, 0.16, -0.42],
        [0, 0.1, -0.85],
        [0, -0.2, -1.12],
        [0, -0.54, -1.12],
      ],
      [0, -1, 0.15],
      0.26,
    );
    jaw(
      "jawLow",
      [
        [0, 0, 0],
        [0, -0.18, -0.32],
        [0, -0.3, -0.66],
        [0, -0.28, -0.96],
      ],
      [0, 1, 0.2],
      0.22,
    );
    k.part("jawLow", "bronze", (m) => beam(m, [0, 0, 0], [0, -0.16, 0.2], 0.05, 0.08));
    pipe(
      "foreR",
      "rope",
      [rel(mix(ELBOW, WRIST, 0.2), ELBOW), rel(add(wr, [0, 0.3, -0.14]), ELBOW)],
      0.015,
      "handR",
    );
    pipe(
      "handR",
      "rope",
      [
        [0, 0.3, -0.14],
        [0, -0.26, -0.22],
      ],
      0.015,
      "jawLow",
    );

    // The snuffer: a long pole that slides through the wrist, a bell of bronze at its end.
    k.part("pole", "ash", (m) => {
      beam(m, [0, 0.04, 1.7], [0, 0.0, -0.4], 0.1, 0.1, { bevel: 0.025 });
      beam(m, [0, 0.0, -0.4], [0, 0.02, -1.22], 0.085, 0.085, { bevel: 0.02 });
    });
    k.part("pole", "iron", (m) => {
      rod(m, [0, 0.02, -1.2], [0, 0.07, -1.36], 0.035, 6);
      rod(m, [0, 0.07, -1.36], [0, -0.04, -1.4], 0.03, 6);
      if (fine) ring(m, [0, 0.04, 1.7], [0, 0, 1], 0.03, 0.11, 0.08, 0, 8);
    });
    k.part("pole", "bronze", (m) => {
      if (fine) weight(m, [0, -0.02, 1.62], 0.14, 0.26, 10);
      else beam(m, [0, -0.02, 1.62], [0, -0.33, 1.62], 0.24, 0.24);
      for (const z of fine ? [1.05, -0.45, -1.1] : [-0.45])
        ring(m, [0, 0.01, z], [0, 0, 1], 0.045, 0.085, 0.09, 0, fine ? 10 : 5);
    });
    k.part(
      "pole",
      "bronze",
      (m) => {
        // Thick-walled bell, mouth down: up outside, down inside.
        const at: V3 = [0, -0.68, -1.4];
        turned(
          m,
          at,
          [0, 1, 0],
          [
            [0, 0.53],
            [0.02, 0.57],
            [0.08, 0.53],
            [0.16, 0.45],
            [0.34, 0.39],
            [0.52, 0.31],
            [0.62, 0.18],
            [0.66, 0.06],
            [0.72, 0.05],
            [0.72, 0],
            ...(fine ? ([[0.6, 0]] as const) : []),
            [0.56, 0.16],
            [0.46, 0.27],
            [0.3, 0.34],
            [0.12, 0.41],
            [0, 0.53],
          ],
          fine ? 18 : 6,
        );
        if (!fine) return;
        ring(m, add(at, [0, 0.19, 0]), [0, 1, 0], 0.41, 0.47, 0.05, 0, 22);
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * Math.PI * 2;
          rivet(m, add(at, [cos(a) * 0.405, 0.3, sin(a) * 0.405]), [cos(a), 0.2, sin(a)], 0.022);
        }
      },
      { crease: 45 },
    );
  },

  pose(p: Pose, s: State): void {
    const t = s.time;
    const breath = sin(t * 0.9 + s.own * 6);
    const pace = min(1, s.speed / 3);
    const sway = s.lift[0]! - s.lift[1]!;
    // Hips: down, forward, side; roll lifts a leg. Back: lean of both halves (negative is forward), twist.
    let [drop, fwd, shift, roll] = [0.04 + 0.1 * pace, 0, -0.07 * sway, 0.05 * sway];
    let [lean, hunch, twist] = [-0.1 * pace + 0.015 * breath, -0.12 * pace, 0.1 * sway];
    // Arms by their joints: shoulder and elbow pitch, how far out, pitch of the hands.
    let [upR, elbR, outR, upL, elbL, outL] = [0.03 * breath, 0, 0, -0.03 * breath, 0, 0];
    let [tipR, tipL, jaws, lid, lids, slide] = [0, 0, 0.12, 0, 0, 0];

    switch (s.act) {
      case FoeAct.rest: {
        // Still topping: the beak goes up into a crown that is gone, snips, comes down.
        const w = max(0, sin(t * 0.45));
        [upR, elbR, tipR] = [0.35 * w, 0.75 * w, 0.2 * w];
        jaws = 0.1 + 0.5 * w * max(0, sin(t * 2.7));
        [upL, elbL] = [-0.1 * w, -0.12 * w];
        hunch += 0.1 * w;
        twist = 0.1 * sin(t * 0.23);
        p.rate = 4;
        break;
      }
      case FoeAct.walk:
        [elbR, elbL] = [0.12 - 0.15 * sway, 0.12 + 0.15 * sway];
        break;
      case FoeAct.notice:
        // Draws itself up to its full height, beak open.
        [drop, lean, hunch] = [-0.04, 0.12, 0.14];
        [upR, elbR, outR, upL, elbL, outL] = [0.15, 0.5, 0.2, 0.15, 0.55, 0.2];
        [jaws, tipR] = [0.6, 0.15];
        p.rate = 6;
        break;
      case FoeAct.chase:
        [upR, elbR, upL, elbL] = [-0.1, 0.3 - 0.12 * sway, -0.1, 0.3 + 0.12 * sway];
        lean -= 0.08;
        jaws = 0.35;
        break;
      case FoeAct.search:
        twist = 0.55 * sin(t * 0.7);
        hunch -= 0.12;
        [upL, elbL, tipL] = [0.25, 0.3 + 0.15 * sin(t * 1.4), -0.15];
        p.rate = 4;
        break;
      case FoeAct.stagger: {
        const hit = Math.exp(-s.since * 1.3);
        [drop, fwd] = [0.45 * hit + 0.1, -0.3 * hit];
        [lean, hunch] = [0.35 * hit, 0.3 * hit];
        twist = 0.25 * sin(s.since * 8) * hit;
        [upR, outR, upL, outL, jaws] = [-0.4 * hit, 0.5 * hit, -0.4 * hit, 0.5 * hit, 0.8];
        p.rate = 12;
        break;
      }
      case FoeAct.open:
        // Run down: bent over, arms in the grass, every plate hanging.
        [drop, fwd] = [0.75 + 0.02 * breath, 0.2];
        [lean, hunch, twist] = [-0.45, -0.4, 0.05];
        [upR, elbR, outR, upL, elbL, outL] = [0.55, 0.15, 0.12, 0.2, -0.55, 0.16];
        [tipR, tipL, jaws, lids] = [0.55, -0.15, 0.7, 1];
        p.rate = 4;
        break;
      case FoeAct.drink:
      case FoeAct.sleep:
        // A dead tree: knees folded, back straight up, both arms crooked high like bare limbs.
        [drop, lean, hunch] = [0.95, 0.16, 0.22];
        [upR, elbR, outR, upL, elbL, outL] = [-0.75, 1.75, 0.35, -0.4, 1.45, 0.2];
        [tipR, tipL, jaws] = [1.1, 0.95, 0];
        p.rate = 3;
        break;
      case FoeAct.move: {
        const { stage, done } = s;
        const back = 1 - done;
        if (s.move === "stamp") {
          if (stage === 0) {
            const up = min(1, done * 1.4);
            [drop, roll, shift] = [-0.45 * up, 0.6 * up, -0.32 * up];
            [lean, hunch] = [0.1 * up, 0.05];
            [outR, outL, elbR, elbL] = [0.5 * up, 0.5 * up, 0.5 * up, 0.5 * up];
            p.rate = 7;
          } else if (stage === 1) {
            [drop, lean, hunch] = [0.62, -0.3, -0.25];
            [outR, outL, elbR, elbL] = [0.3, 0.3, -0.2, -0.2];
            p.rate = 28;
          } else {
            [drop, lean, hunch] = [0.55 * back, -0.3 * back, -0.25 * back];
            p.rate = 4;
          }
          break;
        }
        const snuff = s.move === "snuff";
        const [ax, az] = [s.aim[0]!, s.aim[2]!];
        const far = hypot(ax, az) || 1;
        const length = min(far, snuff ? 9 : 6.5);
        const [x, z] = [(ax / far) * length, (az / far) * length];
        const toward = max(-0.7, min(0.7, Math.atan2(-ax, -az)));
        const arm = snuff ? 1 : 0;
        const mine = snuff ? -1 : 1;
        if (stage === 0) {
          const up = min(1, done * 1.5);
          if (snuff) {
            // The cap goes up, higher than the crown of its own head.
            p.reach(arm, -1.25, 5.9, -0.9, up);
            [lean, hunch, twist, drop] = [0.2 * up, 0.18 * up, -0.3 * up, 0.0];
            [tipL, upR, elbR, outR] = [0.55 * up, -0.2, 0.3, 0.3];
            p.rate = 6;
          } else {
            p.reach(arm, 1.75, 4.7, 1.9, up);
            [lean, hunch, twist, drop] = [0.22 * up, 0.12 * up, -0.55 * up, 0.35 * up];
            [fwd, jaws, tipR] = [-0.3 * up, 0.9 * up, -0.15];
            [upL, elbL, outL] = [0.2 * up, 0.5 * up, 0.3 * up];
            p.rate = 7;
          }
        } else {
          const stays = stage === 1 || snuff ? 1 : max(0, 1 - done * 1.6);
          const near = min(1, max(0.2, (length - 2) / 4));
          [lean, hunch] = [-0.72 * near * stays, -0.3 * near * stays];
          [drop, fwd] = [0.6 * near * stays + 0.1, 1.05 * near * stays];
          twist = toward * stays;
          // The wrist stops short of the point by the length of what it holds.
          const hold = snuff ? 1.4 : 1.05;
          const ux = x / length;
          const uz = z / length;
          slide = snuff ? max(0, min(1.6, length - 6)) : 0;
          p.reach(
            arm,
            x - ux * (hold + slide) + mine * 0.05,
            max(0.3, s.aim[1]!) + (snuff ? 0.72 : 0.7),
            z - uz * (hold + slide),
            stays,
          );
          jaws = snuff ? 0.1 : stage === 1 && done < 0.5 ? 0.9 : 0;
          if (snuff) {
            [upR, elbR, outR] = [-0.3, 0.2, 0.3];
            lid = stage === 2 ? 1 : 0;
          } else {
            [upL, elbL, outL] = [-0.35, 0.2, 0.3];
          }
          p.rate = stage === 1 ? (snuff ? 14 : 28) : 4;
          if (stage === 2 && snuff) p.rate = 7;
        }
        break;
      }
    }

    p.move("hips", shift, -drop, -fwd);
    p.turn("hips", 0, twist * 0.3, roll);
    p.turn("trunk", lean, twist * 0.5, -roll * 0.7 - 0.04 * sway);
    p.turn("chest", hunch, twist * 0.5, -roll * 0.3);
    p.turn("shoulderR", upR, 0, outR + 0.12);
    p.turn("foreR", elbR, 0, 0);
    p.turn("shoulderL", upL, 0, -outL);
    p.turn("foreL", elbL, 0, 0);
    // What the hands hold stays as it was built, however the body leans, but for `tip`.
    const body = p.turned("trunk", 0) + p.turned("chest", 0);
    const yawed = p.turned("hips", 1) + p.turned("trunk", 1) + p.turned("chest", 1);
    const aimed = s.act === FoeAct.move && s.move !== "stamp" && s.stage > 0;
    // Away from a blow the beak is held out and a little turned, so that its hooks show.
    p.turn("handR", tipR - body - upR - elbR, aimed && s.move === "grab" ? -yawed : -0.55, 0);
    p.turn("handL", tipL - body - upL - elbL, aimed && s.move === "snuff" ? -yawed : 0, 0);
    p.turn("jawUp", jaws * 0.55, 0, 0);
    p.turn("jawLow", -jaws * 0.75, 0, 0);
    p.move("pole", 0, 0, -slide);
    p.turn("lidL", 0, 0, max(lid, lids) * 1.9 + 0.03 * s.jolt);
    p.turn("lidR", 0, 0, -lids * 1.6);
    p.turn("flap", -1.1 * lids - 0.08 * pace * s.lift[0]!, 0, 0);
    p.turn("crown", -lids * 0.45, 0, lids * 0.12);

    const wind = s.walked * 1.4 + t * 0.2 + (s.act === FoeAct.move ? s.since * 2.5 : 0);
    p.spin("winch", -wind, 0, 0);
    p.spin("drum", wind * 0.8, 0, 0);
    p.spin("gear", -wind * 2, 0, 0);
    p.spin("sheaveL", wind * 1.5, 0, 0);
    p.spin("sheaveR", -wind * 1.3, 0, 0);
    if (s.jolt > 0) {
      p.turn("trunk", 0.18 * s.jolt, 0.07 * sin(t * 37) * s.jolt, 0);
      p.turn("chest", 0.12 * s.jolt, 0, 0.08 * sin(t * 43) * s.jolt);
    }
  },
};
