/** The lamp-bearer: a broad, stooped carrier with a storm lantern on a long pole and a heavy swatter for a hand. */
import { FoeAct } from "@vektor/longshadow-wasm";
import type { V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine } from "./rig";
import {
  beam,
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

const [sin, cos, min, max, PI] = [Math.sin, Math.cos, Math.min, Math.max, Math.PI];
const SIDES = [-1, 1] as const;

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const from = (a: V3, b: V3): V3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
const part = (a: V3, t: number): V3 => [a[0] * t, a[1] * t, a[2] * t];

// The arms in the model: shoulder, elbow, wrist. The right one holds the pole.
const L: readonly V3[] = [
  [-0.5, 1.8, -0.1],
  [-0.7, 1.28, 0.06],
  [-0.71, 0.9, -0.38],
];
const R: readonly V3[] = [
  [0.5, 1.8, -0.1],
  [0.7, 1.45, -0.2],
  [0.4, 2.16, -0.45],
];
const TIP: V3 = [0.34, 2.47, -1.02];
const BUTT: V3 = [0.46, 1.62, 0.62];
/** Along the pole, towards the lamp. */
const POLE = ((): V3 => {
  const d = from(BUTT, TIP);
  return part(d, 1 / Math.hypot(...d));
})();
/** The middle of the lantern, below the pole's end. */
const LANTERN: V3 = [TIP[0], TIP[1] - 0.42, TIP[2]];

function lantern(k: Kit): void {
  const { fine } = k;
  const n = fine ? 16 : 6;
  k.part("lamp", "iron", (m) => {
    if (fine)
      chain(
        m,
        [
          [0, 0, 0],
          [0, -0.13, 0],
        ],
        0.055,
      );
    else rod(m, [0, 0, 0], [0, -0.14, 0], 0.012, 3);
  });
  k.part("lamp", "bronze", (m) => {
    // Cap with its chimney, and the oil pan below.
    turned(
      m,
      [0, -0.24, 0],
      [0, 1, 0],
      [
        [0, 0],
        [0, 0.205],
        [0.018, 0.21],
        [0.06, 0.12],
        [0.075, 0.075],
        [0.1, 0.07],
        [0.11, 0.095],
        [0.125, 0.09],
        [0.13, 0],
      ],
      n,
    );
    turned(
      m,
      [0, -0.66, 0],
      [0, 1, 0],
      [
        [0, 0],
        [0, 0.07],
        [0.02, 0.15],
        [0.07, 0.18],
        [0.095, 0.17],
        [0.095, 0],
      ],
      n,
    );
    const posts = fine ? 6 : 4;
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * PI * 2 + 0.2;
      const at = (r: number, y: number): V3 => [sin(a) * r, y, cos(a) * r];
      if (fine)
        m.pipe(
          curve([at(0.15, -0.57), at(0.182, -0.45), at(0.182, -0.34), at(0.16, -0.23)], 3),
          0.011,
          5,
        );
      else rod(m, at(0.16, -0.57), at(0.16, -0.23), 0.014, 3);
    }
    if (fine) {
      for (const y of [-0.47, -0.32]) ring(m, [0, y, 0], [0, 1, 0], 0.174, 0.19, 0.012, 0, 18);
      ring(m, [0, -0.09, 0], [0, 0, 1], 0.025, 0.042, 0.012, 0, 10);
      rod(m, [0, -0.67, 0], [0, -0.73, 0], 0.014, 6);
    }
  });
  k.part("lamp", "glow", (m) =>
    turned(
      m,
      [0, -0.56, 0],
      [0, 1, 0],
      [
        [0, 0],
        [0.015, 0.055],
        [0.08, 0.098],
        [0.16, 0.082],
        [0.24, 0.035],
        [0.29, 0],
      ],
      fine ? 12 : 5,
    ),
  );
}

