/**
 * The Sinker, bell warden of the mine: a digging deck on four legs, a headframe with its pulley, a jib that carries the
 * drop weight, two scoop arms and four lamps.
 */
import { FoeAct } from "@vektor/longshadow-wasm";
import type { Mesher, V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine } from "./rig";
import {
  across,
  beam as timber,
  type BeamLook,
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

const [sin, cos, min, max, atan2, PI] = [
  Math.sin,
  Math.cos,
  Math.min,
  Math.max,
  Math.atan2,
  Math.PI,
];
const SIDES = [-1, 1] as const;
/** Set by `build`: `timber` near by, `plank` afar. */
let beam: (m: Mesher, a: V3, b: V3, w: number, h: number, look?: BeamLook) => void = timber;

const from = (a: V3, b: V3): V3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const part = (a: V3, t: number): V3 => [a[0] * t, a[1] * t, a[2] * t];
const lerp = (a: V3, b: V3, t: number): V3 => add(a, part(from(a, b), t));

// The jib: root on the headframe, elbow, and the sheave that the weight hangs from.
const ROOT: V3 = [0, 3.65, -0.52];
const ELBOW: V3 = [0, 4.82, -1.08];
const SHEAVE: V3 = [0, 4.72, -2.25];
/** The eye of the weight, at rest. */
const BELL: V3 = [0, 3.62, -2.25];
/** From its eye to its mouth. */
const BELL_HIGH = 1.28;
const PULLEY: V3 = [0, 5.32, -0.28];
const LAMPS: readonly V3[] = [
  [-1.33, 2.5, -1.02],
  [1.33, 2.5, -1.02],
  [-1.3, 2.62, 1.05],
  [1.3, 2.3, 1.05],
];
/** Where the flame is, below its hook. */
const FLAME = -0.33;
const scoopArm = (s: number): readonly V3[] => [
  [s * 1.12, 2.12, -0.72],
  [s * 1.92, 3.15, -1.2],
  [s * 1.72, 1.32, -2.02],
];

/** Afar a timber has four sides and no bevel. */
function plank(m: Mesher, a: V3, b: V3, w: number, h: number, look: BeamLook = {}): void {
  const [v, u] = across(from(a, b), look.up);
  const rows = [a, b].map((at, i) => {
    const s = i ? (look.taper ?? 1) / 2 : 0.5;
    return [
      add(add(at, part(u, -w * s)), part(v, -h * s)),
      add(add(at, part(u, w * s)), part(v, -h * s)),
      add(add(at, part(u, w * s)), part(v, h * s)),
      add(add(at, part(u, -w * s)), part(v, h * s)),
    ];
  });
  m.grid(rows, true);
  m.face(rows[0]!, from(b, a));
  m.face(rows[1]!, from(a, b));
}

/** A place in the model, as seen from the headframe's pivot. */
const inFrame = (p: V3): V3 => [p[0], p[1] - 2.05, p[2]];

function lamp(k: Kit, bone: string): void {
  const { fine } = k;
  const n = fine ? 10 : 5;
  k.part(bone, "iron", (m) => rod(m, [0, 0, 0], [0, -0.16, 0], 0.014, fine ? 6 : 3));
  k.part(bone, "bronze", (m) => {
    turned(
      m,
      [0, -0.18, 0],
      [0, 1, 0],
      [
        [0, 0],
        [0, 0.16],
        [0.015, 0.165],
        [0.075, 0.06],
        [0.11, 0.045],
        [0.11, 0],
      ],
      n,
    );
    turned(
      m,
      [0, -0.53, 0],
      [0, 1, 0],
      [
        [0, 0],
        [0, 0.1],
        [0.06, 0.13],
        [0.075, 0.12],
        [0.075, 0],
      ],
      n,
    );
    const posts = fine ? 4 : 2;
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * PI * 2;
      rod(
        m,
        [sin(a) * 0.12, -0.47, cos(a) * 0.12],
        [sin(a) * 0.12, -0.17, cos(a) * 0.12],
        0.011,
        fine ? 4 : 3,
      );
    }
    if (fine) ring(m, [0, -0.32, 0], [0, 1, 0], 0.118, 0.132, 0.014, 0, 9);
  });
  k.part(bone, "glow", (m) =>
    turned(
      m,
      [0, -0.455, 0],
      [0, 1, 0],
      [
        [0, 0],
        [0.03, 0.065],
        [0.12, 0.072],
        [0.22, 0.03],
        [0.26, 0],
      ],
      fine ? 10 : 4,
    ),
  );
}

/** The scoop's belly, round from the back to the lip. */
function shell(u: number, v: number): V3 {
  const a = v * 2.5;
  const x = (u - 0.5) * 0.82 * (1 + 0.15 * sin(v * 2));
  const r = 0.45 + 0.03 * cos((u - 0.5) * 6);
  return [x, -0.52 - sin(a - 0.5) * r, 0.02 + cos(a - 0.5) * r * 0.82 - 0.12];
}
const lip = (u: number): V3 => shell(u, 1);

