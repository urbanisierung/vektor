/** The picker: a narrow body with a fruit basket, on long bird's legs, with two thin arms. The right one telescopes. */
import { FoeAct } from "@vektor/longshadow-wasm";
import type { V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine } from "./rig";
import {
  beam,
  chain,
  chance,
  curve,
  ring,
  rivets,
  rod,
  spring,
  straw,
  turned,
  weight,
  wheel,
} from "./shapes";

const [sin, cos, min, max, atan2, hypot] = [
  Math.sin,
  Math.cos,
  Math.min,
  Math.max,
  Math.atan2,
  Math.hypot,
];
const SIDES = [-1, 1] as const;

// Shoulder, elbow, wrist from the shoulder's place. The right arm is the longer.
const ARM = {
  L: {
    s: -1,
    at: [-0.27, 2.62, -0.04] as V3,
    elbow: [-0.16, -0.72, 0.28] as V3,
    wrist: [-0.02, -0.8, -0.36] as V3,
  },
  R: {
    s: 1,
    at: [0.27, 2.62, -0.04] as V3,
    elbow: [0.16, -0.86, 0.34] as V3,
    wrist: [0.02, -0.98, -0.44] as V3,
  },
};
const NAMES = ["L", "R"] as const;
/** Angles in the pitch plane from straight down, forwards positive; and the lean outwards. */
const angles = NAMES.map((n) => {
  const { elbow, wrist } = ARM[n];
  const upper = atan2(-elbow[2], -elbow[1]);
  const lower = atan2(-wrist[2], -wrist[1]);
  const [x, y, z] = [elbow[0] + wrist[0], elbow[1] + wrist[1], elbow[2] + wrist[2]];
  const long = hypot(...elbow) + hypot(...wrist);
  return { upper, lower, out: atan2(x, hypot(y, z)), long };
});
/** Along the right forearm: the way the two tubes slide. */
const SLIDE = ((): V3 => {
  const w = ARM.R.wrist;
  const l = hypot(...w);
  return [w[0] / l, w[1] / l, w[2] / l];
})();
const TUBE = 1.05;
const along = (d: number, x = 0, z = 0): V3 => [SLIDE[0] * d + x, SLIDE[1] * d, SLIDE[2] * d + z];

/** Three hooked bronze fingers below the wrist, each on a bone of its own. */
function hand(k: Kit, n: "L" | "R", parent: string, wrist: V3): void {
  const { fine } = k;
  k.part(
    parent,
    "bronze",
    (m) => {
      turned(
        m,
        [0, 0.035, 0],
        [0, -1, 0],
        [
          [0, 0],
          [0, 0.03],
          [0.015, 0.045],
          [0.06, 0.05],
          [0.085, 0.062],
          [0.105, 0.062],
          [0.11, 0],
        ],
        fine ? 12 : 6,
      );
    },
    { crease: 35 },
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + (n === "L" ? 0.5 : -0.5);
    const [x, z] = [cos(a), sin(a)];
    const name = `finger${n}${i}`;
    k.bone(name, parent, [wrist[0] + x * 0.045, wrist[1] - 0.07, wrist[2] + z * 0.045]);
    const path: V3[] = [
      [0, 0, 0],
      [x * 0.075, -0.09, z * 0.075],
      [x * 0.075, -0.2, z * 0.075],
      [x * 0.005, -0.29, z * 0.005],
    ];
    k.part(name, "bronze", (m) => {
      const up: V3 = [x, 0, z];
      beam(m, path[0]!, path[1]!, 0.028, 0.022, { up, taper: 0.85, bevel: 0.005 });
      if (fine) beam(m, path[1]!, path[2]!, 0.024, 0.02, { up, taper: 0.85, bevel: 0.005 });
      beam(m, path[fine ? 2 : 1]!, path[3]!, 0.02, 0.018, { up, taper: 0.25, bevel: 0.004 });
      if (fine) {
        rod(m, [z * 0.02, 0, -x * 0.02], [-z * 0.02, 0, x * 0.02], 0.014, 6);
        // A pad of the soft leather that did not bruise, on a bronze seat.
        beam(m, [x * 0.05, -0.19, z * 0.05], [x * 0.026, -0.245, z * 0.026], 0.032, 0.016, { up });
      }
    });
  }
}