export const lampbearer: Machine = {
  shine: (s: State): number =>
    s.extra > 0 ? 0.85 + 0.09 * sin(s.time * 13) * sin(s.time * 7.3) : 0,
  lights: [{ bone: "lamp", at: LANTERN, color: [8, 4.6, 1.9], range: 11 }],

  build(k: Kit): void {
    const { fine } = k;
    k.stride = 0.85;
    k.bone("hips", null, [0, 0.98, 0.08]);
    k.bone("trunk", "hips", [0, 1.1, 0.08]);
    k.bone("hood", "trunk", [0, 1.95, -0.36], true);
    k.bone("gear", "trunk", [-0.2, 1.62, 0.36]);
    k.bone("pinion", "trunk", [0.07, 1.46, 0.37]);
    k.bone("weight", "trunk", [-0.2, 1.38, 0.3], true);
    k.hang("weight");
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.bone(`thigh${n}`, "hips", [s * 0.25, 0.98, 0.08], true);
      k.bone(`shin${n}`, `thigh${n}`, [s * 0.31, 0.55, -0.14], true);
      k.bone(`foot${n}`, `shin${n}`, [s * 0.32, 0.12, 0.1]);
      k.leg(`thigh${n}`, `shin${n}`, `foot${n}`, s < 0 ? 0 : 1, [0, 0, -1]);
      const [shoulder, elbow, wrist] = s < 0 ? L : R;
      k.bone(`shoulder${n}`, "trunk", shoulder!, true);
      k.bone(`fore${n}`, `shoulder${n}`, elbow!, true);
      k.bone(`hand${n}`, `fore${n}`, wrist!);
      k.arm(`shoulder${n}`, `fore${n}`, `hand${n}`, [s, 0, 0.6]);
      k.bone(`flask${n}`, "hips", [s * (s < 0 ? 0.36 : 0.34), 0.96, 0.2]);
      k.hang(`flask${n}`);
    }
    k.bone("pole", "handR", R[2]!);
    k.bone("lamp", "pole", TIP, true);
    k.hang("lamp");

    // Hips: a heavy cross timber on two round joints.
    k.part("hips", "ash", (m) => {
      beam(m, [-0.26, 0, 0], [0.26, 0, 0], 0.2, 0.16, { bevel: 0.03 });
      beam(m, [0, 0, -0.02], [0, 0.2, 0.02], 0.17, 0.17);
    });
    k.part("hips", "bronze", (m) => {
      for (const s of SIDES) {
        turned(
          m,
          [s * 0.18, 0, 0],
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.12],
            [0.02, 0.14],
            [0.11, 0.14],
            [0.13, 0.1],
            [0.13, 0],
          ],
          fine ? 18 : 8,
        );
        if (fine)
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * PI * 2;
            rivet(m, [s * 0.31, sin(a) * 0.07, cos(a) * 0.07], [s, 0, 0]);
          }
      }
    });

    // Trunk: bent staves like a cooper's work, hooped, under a wide yoke.
    k.part("trunk", "ash", (m) => {
      const n = fine ? 11 : 7;
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.5) * 4.1;
        // One stave is missing at the right.
        if (i === (fine ? 8 : 5)) continue;
        const at = (y: number, r: number, z: number): V3 => [sin(a) * r, y, cos(a) * r * 0.72 + z];
        const w = fine ? 0.085 : 0.14;
        const up: V3 = [sin(a), 0, cos(a)];
        const mid = at(0.37, 0.34, 0.03);
        beam(m, at(0.03, 0.2, 0), mid, w, 0.03, { up, bevel: 0.006 });
        beam(m, mid, at(0.75, 0.3, -0.12), w, 0.03, { up, bevel: 0.006 });
      }
      beam(m, [-0.54, 0.73, -0.18], [0.54, 0.73, -0.18], 0.17, 0.14, { bevel: 0.03 });
      beam(m, [0, 0.68, -0.16], [0, 0.84, -0.38], 0.11, 0.09);
    });
    k.part("trunk", "bronze", (m) => {
      for (const [y, r, z] of [
        [0.16, 0.268, 0.01],
        [0.56, 0.335, -0.05],
      ] as const) {
        const c = fine ? 18 : 6;
        const at = (i: number, out: number, h: number): V3 => {
          const a = (i / c - 0.5) * 4.3;
          return [sin(a) * (r + out), y + h, cos(a) * (r + out) * 0.72 + z];
        };
        sheet(m, (u, v) => at(u * c, 0.028, v * 0.075), c, 1, 0.014);
        if (fine) for (let i = 1; i < c; i += 2) rivet(m, at(i, 0.03, 0.037), at(i, 1, 0));
      }
      // Caps on the yoke, where the arms hang.
      for (const s of SIDES)
        turned(
          m,
          [s * 0.43, 0.7, -0.18],
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.12],
            [0.11, 0.135],
            [0.16, 0.08],
            [0.17, 0],
          ],
          fine ? 16 : 7,
        );
    });
    // The back it carries the night on: a humped bronze cowl of two plates.
    k.part(
      "trunk",
      "bronze",
      (m) => {
        for (const s of SIDES)
          sheet(
            m,
            (u, v) => {
              const a = (s < 0 ? u - 1 : u) * 1.45 - (s < 0 ? 0.015 : -0.015);
              const w = -0.15 + v * 1.55;
              const r = 0.42 - (s > 0 ? 0.015 : 0);
              return [
                sin(a) * r * (0.55 + 0.45 * cos(w * 0.9)),
                0.8 + sin(w) * 0.34 * (0.4 + 0.6 * cos(a * 0.8)),
                cos(w) * 0.4 - 0.14 + (cos(a) - 1) * 0.1,
              ];
            },
            fine ? 8 : 3,
            fine ? 8 : 3,
            0.012,
          );
        if (fine) {
          for (const s of SIDES)
            for (let i = 0; i < 5; i++) {
              const w = 0.1 + i * 0.27;
              rivet(
                m,
                [s * 0.04, 0.8 + sin(w) * 0.34, cos(w) * 0.4 - 0.14],
                [0, sin(w), cos(w)],
                0.013,
              );
            }
        }
      },
      { crease: 50 },
    );
    k.part("trunk", "iron", (m) => {
      rod(m, [-0.36, 0.52, 0.27], [0.22, 0.52, 0.27], 0.018);
      rod(m, [0.07, 0.36, 0.14], [0.07, 0.36, 0.3], 0.014);
      turned(
        m,
        [-0.02, 0.52, 0.27],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.085],
          [0.025, 0.085],
          [0.025, 0.055],
          [0.17, 0.055],
          [0.17, 0.085],
          [0.195, 0.085],
          [0.195, 0],
        ],
        fine ? 14 : 6,
      );
      if (fine) {
        spring(m, [0.24, 0.12, 0.24], [0.27, 0.62, 0.21], 0.034, 9, 0.007);
        chain(
          m,
          [
            [-0.2, 0.52, 0.3],
            [-0.2, 0.3, 0.24],
          ],
          0.05,
        );
      }
    });
    if (fine) {
      k.part("trunk", "rope", (m) => {
        turned(
          m,
          [0, 0.52, 0.27],
          [1, 0, 0],
          [
            [0, 0.05],
            [0, 0.072],
            [0.15, 0.072],
            [0.15, 0.05],
          ],
          14,
        );
      });
      k.part("trunk", "straw", (m) => {
        straw(m, [0.2, 0.96, 0.08], 0.14, 90, 21);
        straw(m, [-0.12, 0.14, 0.2], 0.13, 45, 25);
      });
    }
    k.part("gear", "bronze", (m) =>
      wheel(m, [0, 0, 0], [0, 0, 1], 0.19, 0.028, {
        teeth: fine ? 28 : 0,
        spokes: fine ? 5 : 3,
        segments: 10,
      }),
    );
    k.part("pinion", "bronze", (m) =>
      wheel(m, [0, 0, 0], [0, 0, 1], 0.09, 0.032, {
        teeth: fine ? 13 : 0,
        spokes: 0,
        rim: 0.05,
        hub: 0.04,
        segments: 8,
      }),
    );
    k.part("weight", "iron", (m) => weight(m, [0, -0.2, 0.02], 0.1, 0.27, fine ? 14 : 6));
    k.part("weight", "rope", (m) => rod(m, [0, 0.02, 0], [0, -0.22, 0.02], 0.011, fine ? 6 : 3));

    // The head end, low under the pole: a lamp-trimmer's cap with a deep brim.
    k.part(
      "hood",
      "bronze",
      (m) =>
        turned(
          m,
          [0, -0.05, -0.03],
          [0, 1, -0.4],
          [
            [0, 0],
            [0, 0.13],
            [-0.05, 0.24],
            [-0.03, 0.245],
            [0.03, 0.18],
            [0.11, 0.145],
            [0.17, 0.08],
            [0.19, 0],
          ],
          fine ? 20 : 8,
        ),
      { crease: 40 },
    );
    k.part("hood", "iron", (m) => rod(m, [0, -0.11, 0.14], [0, 0, -0.03], 0.035, fine ? 8 : 4));

    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      // Short heavy legs, broad round soles.
      const knee: V3 = [s * 0.06, -0.43, -0.22];
      const ankle: V3 = [s * 0.01, -0.43, 0.24];
      k.part(`thigh${n}`, "ash", (m) =>
        beam(m, [s * 0.04, 0, 0], knee, 0.14, 0.18, { taper: 0.75, up: [0, 0, 1], bevel: 0.03 }),
      );
      k.part(`thigh${n}`, "bronze", (m) =>
        turned(
          m,
          [knee[0] - 0.095, knee[1], knee[2]],
          [1, 0, 0],
          [
            [0, 0],
            [0, 0.08],
            [0.015, 0.095],
            [0.175, 0.095],
            [0.19, 0.08],
            [0.19, 0],
          ],
          fine ? 16 : 7,
        ),
      );
      k.part(`shin${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], ankle, 0.12, 0.14, { taper: 0.8, up: [0, 0, 1], bevel: 0.025 }),
      );
      if (fine) {
        k.part(`shin${n}`, "iron", (m) => {
          rod(m, [0, 0.02, 0.12], [0, ankle[1] + 0.1, ankle[2] + 0.06], 0.012);
          spring(m, [0, -0.04, 0.13], [0, -0.18, 0.18], 0.032, 6, 0.007);
        });
        k.part(`shin${n}`, "bronze", (m) => {
          beam(m, part(ankle, 0.55), part(ankle, 0.72), 0.14, 0.16, { up: [0, 0, 1] });
          rivets(
            m,
            [s * 0.07, ankle[1] * 0.6, ankle[2] * 0.6],
            [s * 0.07, ankle[1] * 0.68, ankle[2] * 0.68],
            2,
            [s, 0, 0],
          );
        });
      }
      k.part(`foot${n}`, "bronze", (m) => {
        rod(m, [-0.09, 0, 0], [0.09, 0, 0], 0.05, fine ? 10 : 5);
        turned(
          m,
          [0, -0.12, -0.03],
          [0, 1, 0],
          [
            [0, 0],
            [0, 0.17],
            [0.025, 0.18],
            [0.06, 0.12],
            [0.13, 0.05],
            [0.13, 0],
          ],
          fine ? 14 : 6,
        );
        for (const a of [-0.6, 0.6])
          beam(m, [0, -0.08, -0.06], [sin(a) * 0.24, -0.095, -cos(a) * 0.28], 0.075, 0.045, {
            taper: 0.6,
          });
      });
      // A jar of lamp oil on a strap.
      k.part(`flask${n}`, "leather", (m) =>
        beam(m, [0, 0, 0], [s * 0.01, s < 0 ? -0.18 : -0.12, 0], 0.035, 0.008, { up: [s, 0, 0] }),
      );
      k.part(`flask${n}`, "bronze", (m) =>
        turned(
          m,
          [s * 0.01, s < 0 ? -0.42 : -0.36, 0],
          [0, 1, 0],
          [
            [0, 0],
            [0, 0.07],
            [0.03, 0.095],
            [0.13, 0.09],
            [0.18, 0.035],
            [0.23, 0.03],
            [0.245, 0],
          ],
          fine ? 12 : 5,
        ),
      );

      // Arms.
      const [shoulder, elbow, wrist] = s < 0 ? L : R;
      const upper = from(shoulder!, elbow!);
      const fore = from(elbow!, wrist!);
      k.part(`shoulder${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], upper, 0.13, 0.15, { taper: 0.8, bevel: 0.025 }),
      );
      k.part(`shoulder${n}`, "bronze", (m) => {
        turned(
          m,
          [-0.08, 0, 0],
          [1, 0, 0],
          [
            [0, 0],
            [0, 0.095],
            [0.16, 0.095],
            [0.16, 0],
          ],
          fine ? 14 : 6,
        );
        rod(m, add(upper, [-0.085, 0, 0]), add(upper, [0.085, 0, 0]), 0.07, fine ? 12 : 6);
      });
      k.part(`fore${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], fore, 0.11, 0.12, { taper: 0.8, bevel: 0.02 }),
      );
      if (fine) {
        k.part(`fore${n}`, "iron", (m) => {
          rod(m, [s * 0.08, 0, 0.04], add(fore, [s * 0.06, 0, 0.06]), 0.01);
          spring(
            m,
            [s * 0.083, 0, 0.04],
            add(part(fore, 0.45), [s * 0.074, 0, 0.05]),
            0.025,
            8,
            0.0055,
          );
        });
        k.part(`fore${n}`, "leather", (m) =>
          beam(m, part(fore, 0.62), part(fore, 0.8), 0.112, 0.122, { bevel: 0.02 }),
        );
      }
      k.part(`hand${n}`, "bronze", (m) =>
        rod(m, [-0.075, 0, 0], [0.075, 0, 0], 0.055, fine ? 12 : 6),
      );
    }

    // The left hand: a swatter as broad as a winnowing pan, ribbed and riveted.
    const dir: V3 = [-0.02, -0.82, -0.57];
    const along = (d: number, x = 0): V3 => [dir[0] * d + x, dir[1] * d, dir[2] * d];
    k.part("handL", "ash", (m) => beam(m, along(-0.08), along(0.34), 0.075, 0.075));
    k.part(
      "handL",
      "bronze",
      (m) => {
        sheet(
          m,
          (u, v) => {
            const half = 0.12 + 0.12 * sin(v * 2.2);
            const d = 0.22 + v * 0.53;
            const x = (u - 0.5) * 2;
            const cup = 0.07 * x * x + 0.05 * v * v;
            const p = along(d, x * half);
            return [p[0], p[1] + 0.57 * cup, p[2] - 0.82 * cup];
          },
          fine ? 8 : 3,
          fine ? 7 : 2,
          0.016,
        );
        for (const x of fine ? [-0.14, 0, 0.14] : [0])
          beam(m, along(0.2, x * 0.4), along(0.7, x), 0.028, 0.035, { up: [0, 0.57, -0.82] });
        if (fine) {
          for (let i = 0; i < 4; i++)
            rivet(m, add(along(0.3 + i * 0.12), [0, 0.012, -0.018]), [0, 0.57, -0.82], 0.015);
          rod(m, along(0.74, -0.2), along(0.74, 0.2), 0.02, 6);
        }
      },
      { crease: 40 },
    );

    // The pole, over the hand, a counter-knob at its butt and a hook at its end.
    const grip = R[2]!;
    const butt = from(grip, BUTT);
    const tip = from(grip, TIP);
    k.part("pole", "ash", (m) =>
      beam(m, butt, tip, 0.075, 0.075, {
        taper: 0.75,
        bevel: 0.022,
        bow: 0.015,
        parts: fine ? 5 : 2,
      }),
    );
    k.part("pole", "bronze", (m) => {
      turned(
        m,
        add(butt, part(POLE, -0.07)),
        POLE,
        [
          [0, 0],
          [0, 0.06],
          [0.03, 0.08],
          [0.1, 0.075],
          [0.13, 0.045],
          [0.13, 0],
        ],
        fine ? 12 : 5,
      );
      m.pipe(
        curve(
          [
            add(tip, part(POLE, -0.14)),
            tip,
            add(tip, [0, 0.07, -0.07]),
            add(tip, [0, 0, -0.1]),
            add(tip, [0, -0.02, -0.03]),
          ],
          fine ? 4 : 1,
        ),
        0.022,
        fine ? 7 : 3,
      );
    });
    if (fine) {
      k.part("pole", "leather", (m) => {
        for (const d of [-0.16, -0.07, 0.09])
          rod(m, part(POLE, d), part(POLE, d + 0.055), 0.048, 8);
      });
      k.part("pole", "rope", (m) =>
        rod(m, add(tip, part(POLE, -0.3)), add(tip, part(POLE, -0.2)), 0.042, 8),
      );
    }
    lantern(k);
  },

  pose(p: Pose, s: State): void {
    const t = s.time;
    const pace = min(1, s.speed / 3);
    const sway = s.lift[0]! - s.lift[1]!;
    const breath = sin(t * 0.9 + s.own * 6);
    p.spin("gear", 0, 0, s.walked * 1.6 + t * 0.3);
    p.spin("pinion", 0, 0, -(s.walked * 1.6 + t * 0.3) * 2.1);
    let dip = -0.03 - 0.035 * (s.lift[0]! + s.lift[1]!) - 0.05 * pace;
    let back = 0;
    let lean = -0.08 - 0.14 * pace;
    let twist = -0.12 * sway;
    let nod = 0;
    // Arms from the rest pose: shoulder pitch and yaw, elbow pitch. `pole` is its pitch in the world, `slide` through the fist.
    let [lx, ly, le, lh] = [0.02 * breath, 0, 0.02 * breath, 0];
    let [rx, ry, re] = [0, 0, 0];
    let pole = 0.03 * breath;
    let slide = 0;
    let shield = 0;

    switch (s.act) {
      case FoeAct.rest: {
        // Lights a harvest that was brought in long ago: the lamp goes slowly up and over the rows.
        const up = sin(t * 0.33 + s.own * 6);
        twist = 0.35 * sin(t * 0.21);
        [rx, re] = [0.18 * up, 0.14 * up];
        pole = 0.16 * up;
        nod = -0.1 + 0.12 * up;
        p.rate = 4;
        break;
      }
      case FoeAct.walk:
        lx = 0.2 * sway;
        break;
      case FoeAct.notice:
        // Straightens, draws the lamp in and puts its broad hand before it.
        lean = 0.1;
        dip = 0.02;
        nod = 0.2;
        [rx, re] = [-0.3, 0.3];
        pole = 0.28;
        slide = -0.3;
        shield = 1;
        p.rate = 6;
        break;
      case FoeAct.chase:
        [lx, le] = [0.45 + 0.15 * sway, 0.35];
        pole = 0.1;
        break;
      case FoeAct.search: {
        const look = sin(t * 0.7);
        twist = 0.55 * look;
        lean = -0.2;
        nod = -0.15 + 0.2 * sin(t * 1.1);
        p.turn("hood", 0, 0.5 * look, 0);
        [rx, re] = [0.45, -0.35];
        pole = -0.1 + 0.2 * sin(t * 1.1);
        slide = 0.25;
        [lx, le] = [0.5, 0.5];
        p.rate = 4;
        break;
      }
      case FoeAct.stagger: {
        const hit = Math.exp(-s.since * 1.5);
        dip = -0.2;
        back = 0.14;
        lean = 0.35 * hit - 0.1;
        twist = 0.2 * sin(s.since * 8) * hit;
        nod = 0.4 * hit;
        [lx, le] = [0.8 * hit, 0.3];
        [rx, re] = [-0.2 * hit, -0.3 * hit];
        pole = 0.4 * hit - 0.25;
        p.rate = 12;
        break;
      }
      case FoeAct.move: {
        const e = s.done * s.done * (3 - 2 * s.done);
        const aimYaw = max(-0.5, min(0.5, Math.atan2(-s.aim[0]!, -s.aim[2]!)));
        if (s.move === "swat") {
          if (s.stage === 0) {
            // The pan goes up and across to the far side of its body.
            const w = min(1, s.done * 1.5);
            twist = aimYaw - 0.95 * w;
            lean = 0.12 * w;
            dip = -0.1 * w;
            [lx, ly, le, lh] = [2.2 * w, -0.9 * w, 0.75 * w, 0.3 * w];
            [rx, re] = [-0.5 * w, 0.2 * w];
            pole = 0.2 * w;
            slide = -0.3 * w;
            p.rate = 8;
          } else if (s.stage === 1) {
            twist = aimYaw - 0.95 + 2.0 * e;
            lean = -0.15 - 0.4 * e;
            dip = -0.2;
            back = -0.25;
            [lx, ly, le, lh] = [2.2 - 1.0 * e, -0.9 + 1.8 * e, 0.6 - 0.35 * e, -0.2];
            [rx, re] = [-0.5, 0.2];
            slide = -0.3;
            p.rate = 32;
          } else {
            const q = 1 - e;
            twist = 1.05 * q;
            lean = -0.55 * q - 0.08;
            dip = -0.2 * q - 0.03;
            back = -0.25 * q;
            [lx, ly, le] = [0.7 * q, 0.9 * q, 0.25 * q];
            p.rate = 5;
          }
        } else if (s.stage === 0) {
          // The pole drawn far back, levelled like a ram.
          const w = min(1, s.done * 1.5);
          twist = aimYaw - 0.5 * w;
          lean = 0.12 * w;
          dip = -0.22 * w;
          back = 0.22 * w;
          [rx, ry, re] = [-0.55 * w, -0.2 * w, -1.1 * w];
          pole = -0.45 * w;
          slide = -0.35 * w;
          [lx, le] = [1.3 * w, 0.4 * w];
          p.rate = 8;
        } else {
          const q = s.stage === 1 ? 1 : 1 - e;
          twist = (aimYaw + 0.3) * q;
          lean = -0.55 * q - 0.08;
          dip = -0.2 * q - 0.03;
          back = -0.55 * q;
          [rx, ry, re] = [1.0 * q, 0.25 * q, -2.25 * q];
          pole = -0.42 * q;
          slide = 0.85 * q;
          [lx, le] = [-0.7 * q, -0.1 * q];
          p.rate = s.stage === 1 ? 30 : 5;
        }
        break;
      }
    }

    p.move("hips", -0.08 * sway, dip, back);
    p.turn("hips", -0.05 * pace, 0.1 * sway, 0.08 * sway);
    p.turn("trunk", lean, twist, -0.05 * sway);
    p.turn("hood", nod - lean * 0.5, -twist * 0.3, 0);
    p.turn("shoulderL", lx, ly, 0);
    p.turn("foreL", le, 0, 0);
    p.turn("handL", lh, 0, 0);
    p.turn("shoulderR", rx, ry, 0);
    p.turn("foreR", re, 0, 0);
    // The fist keeps the pole as it should lie, however the arm is bent.
    p.turn("handR", pole - lean - rx - re, -ry, 0);
    p.move("pole", POLE[0] * slide, POLE[1] * slide, POLE[2] * slide);
    if (shield > 0) {
      // Pan upright between her and the flame.
      p.turn("shoulderL", 1.3, -0.5, 0);
      p.turn("foreL", 0.9, -0.2, 0);
      p.turn("handL", 0.1 - lean, 0.5, 0);
      p.reach(0, 0.06, 1.72, -1.12, shield);
    }
    if (s.jolt > 0) {
      p.turn("trunk", 0.25 * s.jolt, 0.1 * sin(t * 40) * s.jolt, 0);
      p.turn("hood", 0.4 * s.jolt, 0, 0.25 * s.jolt);
    }
  },
};
