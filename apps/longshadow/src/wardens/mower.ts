/** The mower: a trunk of works on two bird's legs, and two long scythe arms that sweep across each other. */
import { FoeAct } from "@vektor/longshadow-wasm";
import type { V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine } from "./rig";
import {
  beam,
  blade,
  chain,
  curve,
  ring,
  rivets,
  rod,
  sheet,
  spring,
  straw,
  turned,
  weight,
  wheel,
} from "./shapes";

const [sin, cos] = [Math.sin, Math.cos];
const SIDES = [-1, 1] as const;

export const mower: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    k.stride = 0.85;
    k.bone("hips", null, [0, 1.02, 0.05]);
    k.bone("trunk", "hips", [0, 1.12, 0.05]);
    k.bone("hood", "trunk", [0, 1.98, 0.1], true);
    k.bone("train", "trunk", [0, 1.5, 0.3]);
    k.bone("pinion", "trunk", [0.17, 1.72, 0.3]);
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.bone(`weight${n}`, "trunk", [s * 0.13, 1.66, 0.02]);
      k.hang(`weight${n}`);
      k.bone(`thigh${n}`, "hips", [s * 0.25, 1.02, 0.05], true);
      k.bone(`shin${n}`, `thigh${n}`, [s * 0.27, 0.6, -0.17], true);
      k.bone(`foot${n}`, `shin${n}`, [s * 0.28, 0.1, 0.05]);
      k.leg(`thigh${n}`, `shin${n}`, `foot${n}`, s < 0 ? 0 : 1, [0, 0, -1]);
      k.bone(`shoulder${n}`, "trunk", [s * 0.34, 1.78, 0], true);
      k.bone(`fore${n}`, `shoulder${n}`, [s * 0.62, 1.4, -0.12], true);
      k.bone(`scythe${n}`, `fore${n}`, [s * 0.68, 0.98, -0.62], true);
      k.bone(`strap${n}`, "trunk", [s * 0.3, 1.2, -0.12]);
      k.hang(`strap${n}`);
    }

    // The frame: four ash posts, bronze corners, the works open between them.
    k.part("hips", "ash", (m) => {
      beam(m, [-0.3, 0, 0], [0.3, 0, 0], 0.15, 0.13);
      beam(m, [0, 0.02, -0.17], [0, 0.02, 0.2], 0.12, 0.1);
    });
    k.part("hips", "bronze", (m) => {
      for (const s of SIDES) {
        turned(
          m,
          [s * 0.2, 0, 0],
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.13],
            [0.02, 0.145],
            [0.1, 0.145],
            [0.12, 0.12],
            [0.12, 0],
          ],
          fine ? 18 : 8,
        );
        if (fine) rivets(m, [s * 0.325, 0.09, 0.05], [s * 0.325, 0.09, -0.05], 3, [s, 0, 0]);
      }
      turned(
        m,
        [0, 0.04, 0],
        [0, 1, 0],
        [
          [0, 0],
          [0, 0.17],
          [0.05, 0.17],
          [0.06, 0.12],
          [0.1, 0.12],
          [0.1, 0],
        ],
        fine ? 20 : 8,
      );
    });
    const corners: V3[] = [
      [-0.21, 0, -0.17],
      [0.21, 0, -0.17],
      [-0.21, 0, 0.19],
      [0.21, 0, 0.19],
    ];
    for (const [i, [x, , z]] of corners.entries())
      k.part("trunk", "ash", (m) =>
        beam(m, [x * 1.02, 0.02, z], [x * 1.18, 0.76, z * 0.92], 0.07, 0.085, {
          bevel: 0.012,
          bow: i % 2 ? 0.006 : -0.004,
        }),
      );
    k.part("trunk", "ash", (m) => {
      for (const z of [-0.17, 0.18]) {
        beam(m, [-0.27, 0.05, z], [0.27, 0.05, z], 0.05, 0.08);
        beam(m, [-0.36, 0.73, z * 0.92], [0.36, 0.73, z * 0.92], 0.06, 0.1);
      }
      // Boards on the back, one of them gone.
      if (fine)
        for (const x of [-0.16, -0.05, 0.17])
          beam(m, [x, 0.08, 0.235], [x * 1.12, 0.6 + 0.1 * Math.abs(x), 0.225], 0.098, 0.018, {
            up: [0, 0, 1],
            bevel: 0.003,
          });
    });
    k.part(
      "trunk",
      "bronze",
      (m) => {
        // Bearing plates left and right, and a breastplate worn by barley.
        for (const s of SIDES) {
          beam(m, [s * 0.262, 0.3, -0.18], [s * 0.262, 0.3, 0.2], 0.012, 0.13, { bevel: 0.003 });
          beam(m, [s * 0.275, 0.56, -0.18], [s * 0.275, 0.56, 0.2], 0.012, 0.1, { bevel: 0.003 });
          if (fine) {
            rivets(m, [s * 0.268, 0.34, -0.15], [s * 0.268, 0.34, 0.17], 5, [s, 0, 0], 0.011);
            rivets(m, [s * 0.281, 0.56, -0.15], [s * 0.281, 0.56, 0.17], 5, [s, 0, 0], 0.011);
          }
        }
        sheet(
          m,
          (u, v) => {
            const a = (u - 0.5) * 1.9;
            const r = 0.255 + 0.05 * sin(v * 2.6);
            return [-sin(a) * r * -1.12, 0.36 + v * 0.36, -0.03 - cos(a) * r * 0.86];
          },
          fine ? 14 : 5,
          fine ? 6 : 2,
          0.01,
        );
        if (fine) {
          for (const v of [0.39, 0.69])
            for (const x of [-0.17, -0.06, 0.06, 0.17])
              rivets(
                m,
                [x, v, -0.278 + x * x * 1.6 - (v > 0.5 ? 0.03 : 0)],
                [x, v, -0.278 + x * x * 1.6 - (v > 0.5 ? 0.03 : 0)],
                1,
                [0, 0, -1],
                0.012,
              );
          ring(m, [0, 0.52, 0.2], [0, 0, 1], 0.03, 0.05, 0.05, 0, 14);
        }
      },
      { crease: 40 },
    );
    k.part("trunk", "iron", (m) => {
      // Axles right through, and the drum that the ropes wind on.
      rod(m, [-0.29, 0.6, 0], [0.29, 0.6, 0], 0.018);
      turned(
        m,
        [-0.2, 0.6, 0],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.075],
          [0.02, 0.075],
          [0.02, 0.05],
          [0.38, 0.05],
          [0.38, 0.075],
          [0.4, 0.075],
          [0.4, 0],
        ],
        fine ? 16 : 6,
      );
      rod(m, [0, 0.38, -0.12], [0, 0.38, 0.32], 0.014);
      rod(m, [0.17, 0.6, -0.1], [0.17, 0.6, 0.3], 0.012);
      if (fine)
        for (const s of SIDES)
          spring(m, [s * 0.235, 0.12, -0.03], [s * 0.235, 0.27, -0.03], 0.028, 6, 0.005);
    });
    if (fine) {
      k.part("trunk", "rope", (m) => {
        for (const s of SIDES)
          turned(
            m,
            [s * 0.13 - 0.045, 0.6, 0],
            [1, 0, 0],
            [
              [0, 0.05],
              [0, 0.066],
              [0.02, 0.071],
              [0.07, 0.071],
              [0.09, 0.066],
              [0.09, 0.05],
            ],
            14,
          );
      });
      k.part("trunk", "straw", (m) => straw(m, [-0.13, 0.12, 0.08], 0.13, 80, 3));
    }
    // The going train at the back, in the open.
    k.part("train", "bronze", (m) => {
      wheel(m, [0, 0, 0], [0, 0, 1], 0.19, 0.024, {
        teeth: fine ? 32 : 0,
        spokes: fine ? 5 : 3,
        segments: 10,
      });
      if (fine)
        wheel(m, [0, 0, -0.05], [0, 0, 1], 0.09, 0.03, {
          teeth: 14,
          spokes: 0,
          rim: 0.05,
          hub: 0.045,
        });
    });
    k.part("pinion", "bronze", (m) =>
      wheel(m, [0, 0, 0], [0, 0, 1], 0.085, 0.028, {
        teeth: fine ? 14 : 0,
        spokes: 0,
        rim: 0.05,
        hub: 0.04,
        segments: 8,
      }),
    );

    // The hood: beaten bronze over the works, low in front, no face under it.
    k.part(
      "hood",
      "bronze",
      (m) => {
        const n = fine ? 22 : 8;
        sheet(
          m,
          (u, v) => {
            const a = -(u - 0.5) * 5.1;
            const w = v * 1.5;
            const front = 0.5 + 0.5 * cos(a);
            const r = 0.36 * cos(w * 0.98) + 0.012;
            return [
              -sin(a) * r,
              -0.12 - 0.13 * front * (1 - v) + 0.25 * sin(w),
              -cos(a) * r * (0.92 + 0.45 * front) + 0.02,
            ];
          },
          n,
          fine ? 9 : 4,
          0.012,
        );
        if (fine) {
          // A rolled rim and a ridge.
          const rim = Array.from({ length: 23 }, (_, i): V3 => {
            const a = -(i / 22 - 0.5) * 5.1;
            const front = 0.5 + 0.5 * cos(a);
            return [
              -sin(a) * 0.444,
              -0.12 - 0.13 * front,
              -cos(a) * 0.444 * (0.92 + 0.45 * front) + 0.02,
            ];
          });
          m.pipe(rim, 0.013, 7);
          for (let i = 2; i < 22; i += 2) {
            const p = rim[i]!;
            rivets(
              m,
              [p[0] * 1.0, p[1] + 0.04, p[2]],
              [p[0], p[1] + 0.04, p[2]],
              1,
              [p[0], 0.2, p[2]],
              0.011,
            );
          }
          ring(m, [0, 0.145, 0.01], [1, 0, 0], 0.028, 0.044, 0.016, 0, 14);
        }
      },
      { crease: 50 },
    );
    k.part("hood", "iron", (m) => rod(m, [0, -0.24, 0], [0, 0.1, 0], 0.024));
    if (fine) k.part("hood", "straw", (m) => straw(m, [0.05, -0.1, 0.16], 0.2, 130, 9));

    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      // A plate over the shoulder, like a slate.
      if (fine)
        k.part(
          "trunk",
          "bronze",
          (m) =>
            sheet(
              m,
              (u, v) => [
                s * 0.24 * v,
                0.03 * cos((v - 0.3) * 3),
                -s * (u - 0.5) * 0.34 * (1 - 0.3 * v * v),
              ],
              6,
              5,
              0.01,
            ),
          { at: [s * 0.27, 0.8, 0], turn: [0, 0, -s * 0.6], crease: 40 },
        );
      // A weight on its rope: what drives it.
      k.part(`weight${n}`, "iron", (m) =>
        weight(m, [0, s < 0 ? -0.16 : -0.3, 0], 0.062, 0.19, fine ? 14 : 6),
      );
      k.part(`weight${n}`, "rope", (m) =>
        m.pipe(
          [
            [0, 0.06, 0],
            [0, s < 0 ? -0.17 : -0.31, 0],
          ],
          0.009,
          fine ? 6 : 3,
        ),
      );

      // Legs: ash in bronze shoes, sinews of rope.
      const knee: V3 = [s * 0.02, -0.42, -0.22];
      const ankle: V3 = [s * 0.01, -0.5, 0.22];
      k.part(`thigh${n}`, "ash", (m) =>
        beam(m, [0, -0.02, 0], knee, 0.105, 0.14, { taper: 0.72, up: [0, 0, 1], bevel: 0.02 }),
      );
      k.part(`thigh${n}`, "bronze", (m) => {
        turned(
          m,
          [knee[0] - 0.075, knee[1], knee[2]],
          [1, 0, 0],
          [
            [0, 0],
            [0, 0.062],
            [0.012, 0.075],
            [0.138, 0.075],
            [0.15, 0.062],
            [0.15, 0],
          ],
          fine ? 16 : 7,
        );
        if (fine) {
          beam(m, [s * 0.008, -0.13, -0.065], [s * 0.012, -0.19, -0.098], 0.113, 0.146, {
            up: [0, 0, 1],
            bevel: 0.02,
          });
          rivets(m, [s * 0.066, -0.16, -0.04], [s * 0.066, -0.17, -0.12], 2, [s, 0, 0]);
        }
      });
      k.part(`shin${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], ankle, 0.08, 0.1, { taper: 0.7, up: [0, 0, 1], bevel: 0.015 }),
      );
      if (fine) {
        k.part(`shin${n}`, "iron", (m) => {
          // The tendon: a rod in a spring behind the shin.
          rod(m, [0, 0.03, 0.09], [ankle[0], ankle[1] + 0.09, ankle[2] + 0.045], 0.011);
          spring(m, [0, -0.06, 0.115], [s * 0.004, -0.2, 0.172], 0.026, 6, 0.0055);
        });
        k.part(`shin${n}`, "leather", (m) => {
          for (const t of [0.35, 0.62])
            beam(
              m,
              [ankle[0] * t, ankle[1] * t, ankle[2] * t],
              [ankle[0] * t, ankle[1] * (t + 0.09), ankle[2] * (t + 0.09)],
              0.086,
              0.1,
              { up: [0, 0, 1], bevel: 0.02 },
            );
        });
      }
      k.part(`foot${n}`, "bronze", (m) => {
        turned(
          m,
          [-0.06, 0, 0],
          [1, 0, 0],
          [
            [0, 0],
            [0, 0.05],
            [0.12, 0.05],
            [0.12, 0],
          ],
          fine ? 12 : 6,
        );
        // Three toes and a spur, flat iron shoes for soft ground.
        for (const a of [-0.45, 0, 0.45])
          beam(m, [0, -0.045, -0.02], [sin(a) * 0.26, -0.075, -cos(a) * 0.29], 0.065, 0.05, {
            taper: 0.55,
            bevel: 0.01,
          });
        beam(m, [0, -0.045, 0.02], [0, -0.08, 0.16], 0.06, 0.04, { taper: 0.6, bevel: 0.01 });
      });

      // Arms: a round shoulder, a timber, the long snath with its blade.
      const elbow: V3 = [s * 0.28, -0.38, -0.12];
      const wrist: V3 = [s * 0.06, -0.42, -0.5];
      k.part(
        `shoulder${n}`,
        "bronze",
        (m) => {
          turned(
            m,
            [s * -0.07, 0, 0],
            [s, 0, 0],
            [
              [0, 0],
              [0, 0.09],
              [0.03, 0.115],
              [0.09, 0.115],
              [0.14, 0.08],
              [0.155, 0],
            ],
            fine ? 18 : 8,
          );
          turned(
            m,
            [elbow[0], elbow[1], elbow[2] - 0.06],
            [0, 0, 1],
            [
              [0, 0],
              [0, 0.05],
              [0.012, 0.062],
              [0.108, 0.062],
              [0.12, 0.05],
              [0.12, 0],
            ],
            fine ? 14 : 6,
          );
        },
        { crease: 40 },
      );
      k.part(`shoulder${n}`, "ash", (m) =>
        beam(m, [s * 0.03, -0.03, 0], elbow, 0.085, 0.1, { taper: 0.85, bevel: 0.016 }),
      );
      k.part(`fore${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], wrist, 0.075, 0.09, { taper: 0.8, bevel: 0.014 }),
      );
      if (fine) {
        k.part(`fore${n}`, "iron", (m) => {
          rod(m, [s * 0.052, -0.02, 0.04], [s * 0.1, -0.36, -0.44], 0.009);
          spring(m, [s * 0.055, -0.04, 0.02], [s * 0.07, -0.15, -0.13], 0.02, 6, 0.0045);
        });
        k.part(`fore${n}`, "leather", (m) =>
          beam(
            m,
            [wrist[0] * 0.55, wrist[1] * 0.55, wrist[2] * 0.55],
            [wrist[0] * 0.68, wrist[1] * 0.68, wrist[2] * 0.68],
            0.08,
            0.094,
            { bevel: 0.014 },
          ),
        );
      }
      k.part(
        `scythe${n}`,
        "bronze",
        (m) => {
          turned(
            m,
            [0, 0.09, 0],
            [0, -1, 0],
            [
              [0, 0],
              [0, 0.045],
              [0.02, 0.06],
              [0.16, 0.06],
              [0.18, 0.045],
              [0.18, 0],
            ],
            fine ? 14 : 6,
          );
          // The blade: 1.7 m, forged, curved inwards.
          const line = curve(
            [
              [0, -0.04, 0],
              [s * 0.05, -0.34, -0.3],
              [s * 0.04, -0.62, -0.62],
              [-s * 0.16, -0.78, -1.02],
              [-s * 0.5, -0.8, -1.36],
            ],
            fine ? 6 : 2,
          );
          blade(
            m,
            line,
            [-s, -0.15, 0.55],
            (t) => 0.05 + 0.105 * sin(Math.min(1, t * 1.5) * 1.75) * (1 - t * t * t * 0.93),
            0.014,
          );
          if (fine) rivets(m, [s * 0.028, -0.12, -0.1], [s * 0.052, -0.3, -0.27], 3, [s, 0, 0.3]);
        },
        { crease: 28 },
      );

      k.part(`strap${n}`, "leather", (m) =>
        beam(m, [0, 0, 0], [s * 0.015, s < 0 ? -0.33 : -0.24, -0.01], 0.042, 0.006, {
          up: [s, 0, 0.3],
          bevel: 0.001,
        }),
      );
    }
    if (fine)
      k.part("hips", "iron", (m) =>
        chain(
          m,
          [
            [-0.14, -0.05, -0.16],
            [-0.07, -0.13, -0.18],
            [0.03, -0.14, -0.18],
            [0.14, -0.05, -0.16],
          ],
          0.05,
        ),
      );
  },

  pose(p: Pose, s: State): void {
    const breath = sin(s.time * 1.1 + s.own * 6);
    const pace = Math.min(1, s.speed / 3.5);
    const sway = s.lift[0]! - s.lift[1]!;
    p.spin("train", 0, 0, -s.walked * 1.8 - s.time * 0.35);
    p.spin("pinion", 0, 0, (s.walked * 1.8 + s.time * 0.35) * 2.25);
    // Walking: over the leg that stands, a dip with every step.
    p.move("hips", sway * -0.05, -0.05 - 0.035 * (s.lift[0]! + s.lift[1]!) - 0.05 * pace, 0);
    p.turn("hips", -0.1 * pace, 0.1 * sway, sway * 0.07);
    p.turn("trunk", -0.14 - 0.16 * pace, -0.16 * sway, -sway * 0.05);
    p.turn("hood", 0.05 * breath, 0, 0);
    // Arms at rest: scythes low, one behind the other.
    let [open, high, out] = [0.05 + 0.03 * breath, 0, 0];
    switch (s.act) {
      case FoeAct.rest:
        // At its work: slow strokes over grass that has long been cut.
        out = 0.45 * sin(s.time * 0.9);
        p.turn("trunk", -0.12, 0.35 * sin(s.time * 0.9), 0);
        p.turn("hood", -0.12, 0.1 * sin(s.time * 0.45), 0);
        p.rate = 4;
        break;
      case FoeAct.walk:
        open = 0.2;
        break;
      case FoeAct.notice:
        // Straightens up, everything stops, the blades come off the ground.
        p.move("hips", 0, 0.07, 0);
        p.turn("trunk", 0.2, 0, 0);
        p.turn("hood", 0.24, 0, 0.1);
        [open, high] = [0.35, 0.35];
        p.rate = 6;
        break;
      case FoeAct.chase:
        [open, high] = [0.55, 0.25];
        break;
      case FoeAct.search:
        p.turn("trunk", 0.05, 0.6 * sin(s.time * 0.8), 0);
        p.turn("hood", -0.1, 0.5 * sin(s.time * 0.8 + 0.5), 0);
        open = 0.3;
        p.rate = 4;
        break;
      case FoeAct.stagger:
        p.move("hips", 0, -0.16, 0.1);
        p.turn(
          "trunk",
          0.5 * Math.exp(-s.since * 1.4),
          0.3 * sin(s.since * 9) * Math.exp(-s.since * 3),
          0.2,
        );
        p.turn("hood", 0.4, 0, -0.3);
        [open, high] = [1, 0.5];
        p.rate = 14;
        break;
      case FoeAct.move:
        if (s.move === "mow") {
          // Both arms wide, then stroke after stroke as it drives on.
          if (s.stage === 0) {
            p.move("hips", 0, -0.14, 0.12);
            p.turn("trunk", 0.12, 0, 0);
            [open, high] = [1.25 * s.done + 0.3, 0.15];
          } else if (s.stage === 1) {
            const w = cos(s.done * Math.PI * 5);
            p.move("hips", 0, -0.12, -0.1);
            p.turn("trunk", -0.3, 0.25 * w, 0);
            [open, out] = [0.35, 1.15 * w];
            p.rate = 26;
          } else {
            p.turn("trunk", -0.45 * (1 - s.done), 0, 0);
            p.move("hips", 0, -0.12 * (1 - s.done), 0);
            open = -0.35 + 0.4 * s.done;
            p.rate = 5;
          }
        } else if (s.stage === 0) {
          // One long swing: wound up to its right, blades back.
          p.move("hips", 0, -0.12 * s.done, 0.06);
          p.turn("hips", 0, -0.25 * s.done, 0);
          p.turn("trunk", 0.1, -0.95 * s.done, -0.1 * s.done);
          p.turn("hood", 0, 0.7 * s.done, 0);
          [out, high] = [-0.75 * s.done, 0.12];
          p.rate = 7;
        } else if (s.stage === 1) {
          p.move("hips", 0, -0.18, -0.12);
          p.turn("hips", 0, 0.3, 0);
          p.turn("trunk", -0.28, -0.95 + 2.1 * s.done, 0.08);
          p.turn("hood", 0.1, -0.5 * s.done, 0);
          out = -0.75 + 1.9 * s.done;
          p.rate = 32;
        } else {
          const back = 1 - s.done;
          p.move("hips", 0, -0.18 * back, -0.08 * back);
          p.turn("trunk", -0.34 * back, 1.1 * back * back, 0);
          p.turn("hood", -0.25 * back, 0, 0);
          out = 1.0 * back * back;
          p.rate = 5;
        }
        break;
    }
    // `open` spreads both, `out` carries both to the left, `high` lifts them.
    p.turn("shoulderL", 0.25 * high, 0.75 * out + open * 0.8, -0.5 * high);
    p.turn("shoulderR", 0.25 * high, 0.75 * out - open * 0.8, 0.5 * high);
    p.turn("foreL", 0.5 * high, 0.45 * out + open * 0.35, 0);
    p.turn("foreR", 0.5 * high, 0.45 * out - open * 0.35, 0);
    // The blades stay a hand above the ground, however the trunk leans.
    const level = 0.06 - p.turned("trunk", 0) - p.turned("hips", 0);
    p.turn("foreL", level * 0.5, 0, 0);
    p.turn("foreR", level * 0.5, 0, 0);
    p.turn("scytheL", 0.35 * high + level * 0.6, 0.3 * out + 0.2 * open, 0);
    p.turn("scytheR", 0.35 * high + level * 0.6, 0.3 * out - 0.2 * open, 0);
    if (s.jolt > 0) {
      p.turn("trunk", 0.35 * s.jolt, 0.12 * sin(s.time * 40) * s.jolt, 0);
      p.turn("hood", 0.4 * s.jolt, 0, 0.2 * s.jolt);
    }
  },
};