/** A scoop of riveted bronze with iron teeth, mouth forwards and down. */
function scoop(k: Kit, bone: string, s: number): void {
  const { fine } = k;
  const nu = fine ? 8 : 3;
  const nv = fine ? 7 : 3;
  k.part(bone, "bronze", (m) => sheet(m, (u, v) => shell(1 - u, v), nu, nv, 0.028), { crease: 40 });
  k.part(
    bone,
    "bronze",
    (m) => {
      for (const u of [0, 1]) {
        const rim = Array.from({ length: nv + 1 }, (_, i) => shell(u, i / nv));
        m.pipe(rim, 0.035, fine ? 6 : 3);
        // Cheek plates.
        const c: V3 = [rim[0]![0], -0.5, -0.1];
        for (let i = 0; i < nv; i++) {
          const x: V3 = [u ? 1 : -1, 0, 0];
          m.face([c, rim[i]!, rim[i + 1]!], x);
          m.face([c, rim[i]!, rim[i + 1]!], part(x, -1));
        }
      }
      if (fine)
        for (let i = 1; i < 7; i += 2)
          for (const v of [0.18, 0.62]) {
            const p = shell((i + 0.5) / 7, v);
            rivet(m, add(p, [0, 0, 0]), [0, p[1] + 0.52, p[2] + 0.1], 0.022);
          }
    },
    { crease: 40 },
  );
  k.part(bone, "iron", (m) => {
    beam(m, lip(0), lip(1), 0.06, 0.05);
    const teeth = fine ? 5 : 3;
    // One tooth is broken off.
    for (let i = 0; i < teeth; i++) {
      const p = lip((i + 0.5) / teeth);
      const long = s > 0 && i === 1 ? 0.08 : 0.27;
      beam(m, p, add(p, [0, -long * 0.45, -long * 0.9]), 0.085, 0.05, { taper: 0.2 });
    }
  });
  k.part(bone, "ash", (m) => {
    for (const x of SIDES) beam(m, [x * 0.1, 0.02, 0], [x * 0.22, -0.5, 0.18], 0.09, 0.12);
  });
}

function bell(k: Kit): void {
  const { fine } = k;
  const n = fine ? 18 : 9;
  k.part(
    "bell",
    "bronze",
    (m) => {
      turned(
        m,
        [0, -BELL_HIGH, 0],
        [0, 1, 0],
        [
          [0.14, 0],
          [0.14, 0.45],
          [0, 0.5],
          [0, 0.68],
          [0.08, 0.69],
          [0.2, 0.57],
          [0.55, 0.47],
          [0.88, 0.43],
          [1.04, 0.3],
          [1.1, 0.12],
          [1.1, 0],
        ],
        n,
      );
      // Raised bands, and the yoke it hangs by.
      for (const [y, r] of fine
        ? ([
            [-1.06, 0.6],
            [-0.66, 0.475],
            [-0.4, 0.45],
          ] as const)
        : ([[-0.66, 0.475]] as const))
        ring(m, [0, y, 0], [0, 1, 0], r - 0.04, r + 0.028, 0.05, 0, n);
      ring(m, [0, -0.08, 0], [0, 0, 1], 0.05, 0.11, 0.07, 0, fine ? 12 : 6);
      if (fine)
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * PI * 2;
          rivet(m, [sin(a) * 0.52, -0.92, cos(a) * 0.52], [sin(a), 0.4, cos(a)], 0.035);
        }
    },
    { crease: 40 },
  );
  // Iron hoop shrunk on where it cracked.
  k.part("bell", "iron", (m) => {
    ring(m, [0, -BELL_HIGH + 0.04, 0], [0, 1, 0], 0.66, 0.73, 0.1, 0, n);
    if (fine)
      for (const a of [0.7, 2.4, 4.6])
        beam(
          m,
          [sin(a) * 0.67, -1.2, cos(a) * 0.67],
          [sin(a) * 0.42, -0.34, cos(a) * 0.42],
          0.07,
          0.035,
          { up: [sin(a), 0, cos(a)] },
        );
  });
}