/** A place on the basket: `a` round it, `h` up it, 0..1. */
function slat(a: number, h: number): V3 {
  const flare = 1 + 0.5 * h + 0.06 * sin(h * 3.1);
  return [sin(a) * 0.19 * flare, h * 0.74 - 0.2, cos(a) * 0.135 * flare + h * 0.07];
}

/** The basket on its back: ash slats in two hoops, some of them broken. */
function basket(k: Kit): void {
  const { fine } = k;
  const n = fine ? 20 : 9;
  k.part("basket", "ash", (m) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      // One is gone, two are snapped off.
      if (i === (fine ? 3 : 1)) continue;
      const high = i === 5 && fine ? 0.45 : i === 6 && fine ? 0.62 : 0.97 + 0.08 * chance(i);
      const out: V3 = [sin(a), 0, cos(a)];
      if (!fine) {
        beam(m, slat(a, 0), slat(a, high), 0.1, 0.012, { up: out, bevel: 0.002 });
        continue;
      }
      const mid = slat(a, high * 0.5);
      beam(m, slat(a, 0), mid, 0.042, 0.012, { up: out, bevel: 0.002 });
      beam(m, mid, slat(a + (i === 6 ? 0.12 : 0), high), 0.042, 0.012, {
        up: out,
        bevel: 0.002,
        taper: high < 0.9 ? 0.35 : 0.9,
      });
    }
    turned(
      m,
      [0, -0.23, 0],
      [0, 1, 0],
      [
        [0, 0],
        [0, 0.15],
        [0.02, 0.19],
        [0.05, 0.17],
        [0.05, 0],
      ],
      fine ? 14 : 7,
    );
  });
  k.part("basket", "rope", (m) => {
    for (const h of fine ? [0.14, 0.55, 0.9] : [0.9]) {
      const c = fine ? 20 : 8;
      m.pipe(
        Array.from({ length: c + 1 }, (_, i) => {
          const p = slat((i / c) * Math.PI * 2, h + (fine ? 0.012 * sin(i * 2.7) : 0));
          return [p[0] * 1.06, p[1], p[2] + (p[2] - h * 0.07) * 0.06] as V3;
        }),
        0.013,
        fine ? 4 : 3,
      );
    }
  });
  k.part("basket", "straw", (m) => {
    straw(m, [0, 0.3, 0.05], 0.22, fine ? 90 : 12, 4, 0.35);
    if (fine) straw(m, [0.19, 0.08, 0.08], 0.1, 30, 11, 0.8);
  });
  // The spare pole, its cutting hook and catching bag high over the head end.
  k.part("basket", "ash", (m) =>
    beam(m, [-0.13, -0.2, 0.19], [-0.34, 1.12, 0.27], 0.028, 0.028, { bevel: 0.006 }),
  );
  k.part("basket", "bronze", (m) => {
    ring(m, [-0.345, 1.15, 0.275], [0.25, 1, 0], 0.075, 0.092, 0.018, 0, fine ? 16 : 6);
    if (!fine) return;
    const hook = curve(
      [
        [-0.345, 1.1, 0.27],
        [-0.38, 1.27, 0.27],
        [-0.33, 1.34, 0.27],
        [-0.27, 1.3, 0.27],
      ],
      fine ? 4 : 1,
    );
    m.pipe(hook, 0.012, fine ? 6 : 3);
  });
  k.part("basket", "leather", (m) => {
    turned(
      m,
      [-0.345, 1.145, 0.275],
      [-0.1, -1, 0],
      [
        [0, 0],
        [0, 0.078],
        [0.1, 0.066],
        [0.19, 0.035],
        [0.21, 0],
      ],
      fine ? 10 : 5,
    );
  });
}