export const sinker: Machine = {
  shine: (s: State): number => (s.health > 0.34 && s.act !== FoeAct.broken ? 1 : 0),
  lights: [0, 1].map((i) => ({
    bone: `lamp${i}`,
    at: [LAMPS[i]![0], LAMPS[i]![1] + FLAME, LAMPS[i]![2]] as V3,
    color: [7, 4, 1.6] as V3,
    range: 14,
  })),

  build(k: Kit): void {
    const { fine } = k;
    beam = fine ? timber : plank;
    k.stride = 1.35;
    k.bone("hips", null, [0, 1.6, 0]);
    k.bone("deck", "hips", [0, 1.75, 0], true);
    k.bone("frame", "deck", [0, 2.05, 0], true);
    k.bone("pulley", "frame", PULLEY);
    k.bone("drum", "deck", [0, 2.42, 0.72]);
    k.bone("gear", "deck", [-0.98, 1.92, 0.12]);
    k.bone("gear2", "deck", [-1, 1.74, -0.45]);
    k.bone("gear3", "deck", [0.98, 1.9, 0.2]);
    k.bone("boom", "frame", ROOT, true);
    k.bone("jib", "boom", ELBOW, true);
    k.bone("sheave", "jib", SHEAVE);
    k.arm("boom", "jib", "sheave", [0, 1, 0.3]);
    k.bone("bell", "hips", BELL, true);
    k.hang("bell");
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const [shoulder, elbow, wrist] = scoopArm(s);
      k.bone(`shoulder${n}`, "deck", shoulder!, true);
      k.bone(`fore${n}`, `shoulder${n}`, elbow!, true);
      k.bone(`scoop${n}`, `fore${n}`, wrist!);
      k.arm(`shoulder${n}`, `fore${n}`, `scoop${n}`, [s * 0.4, 1, 0.2]);
      for (const z of SIDES) {
        const q = `${n}${z < 0 ? "F" : "B"}`;
        k.bone(`thigh${q}`, "hips", [s * 0.82, 1.58, z * 0.78], true);
        k.bone(`shin${q}`, `thigh${q}`, [s * 1.45, 1.18, z * 1.05]);
        k.bone(`foot${q}`, `shin${q}`, [s * 1.38, 0.34, z * 1.08]);
        k.leg(`thigh${q}`, `shin${q}`, `foot${q}`, s * z > 0 ? 0 : 1, [s, 0.8, z * 0.4]);
      }
      k.bone(`hatch${n}`, "deck", [s * 1.16, 2.06, 0.08]);
    }
    k.bone("apron", "deck", [0, 2.02, -1.16]);
    for (const [i, at] of LAMPS.entries()) {
      k.bone(`lamp${i}`, "deck", at);
      k.hang(`lamp${i}`);
    }
    for (const s of SIDES) {
      k.bone(`tally${s < 0 ? "L" : "R"}`, "deck", [s * 0.55, 1.55, 1.13], true);
      k.hang(`tally${s < 0 ? "L" : "R"}`);
    }

    // The frame under the deck.
    k.part("hips", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, [-0.98, 0, s * 0.78], [0.98, 0, s * 0.78], 0.27, 0.25, { bevel: 0.04 });
        beam(m, [s * 0.62, -0.03, -0.95], [s * 0.62, -0.03, 0.95], 0.2, 0.19, { bevel: 0.03 });
      }
      beam(m, [-0.62, -0.02, -0.7], [0.62, -0.02, 0.7], 0.12, 0.14);
    });
    k.part("hips", "bronze", (m) => {
      for (const s of SIDES)
        for (const z of SIDES) {
          turned(
            m,
            [s * 0.93, -0.02, z * 0.78],
            [0, 1, 0],
            [
              [-0.2, 0],
              [-0.2, 0.17],
              [-0.14, 0.23],
              [0.16, 0.23],
              [0.21, 0.15],
              [0.21, 0],
            ],
            fine ? 14 : 7,
          );
          if (fine)
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * PI * 2;
              rivet(
                m,
                [s * 0.93 + sin(a) * 0.16, 0.188, z * 0.78 + cos(a) * 0.16],
                [0, 1, 0],
                0.024,
              );
            }
        }
    });

    // Legs: two timbers each, short and very thick.
    for (const s of SIDES)
      for (const z of SIDES) {
        const q = `${s < 0 ? "L" : "R"}${z < 0 ? "F" : "B"}`;
        const knee: V3 = [s * 0.63, -0.4, z * 0.27];
        const ankle: V3 = [s * -0.07, -0.84, z * 0.03];
        k.part(`thigh${q}`, "ash", (m) =>
          beam(m, [0, 0, 0], knee, 0.3, 0.34, { taper: 0.8, up: [0, 1, 0], bevel: 0.06 }),
        );
        k.part(`thigh${q}`, "bronze", (m) => {
          turned(
            m,
            add(knee, [0, 0, z * -0.21]),
            [0, 0, z],
            [
              [0, 0],
              [0, 0.17],
              [0.03, 0.2],
              [0.39, 0.2],
              [0.42, 0.17],
              [0.42, 0],
            ],
            fine ? 16 : 7,
          );
          if (fine) beam(m, part(knee, 0.4), part(knee, 0.54), 0.31, 0.35, { up: [0, 1, 0] });
        });
        k.part(`shin${q}`, "ash", (m) =>
          beam(m, [0, 0, 0], ankle, 0.27, 0.27, { taper: 0.82, up: [0, 0, 1], bevel: 0.05 }),
        );
        if (fine && z < 0) {
          k.part(`thigh${q}`, "iron", (m) => {
            rod(m, [0, 0.24, 0], add(knee, [0, 0.24, 0]), 0.028);
            spring(
              m,
              add(part(knee, 0.2), [0, 0.24, 0]),
              add(part(knee, 0.65), [0, 0.24, 0]),
              0.07,
              6,
              0.016,
              3,
            );
          });
        }
        if (fine) {
          k.part(`shin${q}`, "bronze", (m) => {
            for (const t of [0.3, 0.68])
              beam(m, part(ankle, t), part(ankle, t + 0.12), 0.29, 0.29, { up: [0, 0, 1] });
          });
        }
        k.part(`foot${q}`, "bronze", (m) =>
          rod(m, [0, 0, -0.17], [0, 0, 0.17], 0.12, fine ? 12 : 6),
        );
        k.part(`foot${q}`, "iron", (m) => {
          turned(
            m,
            [0, -0.34, 0],
            [0, 1, 0],
            [
              [0, 0],
              [0, 0.34],
              [0.07, 0.36],
              [0.15, 0.22],
              [0.34, 0.1],
              [0.34, 0],
            ],
            fine ? 14 : 6,
          );
          if (fine)
            for (let i = 0; i < 4; i++) {
              const a = (i / 4) * PI * 2 + 0.78;
              beam(
                m,
                [sin(a) * 0.28, -0.29, cos(a) * 0.28],
                [sin(a) * 0.48, -0.32, cos(a) * 0.48],
                0.12,
                0.06,
                { taper: 0.3 },
              );
            }
        });
      }

    // The deck: a timber rim with planks, the works below its edge open to see.
    k.part("deck", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, [s * 1.1, 0.3, -1.12], [s * 1.1, 0.3, 1.12], 0.19, 0.22, { bevel: 0.03 });
        beam(m, [-1.2, 0.3, s * 1.08], [1.2, 0.3, s * 1.08], 0.19, 0.22, { bevel: 0.03 });
        for (const z of fine ? [-0.95, 0, 0.95] : [])
          beam(m, [s * 0.92, -0.1, z], [s * 1.06, 0.25, z], 0.11, 0.11);
      }
      // Planks, with a hole where one has rotted out.
      const n = fine ? 9 : 2;
      for (let i = 0; i < n; i++) {
        const x = -0.95 + ((i + 0.5) * 1.9) / n;
        const short = i === (fine ? 6 : 3) ? 0.2 : 1.02;
        beam(m, [x, 0.33, -1.02], [x, 0.33, short], 1.82 / n, 0.06, { bevel: 0.008 });
      }
    });
    k.part("deck", "iron", (m) => {
      rod(m, [-1.02, 0.17, 0.12], [1.02, 0.17, 0.12], 0.05, fine ? 8 : 4);
      rod(m, [-1.06, -0.01, -0.45], [-0.5, -0.01, -0.45], 0.04, fine ? 8 : 4);
      // The boiler of the works: a coil of spring in a drum.
      turned(
        m,
        [-0.55, -0.02, 0.05],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.24],
          [0.05, 0.27],
          [1.05, 0.27],
          [1.1, 0.24],
          [1.1, 0],
        ],
        fine ? 14 : 7,
      );
    });
    k.part("deck", "bronze", (m) => {
      for (const x of fine ? [-0.45, 0, 0.45] : [])
        ring(m, [x, -0.02, 0.05], [1, 0, 0], 0.26, 0.295, 0.07, 0, fine ? 18 : 7);
      // Corner irons with the lamp hooks.
      for (const [i, at] of LAMPS.entries()) {
        const s = Math.sign(at[0]);
        const z = Math.sign(at[2]);
        const y = at[1] - 1.75;
        const foot: V3 = [s * 1.1, 0.36, z * 1.02];
        const over: V3 = [at[0] - s * 0.1, y + 0.2, at[2]];
        if (fine)
          m.pipe(
            curve([foot, [s * 1.1, y + 0.08, z * 1.02], over, [at[0], y, at[2]]], 4),
            0.038,
            6,
          );
        else m.pipe([foot, over, [at[0], y, at[2]]], 0.045, 3);
        if (fine && i < 2)
          rivets(m, [s * 1.2, 0.34, z * 0.9], [s * 1.2, 0.34, z * 1.0], 3, [s, 0, 0], 0.03);
      }
      for (const s of SIDES) {
        if (fine) rivets(m, [s * 1.205, 0.3, -0.85], [s * 1.205, 0.3, 0.85], 9, [s, 0, 0], 0.028);
        // Shoulder turrets.
        turned(
          m,
          [s * 1.12, 0.18, -0.72],
          [0, 1, 0],
          [
            [0, 0],
            [0, 0.24],
            [0.18, 0.27],
            [0.3, 0.2],
            [0.4, 0.14],
            [0.4, 0],
          ],
          fine ? 16 : 7,
        );
      }
    });
    // The winding drum at the back.
    k.part("deck", "ash", (m) => {
      for (const s of SIDES) {
        beam(m, [s * 0.66, 0.34, 0.45], [s * 0.66, 0.72, 0.72], 0.1, 0.14);
        beam(m, [s * 0.66, 0.34, 0.99], [s * 0.66, 0.72, 0.72], 0.1, 0.14);
      }
    });
    k.part("drum", "ash", (m) =>
      turned(
        m,
        [-0.5, 0, 0],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.25],
          [1, 0.25],
          [1, 0],
        ],
        fine ? 12 : 6,
      ),
    );
    k.part("drum", "bronze", (m) => {
      for (const s of SIDES)
        wheel(m, [s * 0.54, 0, 0], [1, 0, 0], 0.4, 0.07, {
          teeth: fine && s < 0 ? 20 : 0,
          spokes: fine ? 6 : 0,
          segments: fine ? 12 : 8,
        });
      rod(m, [-0.75, 0, 0], [0.75, 0, 0], 0.055, fine ? 8 : 4);
    });
    k.part("drum", "rope", (m) =>
      turned(
        m,
        [-0.3, 0, 0],
        [1, 0, 0],
        [
          [0, 0.24],
          [0.03, 0.31],
          [0.57, 0.31],
          [0.6, 0.24],
        ],
        fine ? 16 : 7,
      ),
    );
    k.part("gear", "bronze", (m) =>
      wheel(m, [-0.12, 0, 0], [1, 0, 0], 0.5, 0.07, {
        teeth: fine ? 24 : 0,
        spokes: fine ? 6 : 3,
        segments: fine ? 14 : 9,
      }),
    );
    if (fine)
      k.part("gear2", "bronze", (m) =>
        wheel(m, [-0.1, 0, 0], [1, 0, 0], 0.22, 0.085, {
          teeth: fine ? 12 : 0,
          spokes: 3,
          segments: 8,
        }),
      );
    k.part("gear3", "bronze", (m) =>
      wheel(m, [0.14, 0, 0], [1, 0, 0], 0.38, 0.06, {
        teeth: fine ? 18 : 0,
        spokes: fine ? 5 : 0,
        segments: fine ? 10 : 7,
      }),
    );
    // Plates over the works; one is short of its lower half.
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const deep = s < 0 ? 0.36 : 0.62;
      k.part(`hatch${n}`, "bronze", (m) => {
        sheet(
          m,
          (u, v) => [s * (0.14 + 0.09 * sin(v * 2.6)), -v * deep + 0.02, -s * (u - 0.5) * 0.98],
          fine ? 6 : 2,
          fine ? 5 : 2,
          0.025,
        );
        rod(m, [s * 0.11, 0.03, -0.52], [s * 0.11, 0.03, 0.52], 0.035, fine ? 8 : 4);
        if (fine)
          for (const v of [0.12, 0.85])
            for (let i = 0; i < 4; i++) {
              const at: V3 = [s * (0.14 + 0.09 * sin(v * 2.6)), -v * deep + 0.02, -0.4 + i * 0.27];
              rivet(m, at, [s, 0, 0], 0.025);
            }
      });
    }
    k.part("apron", "bronze", (m) => {
      sheet(
        m,
        (u, v) => [
          (u - 0.5) * (1.5 - 0.5 * v),
          -v * 0.62,
          -0.05 - 0.12 * sin(v * 3) - 0.1 * sin(u * PI),
        ],
        fine ? 8 : 3,
        fine ? 5 : 2,
        0.025,
      );
      if (fine)
        for (let i = 0; i < 8; i++)
          rivet(
            m,
            [-0.65 + i * 0.186, -0.06, -0.09 - 0.1 * sin(((i + 0.5) / 8) * PI)],
            [0, 0, -1],
            0.026,
          );
    });
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      // Ore buckets that hang at the back.
      k.part(`tally${n}`, "iron", (m) => {
        if (fine)
          chain(
            m,
            [
              [0, 0, 0],
              [0, s < 0 ? -0.45 : -0.28, 0],
            ],
            0.17,
            0.022,
          );
        if (fine) weight(m, [0, s < 0 ? -0.42 : -0.25, 0], 0.17, 0.42, fine ? 9 : 5);
      });
    }
    if (fine) {
      k.part("deck", "straw", (m) => {
        straw(m, [0.55, 0.42, 0.55], 0.28, 30, 31);
        straw(m, [-0.9, 0.0, 0.75], 0.2, 20, 33);
      });
      k.part("deck", "leather", (m) => {
        for (const [x, l] of [
          [-0.9, 0.5],
          [-0.72, 0.34],
          [0.82, 0.44],
        ] as const)
          beam(m, [x, 0.22, 1.19], [x + 0.03, 0.22 - l, 1.23], 0.13, 0.012, { up: [0, 0, 1] });
      });
    }

    // The headframe: two legs forward, two braces back, the great wheel on top. In the frame bone's own place.
    k.part("frame", "ash", (m) => {
      for (const s of SIDES) {
        const front = [inFrame([s * 0.78, 2.05, -0.55]), inFrame([s * 0.27, 5.34, -0.3])] as const;
        const back = [inFrame([s * 0.72, 2.05, 0.4]), inFrame([s * 0.25, 5.14, -0.16])] as const;
        beam(m, front[0], front[1], 0.17, 0.19, { taper: 0.75, bevel: 0.03 });
        beam(m, back[0], back[1], 0.13, 0.15, { taper: 0.75, bevel: 0.025 });
        for (const t of [0.3, 0.62])
          beam(m, lerp(front[0], front[1], t), lerp(back[0], back[1], t - 0.04), 0.075, 0.09);
        if (fine) beam(m, lerp(front[0], front[1], 0.3), lerp(back[0], back[1], 0.56), 0.05, 0.06);
      }
      for (const [y, w, z] of [
        [3.0, 0.63, -0.48],
        [3.65, 0.53, -0.44],
        [4.55, 0.4, -0.36],
      ] as const)
        beam(m, inFrame([-w, y, z]), inFrame([w, y, z]), 0.11, 0.13, { bevel: 0.02 });
      // Cross bracing on the front, one half gone.
      beam(m, inFrame([-0.7, 2.3, -0.54]), inFrame([0.54, 3.55, -0.45]), 0.055, 0.07);
      if (fine)
        beam(m, inFrame([0.7, 2.3, -0.54]), inFrame([0.12, 2.9, -0.5]), 0.055, 0.07, {
          taper: 0.4,
        });
      // Ladder rungs up the back.
      if (fine)
        for (let y = 2.4; y < 4.5; y += 0.28) {
          const t = (y - 2.05) / 3.09;
          beam(
            m,
            inFrame([-0.72 + 0.47 * t, y, 0.4 - 0.56 * t]),
            inFrame([0.72 - 0.47 * t, y, 0.4 - 0.56 * t]),
            0.04,
            0.05,
          );
        }
    });
    k.part("frame", "bronze", (m) => {
      for (const s of SIDES) {
        // Cheeks that hold the wheel's axle.
        beam(m, inFrame([s * 0.22, 5.0, -0.28]), inFrame([s * 0.22, 5.42, -0.28]), 0.05, 0.2, {
          up: [0, 0, 1],
          taper: 0.6,
        });
        for (const [y, x, z] of [
          [3.0, 0.63, -0.55],
          [3.65, 0.53, -0.5],
          [4.55, 0.39, -0.42],
        ] as const) {
          beam(m, inFrame([s * x, y - 0.14, z]), inFrame([s * x, y + 0.14, z]), 0.2, 0.05, {
            up: [0, 0, 1],
          });
          if (fine)
            rivets(
              m,
              inFrame([s * x, y - 0.09, z - 0.03]),
              inFrame([s * x, y + 0.09, z - 0.03]),
              3,
              [0, 0, -1],
              0.025,
            );
        }
      }
      rod(m, inFrame([-0.33, 5.32, -0.28]), inFrame([0.33, 5.32, -0.28]), 0.055, fine ? 10 : 5);
    });
    k.part("pulley", "bronze", (m) => {
      wheel(m, [0, 0, 0], [1, 0, 0], 0.5, 0.11, {
        spokes: fine ? 6 : 0,
        rim: 0.08,
        segments: fine ? 20 : 8,
      });
    });
    // The cable: from the drum over the wheel, out to the sheave, down to the weight.
    k.part("frame", "iron", (m) => {
      rod(m, inFrame([0, 2.72, 0.78]), inFrame([0, 5.45, 0.22]), 0.024, fine ? 6 : 3);
    });
    k.part(
      "sheave",
      "iron",
      (m) =>
        rod(
          m,
          from(SHEAVE, [0, 5.79, -0.34]),
          from(SHEAVE, [0, 4.9, SHEAVE[2]]),
          0.024,
          fine ? 6 : 3,
        ),
      { to: k.of("frame") },
    );
    k.part(
      "sheave",
      "iron",
      (m) => {
        if (fine)
          chain(
            m,
            [
              [0, -0.16, 0],
              [0, BELL[1] - SHEAVE[1] - 0.02, 0],
            ],
            0.15,
            0.026,
          );
        else rod(m, [0, -0.16, 0], [0, BELL[1] - SHEAVE[1], 0], 0.035, 3);
      },
      { to: k.of("bell") },
    );
    k.part("sheave", "bronze", (m) => {
      wheel(m, [0, 0, 0], [1, 0, 0], 0.2, 0.08, {
        spokes: fine ? 4 : 0,
        rim: 0.05,
        segments: fine ? 16 : 6,
      });
      for (const s of SIDES)
        beam(m, [s * 0.08, 0.04, 0], [s * 0.08, -0.2, 0], 0.035, 0.12, { up: [0, 0, 1] });
      rod(m, [-0.13, 0, 0], [0.13, 0, 0], 0.035, fine ? 8 : 4);
    });
    // The jib: paired timbers.
    for (const [bone, a, b, w] of [
      ["boom", ROOT, ELBOW, 0.2],
      ["jib", ELBOW, SHEAVE, 0.17],
    ] as const) {
      const d = from(a, b);
      k.part(bone, "ash", (m) => {
        for (const s of SIDES)
          beam(m, [s * w, 0, 0], add(d, [s * w * 0.8, 0, 0]), 0.09, 0.17, {
            bevel: 0.02,
            taper: 0.8,
          });
        for (const t of [0.3, 0.7])
          beam(m, add(part(d, t), [-w, 0, 0]), add(part(d, t), [w, 0, 0]), 0.07, 0.07);
      });
      k.part(bone, "bronze", (m) => {
        rod(m, [-w - 0.1, 0, 0], [w + 0.1, 0, 0], 0.09, fine ? 9 : 5);
        if (fine)
          for (const s of SIDES)
            beam(
              m,
              add(part(d, 0.82), [s * w * 0.84, 0, 0]),
              add(part(d, 0.93), [s * w * 0.82, 0, 0]),
              0.11,
              0.19,
            );
      });
    }
    bell(k);
    for (const [i] of LAMPS.entries()) lamp(k, `lamp${i}`);

    // The scoop arms.
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const [shoulder, elbow, wrist] = scoopArm(s);
      const upper = from(shoulder!, elbow!);
      const fore = from(elbow!, wrist!);
      k.part(`shoulder${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], upper, 0.24, 0.3, { taper: 0.78, bevel: 0.05 }),
      );
      k.part(`shoulder${n}`, "bronze", (m) => {
        rod(m, [-0.2, 0, 0], [0.2, 0, 0], 0.15, fine ? 14 : 6);
        turned(
          m,
          add(upper, [-0.19, 0, 0]),
          [1, 0, 0],
          [
            [0, 0],
            [0, 0.13],
            [0.03, 0.17],
            [0.35, 0.17],
            [0.38, 0.13],
            [0.38, 0],
          ],
          fine ? 16 : 7,
        );
        if (fine) beam(m, part(upper, 0.35), part(upper, 0.48), 0.24, 0.3);
      });
      k.part(`fore${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], fore, 0.2, 0.25, { taper: 0.7, bevel: 0.04 }),
      );
      k.part(`fore${n}`, "bronze", (m) => {
        for (const t of fine ? [0.18, 0.55, 0.9] : [0.55])
          beam(m, part(fore, t), part(fore, t + 0.07), 0.22 - t * 0.05, 0.27 - t * 0.07);
      });
      if (fine) {
        k.part(`fore${n}`, "iron", (m) => {
          rod(m, [0, 0.22, 0.12], add(fore, [0, 0.12, 0.18]), 0.026);
          spring(m, [0, 0.18, 0.13], add(part(fore, 0.35), [0, 0.17, 0.14]), 0.07, 7, 0.015, 3);
        });
        k.part(`fore${n}`, "rope", (m) =>
          m.pipe(
            curve(
              [
                [s * 0.13, 0.1, 0],
                add(part(fore, 0.4), [s * 0.2, 0, 0.1]),
                add(fore, [s * 0.08, 0.05, 0.05]),
              ],
              6,
            ),
            0.022,
            5,
          ),
        );
      }
      k.part(`scoop${n}`, "bronze", (m) =>
        rod(m, [-0.24, 0, 0], [0.24, 0, 0], 0.085, fine ? 12 : 5),
      );
      scoop(k, `scoop${n}`, s);
    }
  },

  pose(p: Pose, s: State): void {
    const t = s.time;
    const sway = s.lift[0]! - s.lift[1]!;
    const breath = sin(t * 0.8 + s.own * 6);
    const crank = s.walked * 1.3 + t * 0.25;
    p.spin("gear", crank, 0, 0);
    p.spin("gear2", -crank * 2.3, 0, 0);
    p.spin("gear3", -crank * 1.3, 0, 0);
    let dip = -0.05 - 0.05 * (s.lift[0]! + s.lift[1]!) + 0.02 * breath;
    let back = 0;
    let [pitch, yaw, roll] = [0, 0, 0];
    let lean = 0;
    // The weight: its eye in the model.
    let [bx, by, bz] = [BELL[0], BELL[1], BELL[2]];
    let drum = sin(t * 0.3) * 0.4;
    let hatch = 0;
    let droop = 0;

    switch (s.act) {
      case FoeAct.rest: {
        // Sinks a shaft that is deep enough: lifts the weight a little, lets it down.
        const c = (t * 0.16 + s.own) % 1;
        const up = c < 0.75 ? c / 0.75 : 1 - (c - 0.75) / 0.25;
        by = BELL[1] - 1.1 + 1.35 * up;
        drum = up * 6;
        p.turn("shoulderL", 0.06 * sin(t * 0.5), 0.1 * sin(t * 0.33), 0);
        p.turn("scoopL", 0.35 * max(0, sin(t * 0.5)), 0, 0);
        p.rate = 4;
        break;
      }
      case FoeAct.walk:
        for (const n of ARMS) p.turn(n, 0.05 * sway * (n === "shoulderL" ? 1 : -1), 0, 0);
        break;
      case FoeAct.notice:
        // Rises on its legs, draws the weight up and lifts both scoops.
        dip = 0.14;
        lean = 0.05;
        by += 0.55;
        drum = 3;
        p.turn("shoulderL", 0.22, 0.18, 0);
        p.turn("shoulderR", 0.22, -0.18, 0);
        p.turn("scoopL", 0.3, 0, 0);
        p.turn("scoopR", 0.3, 0, 0);
        p.rate = 5;
        break;
      case FoeAct.chase:
        pitch = -0.05;
        for (const n of ARMS) p.turn(n, 0.12, 0, 0);
        p.turn("scoopL", 0.2 + 0.1 * sway, 0, 0);
        p.turn("scoopR", 0.2 - 0.1 * sway, 0, 0);
        break;
      case FoeAct.search:
        yaw = 0.4 * sin(t * 0.55);
        p.turn("frame", -0.04, 0.3 * sin(t * 0.55 + 0.5), 0);
        p.turn("boom", 0.08 * sin(t * 0.9), 0.5 * sin(t * 0.8), 0);
        bx = -1.1 * sin(t * 0.8);
        p.turn("shoulderL", 0.1, 0.3 + 0.2 * sin(t * 0.7), 0);
        p.turn("shoulderR", 0.1, -0.3 + 0.2 * sin(t * 0.7), 0);
        p.rate = 4;
        break;
      case FoeAct.stagger: {
        const hit = Math.exp(-s.since * 1.3);
        dip = -0.4;
        back = 0.2;
        pitch = 0.14 * hit;
        roll = 0.1 * sin(s.since * 7) * hit;
        lean = 0.12 * hit;
        by += 0.3 * sin(s.since * 8) * hit;
        p.turn("shoulderL", 0.2 + 0.4 * hit, 0.5 * hit, 0);
        p.turn("shoulderR", 0.22, -0.2 * hit, 0);
        p.rate = 12;
        break;
      }
      case FoeAct.open:
        // Down on its knees, the plates hanging off, the works bare.
        dip = -0.72;
        pitch = -0.08;
        roll = 0.07 + 0.012 * sin(t * 5);
        lean = -0.12;
        hatch = 1;
        droop = 1;
        by = BELL_HIGH + 0.02;
        drum = -t * 3;
        p.rate = 5;
        break;
      case FoeAct.sleep:
        dip = -0.85;
        pitch = 0.02;
        lean = 0.04;
        droop = 1;
        hatch = 0.12;
        by = BELL_HIGH + 0.02;
        drum = 0;
        p.spin("gear", 0, 0, 0);
        p.spin("gear2", 0, 0, 0);
        p.spin("gear3", 0, 0, 0);
        p.rate = 4;
        break;
      case FoeAct.move: {
        const e = s.done * s.done * (3 - 2 * s.done);
        if (s.move === "haul") {
          // Wide and low, then both drawn in along the ground.
          let [much, round, far, high] = [1, 1.45, 4.3, 0.95];
          if (s.stage === 0) {
            const w = min(1, s.done * 1.6);
            much = w;
            high = 0.95 + 1.2 * (1 - s.done);
            dip = -0.45 * w;
            back = 0.25 * w;
            pitch = 0.07 * w;
            p.rate = 7;
          } else if (s.stage === 1) {
            round = 1.45 - 1.35 * e;
            far = 4.3 - 0.4 * e;
            high = 0.8;
            dip = -0.6;
            back = -0.45 * e;
            pitch = -0.08;
            p.rate = 26;
          } else {
            much = max(0, 1 - s.done * 1.3);
            round = 0.1;
            far = 3.3;
            high = 0.8 + s.done;
            dip = -0.5 * (1 - e);
            back = -0.4 * (1 - e);
            p.rate = 6;
          }
          for (let i = 0; i < 2; i++) {
            const side = i ? 1 : -1;
            const n = ARMS[i]!;
            const a = side * round;
            p.turn(n, 0.3 * much, -(a - side * 0.12) * much, 0);
            p.turn(i ? "foreR" : "foreL", -0.15 * much, 0, 0);
            p.turn(i ? "scoopR" : "scoopL", 0.2 * much, 0, 0);
            p.reach(i + 1, side * 0.9 + sin(a) * far * 0.9, high, -0.3 - cos(a) * far, much);
          }
          by += 0.5;
        } else if (s.move === "drop") {
          const to = atan2(s.aim[0]!, -s.aim[2]!);
          const [ux, uz] = [sin(to), -cos(to)];
          const [gx, gz] = [ux * 2.2, ROOT[2] + uz * 2.2];
          const q = s.stage === 2 ? 1 - e : 1;
          p.turn("boom", 0.16 * q, -to * q, 0);
          p.turn("frame", 0, -to * 0.25 * q, 0);
          if (s.stage === 0) {
            const w = min(1, s.done * 1.35);
            p.reach(0, gx, 5.15, gz, w);
            [bx, by, bz] = [gx * w, BELL[1] + 1.05 * w, BELL[2] + (gz - BELL[2]) * w];
            drum = 9 * w;
            pitch = 0.09 * w;
            back = 0.3 * w;
            dip = -0.2 * w;
            for (const n of ARMS) p.turn(n, -0.1 * w, 0, 0);
            p.rate = 8;
          } else {
            p.reach(0, gx, 4.3 + 0.8 * (1 - q), gz, q);
            const up = s.stage === 2 ? e : 0;
            bx = s.aim[0]! * (1 - up) + BELL[0] * up;
            by = (s.aim[1]! + BELL_HIGH) * (1 - up) + BELL[1] * up;
            bz = s.aim[2]! * (1 - up) + BELL[2] * up;
            drum = 9 - 24 * q;
            pitch = -0.12 * q;
            for (const n of ARMS) p.turn(n, 0.32 * q, 0, 0);
            dip = -0.35 * q;
            back = -0.2 * q;
            p.rate = s.stage === 1 ? 45 : 6;
          }
        } else if (s.move === "stamp") {
          if (s.stage === 0) {
            const w = min(1, s.done * 1.4);
            dip = 0.22 * w;
            pitch = 0.22 * w;
            back = 0.35 * w;
            by += 0.8 * w;
            for (let i = 0; i < 2; i++) {
              const side = i ? 1 : -1;
              p.reach(i + 1, side * 2.3, 4.4, -1.8, w);
              p.turn(ARMS[i]!, 1.0 * w, -side * 0.5 * w, 0);
              p.turn(i ? "scoopR" : "scoopL", 0.3 * w, 0, 0);
            }
            p.rate = 7;
          } else {
            const q = s.stage === 1 ? 1 : 1 - e;
            dip = -0.75 * q;
            pitch = -0.07 * q;
            back = -0.25 * q;
            by = BELL[1] * (1 - q) + (BELL_HIGH + 0.05) * q;
            for (let i = 0; i < 2; i++) {
              const side = i ? 1 : -1;
              p.reach(i + 1, side * 3.4, 0.9, -1.3, q);
              p.turn(ARMS[i]!, 0.2 * q, -side * 1.15 * q, 0);
              p.turn(i ? "scoopR" : "scoopL", -0.1 * q, 0, 0);
            }
            hatch = 0.25 * q * (1 - s.done);
            p.rate = s.stage === 1 ? 34 : 4;
          }
        }
        break;
      }
    }

    p.move("hips", -0.08 * sway, dip, back);
    p.turn("hips", pitch, yaw * 0.4, roll + 0.035 * sway);
    p.turn("deck", 0.015 * sway, yaw * 0.6, -0.02 * sway);
    p.turn("frame", lean, 0, 0);
    p.move("bell", bx - BELL[0], by - BELL[1] - dip + bz * pitch, bz - BELL[2] - back);
    p.spin("drum", drum, 0, 0);
    p.spin("pulley", drum * 0.8, 0, 0);
    p.turn("hatchL", 0.45 * hatch, 0, -1.25 * hatch - 0.02 * breath);
    p.turn("hatchR", 0.1 * hatch, 0, 0.75 * hatch + 0.02 * breath);
    p.turn("apron", -0.9 * hatch, 0, 0.2 * hatch);
    if (droop > 0) {
      // Everything it holds up comes to rest.
      p.move("tallyL", 0, 0.55, 0.05);
      p.move("tallyR", 0, 0.4, 0.05);
      p.turn("boom", -0.42, 0, 0);
      p.turn("jib", -0.3, 0, 0);
      p.turn("shoulderL", -0.3, 0.25, 0);
      p.turn("shoulderR", -0.38, -0.1, 0);
      p.turn("foreL", 0.55, 0, 0);
      p.turn("foreR", 0.62, 0, 0);
      p.turn("scoopL", 0.35, 0, 0);
      p.turn("scoopR", 0.3, 0, 0);
      // Open, the scoops lie out; asleep, they are drawn in under the weight.
      const tucked = s.act === FoeAct.sleep;
      p.reach(1, tucked ? -1.75 : -2.3, 1.15, tucked ? -1.5 : -2.6, 1);
      p.reach(2, tucked ? 1.75 : 2.5, 1.15, tucked ? -1.35 : -2.2, 1);
      if (tucked) p.turn("boom", -0.3, 0, 0);
    }
    if (s.jolt > 0) {
      p.turn("deck", 0.07 * s.jolt, 0.04 * sin(t * 37) * s.jolt, 0);
      p.turn("frame", 0.09 * s.jolt, 0, 0.05 * sin(t * 29) * s.jolt);
      p.turn("hatchL", 0, 0, -0.3 * s.jolt);
    }
  },
};
const ARMS = ["shoulderL", "shoulderR"] as const;