export const picker: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    k.stride = 1.3;
    k.bone("hips", null, [0, 1.55, 0.05]);
    k.bone("trunk", "hips", [0, 1.65, 0.05]);
    k.bone("neck", "trunk", [0, 2.74, -0.05], true);
    k.bone("head", "neck", [0, 3.16, -0.25]);
    k.bone("basket", "trunk", [0, 2.14, 0.33], true);
    k.bone("gear", "trunk", [0.135, 2.2, 0.02]);
    k.bone("pinion", "trunk", [0.14, 1.99, -0.02]);
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.bone(`weight${n}`, "trunk", [s * 0.09, s < 0 ? 1.86 : 1.8, -0.1]);
      k.hang(`weight${n}`);
      k.bone(`thigh${n}`, "hips", [s * 0.17, 1.55, 0.05], true);
      k.bone(`shin${n}`, `thigh${n}`, [s * 0.24, 0.86, 0.37], true);
      k.bone(`foot${n}`, `shin${n}`, [s * 0.25, 0.13, 0]);
      k.leg(`thigh${n}`, `shin${n}`, `foot${n}`, s < 0 ? 0 : 1, [0, 0, 1]);
      const { at, elbow, wrist } = ARM[n];
      const e: V3 = [at[0] + elbow[0], at[1] + elbow[1], at[2] + elbow[2]];
      const w: V3 = [e[0] + wrist[0], e[1] + wrist[1], e[2] + wrist[2]];
      k.bone(`shoulder${n}`, "trunk", at, true);
      k.bone(`fore${n}`, `shoulder${n}`, e, true);
      k.bone(`hand${n}`, `fore${n}`, w);
      k.arm(`shoulder${n}`, `fore${n}`, `hand${n}`, [0, 0, 1]);
      let parent = `hand${n}`;
      if (n === "R") {
        k.bone("tube", parent, w);
        k.bone("lance", "tube", w);
        parent = "lance";
      }
      hand(k, n, parent, w);
    }

    // Hips: a small cross tree with the two hip wheels.
    k.part("hips", "ash", (m) => beam(m, [-0.17, 0, 0], [0.17, 0, 0], 0.09, 0.08));
    k.part("hips", "bronze", (m) => {
      for (const s of SIDES) {
        turned(
          m,
          [s * 0.115, 0, 0],
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.085],
            [0.02, 0.1],
            [0.07, 0.1],
            [0.09, 0.075],
            [0.09, 0],
          ],
          fine ? 16 : 7,
        );
        if (fine) rivets(m, [s * 0.208, 0.04, 0], [s * 0.208, -0.04, 0], 2, [s, 0, 0]);
      }
      turned(
        m,
        [0, -0.02, 0],
        [0, 1, 0],
        [
          [0, 0],
          [0, 0.08],
          [0.14, 0.065],
          [0.14, 0],
        ],
        fine ? 14 : 6,
      );
    });

    // Trunk: two bent ash staves, a narrow frame with its works between.
    k.part("trunk", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, [s * 0.085, 0.02, -0.02], [s * 0.135, 1.04, -0.09], 0.048, 0.07, {
          up: [0, 0, 1],
          bow: 0.09,
          parts: fine ? 6 : 2,
          bevel: 0.01,
        });
        if (fine)
          beam(m, [s * 0.09, 0.08, 0.02], [s * 0.12, 0.92, 0.12], 0.036, 0.045, { bevel: 0.008 });
      }
      beam(m, [-0.29, 0.97, -0.09], [0.29, 0.97, -0.09], 0.065, 0.08, { bevel: 0.014 });
      beam(m, [-0.13, 0.34, 0.01], [0.13, 0.34, 0.01], 0.045, 0.06);
      if (fine) beam(m, [-0.13, 0.62, 0.05], [0.13, 0.62, 0.05], 0.04, 0.05);
    });
    k.part("trunk", "bronze", (m) => {
      // Bands, a breast plate, and the bearings of the gear.
      for (const y of [0.2, 0.78]) {
        beam(m, [-0.135, y, -0.1], [0.135, y, -0.1], 0.02, 0.055, {
          up: [0, 1, 0],
          bevel: 0.004,
          bow: -0.025,
          parts: fine ? 5 : 2,
        });
        if (fine) rivets(m, [-0.1, y - 0.025, -0.1], [0.1, y - 0.025, -0.1], 3, [0, -1, 0]);
      }
      beam(m, [0, 0.64, -0.14], [0, 0.95, -0.15], 0.2, 0.024, { up: [0, 0, 1], taper: 1.3 });
      if (fine) {
        rivets(m, [-0.08, 0.68, -0.155], [-0.1, 0.91, -0.165], 4, [0, 0, -1], 0.011);
        rivets(m, [0.08, 0.68, -0.155], [0.1, 0.91, -0.165], 4, [0, 0, -1], 0.011);
      }
    });
    k.part("trunk", "iron", (m) => {
      rod(m, [-0.15, 0.55, -0.02], [0.16, 0.55, -0.02], 0.014);
      rod(m, [-0.13, 0.34, -0.06], [0.16, 0.34, -0.06], 0.011);
      turned(
        m,
        [-0.1, 0.55, -0.02],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.075],
          [0.02, 0.075],
          [0.02, 0.048],
          [0.18, 0.048],
          [0.18, 0.075],
          [0.2, 0.075],
          [0.2, 0],
        ],
        fine ? 14 : 6,
      );
      if (fine) {
        spring(m, [-0.12, 0.66, 0.03], [-0.12, 0.92, 0.02], 0.028, 8, 0.0055);
        chain(
          m,
          [
            [0.12, 0.55, -0.04],
            [0.15, 0.2, -0.02],
            [0.1, 0.02, 0.0],
          ],
          0.06,
        );
      }
    });
    if (fine)
      k.part("trunk", "leather", (m) => {
        // The straps that hold the basket.
        for (const s of SIDES)
          m.pipe(
            curve(
              [
                [s * 0.1, 0.62, 0.25],
                [s * 0.13, 0.99, 0.12],
                [s * 0.12, 0.98, -0.1],
                [s * 0.08, 0.66, -0.16],
              ],
              fine ? 4 : 1,
            ),
            0.015,
            fine ? 5 : 3,
          );
      });
    if (fine)
      k.part("trunk", "rope", (m) => rod(m, [-0.07, 0.55, -0.02], [0.06, 0.55, -0.02], 0.062, 12));
    k.part("gear", "bronze", (m) =>
      wheel(m, [0, 0, 0], [1, 0, 0], 0.14, 0.022, {
        hub: 0.03,
        teeth: fine ? 24 : 0,
        spokes: fine ? 5 : 3,
        segments: 10,
      }),
    );
    if (fine)
      k.part("pinion", "bronze", (m) =>
        wheel(m, [0, 0, 0], [1, 0, 0], 0.07, 0.026, {
          teeth: fine ? 11 : 0,
          spokes: 0,
          rim: 0.04,
          segments: 8,
        }),
      );
    basket(k);

    // The head end: a curved neck and a small cap, nothing under it.
    k.part("neck", "ash", (m) => {
      beam(m, [0, -0.03, 0], [0, 0.26, -0.08], 0.055, 0.07, { up: [0, 0, 1] });
      beam(m, [0, 0.22, -0.065], [0, 0.43, -0.2], 0.048, 0.055, { up: [0, 0, 1], taper: 0.8 });
    });
    if (fine)
      k.part("neck", "bronze", (m) => {
        for (const [y, z] of [
          [0, 0],
          [0.24, -0.072],
        ] as const)
          rod(m, [-0.052, y, z], [0.052, y, z], 0.038, fine ? 10 : 5);
      });
    if (fine) k.part("neck", "iron", (m) => rod(m, [0, 0.0, 0.07], [0, 0.4, -0.13], 0.008));
    k.part(
      "head",
      "bronze",
      (m) => {
        turned(
          m,
          [0, -0.02, 0.0],
          [0, 1, -0.3],
          [
            [0, 0],
            [0, 0.07],
            [-0.04, 0.15],
            [-0.028, 0.158],
            [0.035, 0.125],
            [0.11, 0.098],
            [0.165, 0.055],
            [0.185, 0.02],
            [0.215, 0.022],
            [0.23, 0],
          ],
          fine ? 20 : 8,
        );
        if (fine)
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2;
            rivets(
              m,
              [sin(a) * 0.116, 0.03 + cos(a) * 0.033, cos(a) * 0.11 - 0.015],
              [sin(a) * 0.116, 0.03 + cos(a) * 0.033, cos(a) * 0.11 - 0.015],
              1,
              [sin(a), 0.4, cos(a)],
              0.01,
            );
          }
      },
      { crease: 40 },
    );
    if (fine) k.part("head", "straw", (m) => straw(m, [0.06, -0.03, 0.07], 0.11, 30, 7));

    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.part(`weight${n}`, "iron", (m) =>
        weight(m, [0, s < 0 ? -0.14 : -0.24, 0], 0.045, 0.16, fine ? 12 : 6),
      );
      k.part(`weight${n}`, "rope", (m) =>
        m.pipe(
          [
            [0, 0.04, 0],
            [0, s < 0 ? -0.15 : -0.25, 0],
          ],
          0.007,
          fine ? 5 : 3,
        ),
      );

      // Legs: the joint points backwards, the lower part thin as a heron's.
      const knee: V3 = [s * 0.07, -0.69, 0.32];
      const ankle: V3 = [s * 0.01, -0.73, -0.37];
      k.part(`thigh${n}`, "ash", (m) =>
        beam(m, [s * 0.03, 0, 0], knee, 0.07, 0.125, { taper: 0.6, up: [0, 0, 1], bevel: 0.016 }),
      );
      k.part(`thigh${n}`, "bronze", (m) => {
        turned(
          m,
          [knee[0] - 0.055, knee[1], knee[2]],
          [1, 0, 0],
          [
            [0, 0],
            [0, 0.045],
            [0.01, 0.056],
            [0.1, 0.056],
            [0.11, 0.045],
            [0.11, 0],
          ],
          fine ? 14 : 6,
        );
        if (fine) {
          beam(m, [s * 0.04, -0.13, 0.06], [s * 0.049, -0.2, 0.092], 0.082, 0.128, {
            up: [0, 0, 1],
          });
          rivets(m, [s * 0.089, -0.16, 0.04], [s * 0.089, -0.17, 0.11], 2, [s, 0, 0]);
        }
      });
      k.part(`shin${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], ankle, 0.05, 0.07, { taper: 0.75, up: [0, 0, 1], bevel: 0.012 }),
      );
      if (fine) {
        k.part(`shin${n}`, "iron", (m) => {
          rod(m, [0, 0.04, 0.075], [s * 0.008, -0.55, -0.22], 0.007);
          spring(m, [0, -0.06, 0.03], [s * 0.004, -0.27, -0.075], 0.022, 7, 0.0045);
        });
        k.part(`shin${n}`, "bronze", (m) => {
          for (const t of [0.45, 0.8])
            beam(
              m,
              [ankle[0] * t, ankle[1] * t, ankle[2] * t],
              [ankle[0] * t, ankle[1] * (t + 0.05), ankle[2] * (t + 0.05)],
              0.058,
              0.076,
              { up: [0, 0, 1] },
            );
        });
      }
      k.part(`foot${n}`, "bronze", (m) => {
        rod(m, [-0.045, 0, 0], [0.045, 0, 0], 0.035, fine ? 10 : 5);
        // Three long toes and a spur, spread for soft ground between the trees.
        for (const a of [-0.55, 0, 0.55]) {
          if (!fine) {
            beam(m, [0, -0.02, 0], [sin(a) * 0.3, -0.115, -cos(a) * 0.34], 0.045, 0.04);
            continue;
          }
          const mid: V3 = [sin(a) * 0.15, -0.075, -cos(a) * 0.17];
          beam(m, [0, -0.02, 0], mid, 0.045, 0.045, { taper: 0.8 });
          beam(m, mid, [sin(a) * 0.3, -0.115, -cos(a) * 0.34], 0.038, 0.03, { taper: 0.4 });
        }
        beam(m, [0, -0.02, 0], [0, -0.11, 0.17], 0.04, 0.035, { taper: 0.45 });
      });

      // Arms. The left: a thin timber. The right: two rails with the tubes between them.
      const { elbow, wrist } = ARM[n];
      k.part(`shoulder${n}`, "bronze", (m) => {
        turned(
          m,
          [s * -0.02, 0, 0],
          [s, 0, 0],
          [
            [0, 0],
            [0, 0.068],
            [0.02, 0.085],
            [0.07, 0.085],
            [0.1, 0.05],
            [0.11, 0],
          ],
          fine ? 14 : 7,
        );
        if (fine)
          rod(
            m,
            [elbow[0] - 0.06, elbow[1], elbow[2]],
            [elbow[0] + 0.06, elbow[1], elbow[2]],
            0.042,
            fine ? 12 : 6,
          );
      });
      k.part(`shoulder${n}`, "ash", (m) =>
        beam(m, [s * 0.04, -0.02, 0], elbow, 0.055, 0.072, { taper: 0.75, bevel: 0.012 }),
      );
      if (fine) {
        k.part(`shoulder${n}`, "rope", (m) =>
          m.pipe(
            [
              [s * 0.02, 0.07, 0],
              [s * 0.08, elbow[1] * 0.5, elbow[2] * 0.5 + 0.07],
              [elbow[0], elbow[1] + 0.02, elbow[2] + 0.045],
            ],
            0.008,
            5,
          ),
        );
      }
      if (n === "L") {
        k.part(`fore${n}`, "ash", (m) =>
          beam(m, [0, 0, 0], wrist, 0.048, 0.058, { taper: 0.75, bevel: 0.01 }),
        );
        if (fine) {
          k.part(`fore${n}`, "iron", (m) => {
            rod(
              m,
              [s * 0.035, 0, 0.045],
              [wrist[0] + s * 0.03, wrist[1] + 0.1, wrist[2] + 0.08],
              0.006,
            );
            spring(m, [s * 0.036, -0.03, 0.04], [s * 0.036, -0.2, -0.03], 0.018, 7, 0.004);
          });
          k.part(`fore${n}`, "leather", (m) =>
            beam(
              m,
              [wrist[0] * 0.6, wrist[1] * 0.6, wrist[2] * 0.6],
              [wrist[0] * 0.74, wrist[1] * 0.74, wrist[2] * 0.74],
              0.056,
              0.068,
            ),
          );
        }
      } else {
        k.part(`fore${n}`, "ash", (m) => {
          for (const x of SIDES)
            beam(m, [x * 0.043, 0, 0], [wrist[0] + x * 0.038, wrist[1], wrist[2]], 0.022, 0.05, {
              bevel: 0.005,
            });
        });
        k.part(`fore${n}`, "bronze", (m) => {
          // Keepers that hold the tube between the rails, and its winding drum.
          for (const t of fine ? [0.22, 0.55, 0.96] : [0.96]) {
            const at = (d: number, x: number): V3 => [wrist[0] * d + x, wrist[1] * d, wrist[2] * d];
            beam(m, at(t, -0.062), at(t, 0.062), 0.035, 0.012);
            beam(m, at(t + 0.045, -0.062), at(t + 0.045, 0.062), 0.035, 0.012);
          }
          if (fine)
            wheel(m, [0.085, wrist[1] * 0.3, wrist[2] * 0.3], [1, 0, 0], 0.075, 0.025, {
              teeth: fine ? 14 : 0,
              spokes: 3,
              segments: 8,
            });
        });
      }
      if (fine)
        k.part(`hand${n}`, "bronze", (m) =>
          rod(m, [-0.062, 0, 0], [0.062, 0, 0], 0.032, fine ? 10 : 5),
        );
    }
    k.part("tube", "bronze", (m) => {
      rod(m, along(-TUBE), [0, 0, 0], 0.026, fine ? 10 : 5);
      rod(m, along(-0.07), [0, 0, 0], 0.038, fine ? 10 : 5);
    });
    k.part("lance", "iron", (m) => rod(m, along(-TUBE), [0, 0, 0], 0.019, fine ? 8 : 3));
  },

  pose(p: Pose, s: State): void {
    const t = s.time;
    const pace = min(1, s.speed / 4);
    const sway = s.lift[0]! - s.lift[1]!;
    const breath = sin(t * 1.3 + s.own * 6);
    p.spin("gear", s.walked * 2.2 + t * 0.5, 0, 0);
    p.spin("pinion", -(s.walked * 2.2 + t * 0.5) * 2.2, 0, 0);
    let dip = -0.02 - 0.05 * (s.lift[0]! + s.lift[1]!) - 0.1 * pace;
    let back = 0;
    let lean = -0.06 - 0.3 * pace;
    let twist = -0.14 * sway;
    let neck = -0.25 * pace;
    // Per arm: upper, elbow (both from the rest pose), yaw, roll outwards; how open the claws.
    let [lx, le, ly, lz] = [0.04 * breath, 0.05 * breath, 0, 0.04];
    let [rx, re, ry, rz] = [-0.04 * breath, 0, 0, 0.04];
    let [openL, openR, out] = [0.05, 0.05, 0];
    let roll = 0;
    let wrist = 0;

    switch (s.act) {
      case FoeAct.rest: {
        // Picks slowly at nothing, and turns the missing fruit in its fingers.
        const c = (t * 0.11 + s.own) % 1;
        const up = min(1, max(0, (c - 0.45) * 5, 0)) * min(1, max(0, (0.95 - c) * 5));
        [lx, le, ly, lz] = [0.55, 1.35, -0.45, -0.02];
        [rx, re] = [0.1 + 2.3 * up, 0.1 + 0.1 * up];
        openL = 0.25 + 0.1 * sin(t * 1.7);
        openR = 0.5 * up * (c < 0.72 ? 1 : 0);
        wrist = sin(t * 0.7) * 2;
        neck = -0.45 + 0.75 * up;
        lean = -0.12 + 0.14 * up;
        p.turn("head", 0, 0.15 * sin(t * 0.5), 0.12 * sin(t * 0.33));
        p.rate = 4;
        break;
      }
      case FoeAct.walk:
        [lx, rx] = [0.15 * sway, -0.15 * sway];
        neck = 0.06 * sin(s.walked * 4);
        break;
      case FoeAct.notice:
        dip = 0.07;
        lean = 0.05;
        neck = 0.3;
        [lx, rx] = [-0.1, -0.1];
        [openL, openR] = [0.7, 0.7];
        p.turn("head", 0.1, 0, 0.3);
        p.rate = 6;
        break;
      case FoeAct.chase:
        [lx, le, rx, re] = [0.45 + 0.2 * sway, 0.7, -0.45 - 0.2 * sway, -0.2];
        [openL, openR] = [0.5, 0.3];
        neck = -0.45;
        break;
      case FoeAct.search:
        twist = 0.55 * sin(t * 0.8);
        lean = -0.2;
        neck = -0.3 + 0.35 * sin(t * 1.3);
        p.turn("head", 0, 0.7 * sin(t * 0.8 + 0.6), 0);
        [lx, le] = [1.1 + 0.3 * sin(t), 0.7];
        openL = 0.6;
        p.rate = 4;
        break;
      case FoeAct.stagger: {
        const hit = Math.exp(-s.since * 1.6);
        dip = -0.3;
        back = 0.14;
        lean = 0.45 * hit - 0.05;
        roll = 0.22 * sin(s.since * 7) * hit;
        neck = 0.6 * hit - 0.2;
        [lx, le, lz] = [0.9 * hit, 0.4, 0.8 * hit];
        [rx, re, rz] = [-0.3, 0.2, 0.7 * hit];
        [openL, openR] = [1, 1];
        p.rate = 12;
        break;
      }
      case FoeAct.move: {
        const [aimX, aimY, aimZ] = [s.aim[0]!, s.aim[1]!, s.aim[2]!];
        const e = s.done * s.done * (3 - 2 * s.done);
        if (s.move === "reach") {
          if (s.stage === 0) {
            // Coiled: low, twisted away, the long elbow far back.
            const w = min(1, s.done * 2);
            dip = -0.38 * w;
            back = 0.18 * w;
            lean = 0.12 * w;
            twist = -0.75 * w;
            neck = -0.35 * w;
            [rx, re, rz] = [-1.05 * w, 1.7 * w, 0.2];
            [lx, le, ly] = [1.35 * w, 0.2, -0.3 * w];
            [openL, openR] = [0.3, w];
            p.rate = 12;
          } else {
            const held = s.stage === 1 ? 1 : max(0, 1 - s.done * 1.6);
            const q = s.stage === 1 ? 1 : 1 - e;
            dip = -0.28 * q - 0.02;
            back = -0.35 * q;
            lean = -0.6 * q - 0.06;
            twist = 0.3 * q;
            neck = 0.35 * q;
            // The straight arm points from where the shoulder has got to.
            const [x, y, z] = [aimX - 0.3, aimY + 0.3 - (2.14 + dip * 0.4), aimZ + 0.95];
            const flat = hypot(x, z);
            const far = hypot(flat, y);
            const down = atan2(flat, -y);
            const to = angles[1]!;
            const ext = max(0, min(TUBE - 0.05, (far - to.long - 0.32) / 2)) * held;
            p.move("tube", SLIDE[0] * ext, SLIDE[1] * ext, SLIDE[2] * ext);
            p.move("lance", SLIDE[0] * ext, SLIDE[1] * ext, SLIDE[2] * ext);
            rx = (down - to.upper - lean) * held;
            re = (to.upper - to.lower) * held;
            ry = (-atan2(x, -z) - twist) * held;
            rz = -to.out * held;
            p.reach(1, aimX, aimY + 0.3, aimZ, held);
            [lx, le, lz] = [-0.9 * q, 0.1, 0.35 * q];
            openR = s.stage === 1 && s.done > 0.6 ? 0 : 0.9 * held;
            openL = 0.4;
            p.rate = s.stage === 1 ? 34 : 6;
          }
        } else if (s.stage === 0) {
          // Up to its full height, both claws together over its head.
          const w = min(1, s.done * 1.4);
          dip = 0.09 * w;
          lean = 0.2 * w;
          neck = -0.5 * w;
          [lx, rx] = [2.95 * w, 2.9 * w];
          [le, re] = [0.25 * w, 0.3 * w];
          [ly, ry] = [-0.3 * w, 0.3 * w];
          [lz, rz] = [-0.1 * w, -0.14 * w];
          [openL, openR] = [w, w];
          p.rate = 7;
        } else {
          const q = s.stage === 1 ? 1 : 1 - e;
          dip = -0.55 * q - 0.02;
          back = -0.15 * q;
          lean = -1.0 * q - 0.06;
          neck = 0.6 * q;
          const [y, z] = [aimY - (1.8 + dip * 0.4), min(-0.6, aimZ + 0.75)];
          const down = atan2(-z, -y);
          [lx, rx] = [(down - angles[0]!.upper - lean) * q, (down - angles[1]!.upper - lean) * q];
          [le, re] = [
            (angles[0]!.upper - angles[0]!.lower) * q * 0.85,
            (angles[1]!.upper - angles[1]!.lower) * q * 0.6,
          ];
          [lz, rz] = [-0.2 * q, -0.22 * q];
          p.reach(0, aimX - 0.07, aimY + 0.25, aimZ, q);
          p.reach(1, aimX + 0.07, aimY + 0.25, aimZ, q);
          [openL, openR] = s.stage === 1 ? [0.2, 0.2] : [0.4, 0.4];
          p.rate = s.stage === 1 ? 30 : 4;
        }
        break;
      }
    }

    p.move("hips", -0.06 * sway, dip, back);
    p.turn("hips", -0.06 * pace, 0.12 * sway, 0.06 * sway + roll);
    p.turn("trunk", lean, twist, -0.05 * sway);
    p.turn("neck", neck - lean * 0.5, -twist * 0.4, -roll);
    p.turn("basket", 0.03 * sin(s.walked * 5), 0, -0.05 * sway);
    p.turn("shoulderL", lx, ly, -lz + out);
    p.turn("shoulderR", rx, ry, rz + out);
    p.turn("foreL", le, 0, 0);
    p.turn("foreR", re, 0, 0);
    p.turn("handL", 0, wrist, 0);
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? 0 : 1;
      const a = ((i % 3) / 3) * Math.PI * 2 + (side ? -0.5 : 0.5);
      const by = (side ? openR : openL) * 0.7 - 0.08;
      p.turn(FINGERS[i]!, -sin(a) * by, 0, cos(a) * by);
    }
    if (s.jolt > 0) {
      p.turn("trunk", 0.3 * s.jolt, 0.15 * sin(t * 40) * s.jolt, 0);
      p.turn("neck", 0.5 * s.jolt, 0, 0.3 * s.jolt);
    }
  },
};
const FINGERS = ["fingerL0", "fingerL1", "fingerL2", "fingerR0", "fingerR1", "fingerR2"] as const;
