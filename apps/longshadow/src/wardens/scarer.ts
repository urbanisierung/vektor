/** The crow-scarer: a post on a tripod with a clay-ball thrower, two jointed clapper arms, rags and a wind vane. */
import { FoeAct } from "@vektor/longshadow-wasm";
import type { Mesher, V3 } from "@vektor/shell";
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
  sheet,
  spring,
  straw,
  turned,
  wheel,
} from "./shapes";

const [sin, cos, min, max, PI] = [Math.sin, Math.cos, Math.min, Math.max, Math.PI];
const SIDES = [-1, 1] as const;

/** The throwing arm: its pivot, and how it leans back when built. */
const PIVOT: V3 = [0.11, 1.78, 0];
const LEAN = 0.5;
const LONG = 0.93;
const onArm = (d: number, x = 0): V3 => [x, d * cos(LEAN), d * sin(LEAN)];

/** A clay ball. */
function ball(m: Mesher, at: V3, r: number, segments: number): void {
  turned(
    m,
    at,
    [0.2, 1, 0.1],
    [
      [-r, 0],
      [-r * 0.71, r * 0.71],
      [0, r],
      [r * 0.71, r * 0.71],
      [r, 0],
    ],
    segments,
  );
}

/** Strips of old hide, torn at different lengths. */
function rags(k: Kit, bone: string, seed: number, long: number, wide: number): void {
  const n = k.fine ? 6 : 2;
  k.part(bone, "leather", (m) => {
    for (let i = 0; i < n; i++) {
      const c = (j: number): number => chance(seed * 13 + i * 5 + j);
      const x = (i / (n - 1) - 0.5) * wide;
      const z = (c(0) - 0.5) * 0.06;
      const l = long * (0.45 + 0.55 * c(1));
      const mid: V3 = [x + (c(2) - 0.5) * 0.06, -l * 0.55, z + (c(3) - 0.5) * 0.08];
      const w = k.fine ? 0.04 + 0.025 * c(4) : 0.11;
      beam(m, [x, 0, z * 0.3], mid, w, 0.006, { up: [0, 0, 1], bevel: 0.001 });
      beam(m, mid, [mid[0] + (c(5) - 0.5) * 0.08, -l, mid[2] + (c(6) - 0.5) * 0.1], w, 0.005, {
        up: [c(7) - 0.5, 0, 1],
        taper: 0.3,
        bevel: 0.001,
      });
    }
  });
}

export const scarer: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    k.bone("post", null, [0, 0.6, 0]);
    k.bone("table", "post", [0, 1.36, 0]);
    k.bone("mast", "table", [-0.13, 1.45, 0], true);
    k.bone("vane", "mast", [-0.13, 2.42, 0], true);
    k.bone("yoke", "table", [0, 1.52, 0]);
    k.bone("arm", "table", PIVOT, true);
    k.bone("ball", "arm", [PIVOT[0], PIVOT[1] + LONG * cos(LEAN), PIVOT[2] + LONG * sin(LEAN)]);
    k.bone("ratchet", "table", [0.21, 1.78, 0]);
    k.bone("crank", "table", [0.215, 1.55, 0.13]);
    k.bone("magazine", "table", [0.02, 1.55, 0.2], true);
    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      k.bone(`clap${n}`, "yoke", [s * 0.17, 1.52, 0], true);
      k.bone(`fore${n}`, `clap${n}`, [s * 0.82, 1.6, 0], true);
      k.bone(`board${n}`, `fore${n}`, [s * 0.98, 0.98, 0]);
      k.bone(`rag${n}`, `clap${n}`, [s * 0.5, 1.53, 0]);
      k.hang(`rag${n}`);
    }
    k.bone("skirt", "table", [0, 1.34, -0.16]);
    k.hang("skirt");
    k.bone("tail", "arm", [PIVOT[0], PIVOT[1] + 0.55 * cos(LEAN), PIVOT[2] + 0.55 * sin(LEAN)]);
    k.hang("tail");

    // The foot: three braced legs on iron shoes, the post in the middle.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2 + 0.35;
      const [x, z] = [sin(a), cos(a)];
      // One leg was mended with a shorter, thicker timber.
      const thick = i === 1 ? 0.105 : 0.085;
      k.part("post", "ash", (m) => {
        beam(m, [x * 0.5, -0.56, z * 0.5], [x * 0.06, 0.16, z * 0.06], thick, thick, {
          taper: 0.8,
          bevel: 0.015,
        });
        beam(m, [x * 0.36, -0.36, z * 0.36], [x * 0.04, -0.34, z * 0.04], 0.04, 0.05);
      });
      k.part("post", "iron", (m) => {
        turned(
          m,
          [x * 0.51, -0.6, z * 0.51],
          [0, 1, 0],
          [
            [0, 0],
            [0, 0.085],
            [0.025, 0.09],
            [0.06, 0.05],
            [0.06, 0],
          ],
          fine ? 12 : 5,
        );
        if (fine) {
          rod(m, [x * 0.55, -0.52, z * 0.55], [x * 0.57, -0.63, z * 0.57], 0.012);
          rivets(m, [x * 0.45, -0.44, z * 0.45], [x * 0.41, -0.37, z * 0.41], 2, [x, 0.5, z]);
        }
      });
    }
    k.part("post", "ash", (m) =>
      beam(m, [0, -0.45, 0], [0, 0.72, 0], 0.15, 0.15, { taper: 0.85, bevel: 0.03 }),
    );
    k.part("post", "bronze", (m) => {
      for (const y of fine ? [-0.34, 0.16, 0.6] : [0.16]) {
        turned(
          m,
          [0, y, 0],
          [0, 1, 0],
          [
            [0, 0],
            [0, 0.11],
            [0.07, 0.11],
            [0.07, 0],
          ],
          fine ? 12 : 5,
        );
      }
      // The toothed crown that it turns on.
      ring(m, [0, 0.72, 0], [0, 1, 0], 0.1, 0.23, 0.05, fine ? 28 : 0, 10);
    });
    if (fine) {
      k.part("post", "straw", (m) => {
        straw(m, [0.07, 0.22, 0.05], 0.13, 45, 5, 0.6);
        straw(m, [-0.2, -0.52, 0.1], 0.2, 40, 8, 0.2);
      });
      k.part("post", "rope", (m) => {
        for (let i = 0; i < 3; i++)
          ring(m, [0, -0.02 + i * 0.028, 0], [0, 1, 0], 0.07, 0.105, 0.024, 0, 10);
      });
    }

    k.part("table", "bronze", (m) => {
      turned(
        m,
        [0, -0.01, 0],
        [0, 1, 0],
        [
          [0, 0],
          [0, 0.24],
          [0.035, 0.265],
          [0.065, 0.25],
          [0.07, 0.1],
          [0.13, 0.08],
          [0.13, 0],
        ],
        fine ? 24 : 8,
      );
      // The cheeks that carry the arm's axle.
      for (const x of [0.04, 0.175]) {
        beam(m, [x, 0.06, -0.11], [x, 0.45, -0.01], 0.022, 0.07, { up: [0, 0, 1] });
        beam(m, [x, 0.06, 0.12], [x, 0.45, 0.01], 0.022, 0.07, { up: [0, 0, 1] });
      }
      rod(m, [0.0, 0.42, 0], [0.23, 0.42, 0], 0.03, fine ? 10 : 5);
      if (fine)
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * PI * 2;
          rivets(
            m,
            [sin(a) * 0.19, 0.068, cos(a) * 0.19],
            [sin(a) * 0.19, 0.068, cos(a) * 0.19],
            1,
            [0, 1, 0],
          );
        }
    });
    // The stop: a padded bar that the arm strikes.
    k.part("table", "ash", (m) => {
      for (const x of [0.02, 0.22])
        beam(m, [x, 0.05, -0.15], [x, 0.69, -0.21], 0.045, 0.055, { up: [0, 0, 1] });
      beam(m, [-0.02, 0.69, -0.21], [0.26, 0.69, -0.21], 0.06, 0.07);
    });
    k.part("table", "leather", (m) =>
      rod(m, [0.05, 0.69, -0.17], [0.19, 0.69, -0.17], 0.04, fine ? 10 : 5),
    );
    if (fine)
      k.part("table", "iron", (m) => {
        spring(m, [0.11, 0.1, -0.12], [0.11, 0.38, -0.09], 0.035, 9, 0.007);
        chain(
          m,
          [
            [0.215, 0.19, 0.13],
            [0.2, 0.42, 0.03],
          ],
          0.04,
        );
      });
    k.part("skirt", "iron", (m) => rod(m, [-0.19, 0, 0], [0.19, 0, 0], 0.012, fine ? 8 : 4));
    rags(k, "skirt", 2, 0.5, 0.32);

    k.part("mast", "ash", (m) => {
      beam(m, [0, -0.05, 0], [-0.015, 0.94, 0], 0.085, 0.095, { taper: 0.6, bevel: 0.016 });
      beam(m, [0, 0.34, 0], [0.13, 0.02, 0.14], 0.035, 0.045);
      // A short cross piece where something once hung.
      beam(m, [-0.19, 0.66, 0], [0.07, 0.63, 0], 0.035, 0.045);
    });
    k.part("mast", "bronze", (m) => {
      for (const y of [0.14, 0.9])
        turned(
          m,
          [0, y, 0],
          [0, 1, 0],
          [
            [0, 0],
            [0, 0.062],
            [0.05, 0.062],
            [0.05, 0],
          ],
          fine ? 10 : 5,
        );
    });
    if (fine) {
      k.part("mast", "rope", (m) =>
        m.pipe(
          curve(
            [
              [-0.18, 0.66, 0],
              [-0.16, 0.3, 0.04],
              [-0.06, 0.02, 0.1],
            ],
            5,
          ),
          0.008,
          5,
        ),
      );
      k.part("mast", "straw", (m) => straw(m, [-0.06, 0.7, 0.02], 0.12, 55, 12));
    }

    // The vane: an arrow whose tail is a beaten crow's wing.
    k.part("vane", "iron", (m) => rod(m, [0, -0.07, 0], [0, 0.11, 0], 0.012, fine ? 8 : 4));
    k.part("vane", "bronze", (m) => {
      rod(m, [0, 0.08, -0.34], [0, 0.08, 0.2], 0.011, fine ? 8 : 4);
      beam(m, [0, 0.08, -0.32], [0, 0.08, -0.45], 0.012, 0.085, { taper: 0.08 });
      sheet(
        m,
        (u, v) => [
          0.015 * sin(u * 3),
          0.08 + (v - 0.5) * (0.1 + 0.16 * u) - 0.03 * u * sin(v * PI * 3) * 0.3,
          0.12 + 0.28 * u - (fine ? 0.05 * u * (1 - sin(v * PI * 4) ** 2) : 0),
        ],
        fine ? 6 : 2,
        fine ? 8 : 2,
        0.007,
      );
      if (fine) ring(m, [0, 0.135, 0], [1, 0, 0], 0.018, 0.03, 0.012, 0, 10);
    });

    // The throwing arm and its spoon.
    k.part("arm", "ash", (m) => {
      beam(m, onArm(-0.28), onArm(LONG - 0.1), 0.065, 0.085, {
        taper: 0.6,
        up: [0, 0, 1],
        bevel: 0.014,
      });
    });
    k.part("arm", "iron", (m) => {
      // The counterweight: two stones' worth in a strap.
      turned(
        m,
        [-0.055, onArm(-0.27)[1], onArm(-0.27)[2]],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.085],
          [0.015, 0.1],
          [0.095, 0.1],
          [0.11, 0.085],
          [0.11, 0],
        ],
        fine ? 14 : 6,
      );
      if (fine)
        for (const d of [0.25, 0.52])
          beam(m, onArm(d), onArm(d + 0.035), 0.072, 0.09, { up: [0, 0, 1] });
    });
    k.part("arm", "bronze", (m) => {
      turned(
        m,
        [-0.05, 0, 0],
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.075],
          [0.1, 0.075],
          [0.1, 0],
        ],
        fine ? 14 : 6,
      );
      // The spoon: a shallow bowl open to the front.
      const c = onArm(LONG);
      turned(
        m,
        [c[0], c[1], c[2]],
        [0, sin(LEAN), -cos(LEAN)],
        [
          [-0.085, 0],
          [-0.07, 0.065],
          [-0.02, 0.11],
          [0.02, 0.118],
          [0.015, 0.098],
          [-0.035, 0.075],
          [-0.055, 0],
        ],
        fine ? 16 : 7,
      );
    });
    k.part("ball", "iron", (m) => ball(m, [0, 0.008, -0.012], 0.07, fine ? 10 : 5));
    rags(k, "tail", 6, 0.34, 0.1);

    k.part("ratchet", "bronze", (m) => {
      wheel(m, [0, 0, 0], [1, 0, 0], 0.13, 0.025, {
        teeth: fine ? 18 : 0,
        spokes: 4,
        segments: 8,
      });
    });
    if (fine)
      k.part("table", "iron", (m) =>
        beam(m, [0.21, 0.62, -0.19], [0.21, 0.54, -0.03], 0.018, 0.03, { taper: 0.4 }),
      );
    k.part("crank", "bronze", (m) => {
      wheel(m, [0, 0, 0], [1, 0, 0], 0.085, 0.03, {
        teeth: fine ? 12 : 0,
        spokes: 3,
        segments: 8,
      });
      rod(m, [0.01, 0, 0], [0.07, 0.11, 0], 0.012, fine ? 8 : 4);
      rod(m, [0.07, 0.11, 0], [0.12, 0.11, 0], 0.018, fine ? 8 : 4);
    });

    // The magazine: a slatted trough that feeds balls down to the spoon's low place.
    k.part("magazine", "ash", (m) => {
      for (const x of [-0.095, 0.085]) {
        beam(m, [x, -0.06, -0.02], [x, 0.29, 0.43], 0.018, 0.07, { bevel: 0.003 });
        beam(m, [x, 0.04, -0.01], [x, 0.39, 0.42], 0.014, 0.03, { bevel: 0.002 });
      }
      beam(m, [-0.005, -0.1, -0.02], [-0.005, 0.25, 0.43], 0.17, 0.014, { bevel: 0.002 });
      beam(m, [-0.005, -0.12, 0], [-0.04, 0.02, -0.17], 0.04, 0.04);
      beam(m, [-0.005, 0.2, 0.37], [-0.02, -0.13, 0.04], 0.03, 0.035);
    });
    k.part("magazine", "iron", (m) => {
      // Four left, and room for eight.
      for (let i = 0; i < 4; i++)
        ball(m, [-0.005, -0.03 + i * 0.079, 0.02 + i * 0.102], 0.064, fine ? 10 : 4);
    });

    for (const s of SIDES) {
      const n = s < 0 ? "L" : "R";
      const elbow: V3 = [s * 0.65, 0.08, 0];
      const wrist: V3 = [s * 0.16, -0.62, 0];
      if (fine) {
        k.part("yoke", "iron", (m) => {
          rod(m, [s * 0.05, 0.08, 0], [s * 0.5, 0.11, 0], 0.008);
          spring(m, [s * 0.09, 0.075, 0], [s * 0.24, 0.085, 0], 0.022, 7, 0.0045);
        });
      }
      k.part(`clap${n}`, "bronze", (m) => {
        rod(m, [0, -0.07, 0], [0, 0.07, 0], 0.045, fine ? 10 : 5);
        rod(m, [elbow[0], elbow[1], -0.055], [elbow[0], elbow[1], 0.055], 0.045, fine ? 10 : 5);
      });
      k.part(`clap${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], elbow, 0.05, 0.065, { taper: 0.75, bevel: 0.01 }),
      );
      k.part(`fore${n}`, "ash", (m) =>
        beam(m, [0, 0, 0], wrist, 0.042, 0.052, { taper: 0.8, bevel: 0.009 }),
      );
      k.part(`fore${n}`, "bronze", (m) =>
        rod(m, [wrist[0], wrist[1], -0.045], [wrist[0], wrist[1], 0.045], 0.028, fine ? 8 : 4),
      );
      // The clapper: two boards on one hinge that slam together, one of them split.
      k.part(`board${n}`, "ash", (m) => {
        for (const z of SIDES) {
          const short = s > 0 && z > 0 ? 0.3 : 0.42;
          beam(m, [0, -0.4, z * 0.02], [s * 0.02, -0.36 - short, z * 0.085], 0.13, 0.022, {
            up: [0, 0, z],
            taper: 1.2,
            bevel: 0.004,
          });
        }
      });
      k.part(`board${n}`, "bronze", (m) => {
        for (const z of SIDES) {
          beam(m, [-0.07, -0.61, z * 0.063], [0.07, -0.61, z * 0.063], 0.04, 0.012);
          if (fine) rivets(m, [-0.045, -0.61, z * 0.072], [0.045, -0.61, z * 0.072], 3, [0, 0, z]);
        }
        rod(m, [-0.075, -0.39, 0], [0.075, -0.39, 0], 0.018, fine ? 8 : 4);
      });
      // They hang on a chain, so that they fly out when it spins.
      if (fine)
        k.part(`board${n}`, "iron", (m) =>
          chain(
            m,
            [
              [0, 0, 0],
              [0, -0.39, 0],
            ],
            0.055,
          ),
        );
      else k.part(`board${n}`, "iron", (m) => rod(m, [0, 0, 0], [0, -0.39, 0], 0.012, 3));
      rags(k, `rag${n}`, s + 4, s < 0 ? 0.62 : 0.44, 0.44);
    }
  },

  pose(p: Pose, s: State): void {
    // The tripod stays; what is on the turntable turns.
    p.spin("post", 0, -s.yaw);
    p.spin("table", 0, s.yaw);
    const t = s.time;
    // Turns, stands, turns back.
    const sweep = max(-1, min(1, 1.7 * sin(t * 0.45 + s.own * 6)));
    let turn = 0;
    let arm = 0.03 * sin(t * 1.2);
    let wound = 0;
    let gone = 0;
    let yoke = 0;
    // Per clapper arm: lift at the post, unfolding of the outer part, and the clapping.
    let [liftL, liftR] = [-0.08 + 0.02 * sin(t), -0.16];
    let [outL, outR] = [0, 0.05];
    let fling = 0;
    let [nod, roll] = [0, 0];
    let vane = 0.5 * sin(t * 0.3) + 0.25 * sin(t * 1.9);

    switch (s.act) {
      case FoeAct.rest:
      case FoeAct.walk:
        turn = 0.9 * sweep;
        p.rate = 4;
        break;
      case FoeAct.notice:
        // Stops dead, the arm drawn part way, both clappers up.
        wound = 0.35;
        arm = 0.55;
        [liftL, liftR] = [0.45, 0.35];
        [outL, outR] = [0.5, 0.4];
        vane = 0.15 * sin(t * 14);
        p.rate = 7;
        break;
      case FoeAct.chase:
        arm = 0.3;
        wound = 0.2;
        [liftL, liftR] = [0.2 + 0.12 * max(0, sin(t * 9)), 0.1 + 0.12 * max(0, sin(t * 9 + 2))];
        [outL, outR] = [0.35, 0.3];
        break;
      case FoeAct.search:
        turn = 1.5 * sin(t * 0.9);
        arm = 0.25;
        vane = 1.4 * sin(t * 1.4);
        [liftL, liftR] = [0.25, -0.1];
        outL = 0.5;
        p.rate = 4;
        break;
      case FoeAct.stagger: {
        const hit = Math.exp(-s.since * 1.6);
        nod = 0.3 * hit;
        roll = 0.16 * sin(s.since * 9) * hit;
        yoke = 1.1 * sin(s.since * 6) * hit;
        arm = 1.2 * hit;
        [liftL, liftR] = [-0.45, 0.4 * hit - 0.2];
        [outL, outR] = [0.6 * hit, -0.1];
        p.rate = 12;
        break;
      }
      case FoeAct.move:
        if (s.move === "throw") {
          if (s.stage === 0) {
            // Cranked back notch by notch, then held.
            const w = min(1, s.done / 0.85);
            const notch = Math.floor(w * 9) / 9;
            arm = 1.55 * notch;
            wound = notch;
            nod = 0.1 * notch;
            [liftL, liftR] = [-0.2 * w, -0.2 * w];
            p.rate = 16;
          } else if (s.stage === 1) {
            arm = -0.95;
            nod = -0.16;
            gone = 1;
            [liftL, liftR] = [0.35, 0.35];
            p.rate = 60;
          } else {
            const back = max(0, 1 - s.done * 1.4);
            arm = -0.95 * back + 0.35 * sin(s.done * 14) * (1 - s.done) * (1 - back);
            nod = -0.14 * back;
            roll = 0.04 * sin(s.done * 20) * (1 - s.done);
            gone = s.done < 0.85 ? 1 : 0;
            p.rate = 20;
          }
        } else if (s.stage === 0) {
          // The arms rise, unfold and draw round to one side.
          const w = min(1, s.done * 1.5);
          yoke = -1.3 * w * w * (3 - 2 * w);
          [liftL, liftR] = [0.55 * w, 0.55 * w];
          [outL, outR] = [w, w];
          fling = 0.5 * w;
          arm = 0.5 * w;
          p.rate = 9;
        } else if (s.stage === 1) {
          const e = s.done * s.done * (3 - 2 * s.done);
          yoke = -1.3 + (PI * 2 + 1.3) * e;
          [liftL, liftR] = [0.02, 0.02];
          [outL, outR] = [1.05, 1.05];
          fling = 1;
          p.rate = 40;
        } else {
          const back = 1 - s.done;
          yoke = 0.5 * sin(s.done * 9) * back;
          [liftL, liftR] = [-0.3 * back, -0.3 * back];
          [outL, outR] = [back * back, back * back * 0.8];
          fling = back * back;
          nod = -0.08 * back;
          p.rate = 6;
        }
        break;
    }

    p.turn("post", 0.3 * nod, 0, 0.3 * roll);
    p.turn("table", nod, turn, roll);
    p.spin("yoke", 0, yoke, 0);
    p.turn("arm", arm, 0, 0);
    p.move("ball", 0, -LONG * cos(LEAN) * gone, -LONG * sin(LEAN) * gone);
    p.spin("ratchet", wound * PI * 1.6 + arm * 0.3, 0, 0);
    p.spin("crank", -wound * PI * 5, 0, 0);
    p.turn("vane", 0, vane - turn, 0);
    p.turn("mast", 0.05 * nod, 0, roll * 0.5);
    for (const side of SIDES) {
      const n = side < 0 ? "L" : "R";
      const lift = side < 0 ? liftL : liftR;
      const open = side < 0 ? outL : outR;
      // The outer part hangs at rest and swings up level for the flail.
      p.turn(`clap${n}`, 0, 0, side * lift);
      p.turn(`fore${n}`, 0, 0, side * (open * 1.32 - lift * 0.3));
      p.turn(`board${n}`, 0, 0, side * (fling * 1.45 - open * 0.2));
    }
    p.move("magazine", 0, 0.008 * s.jolt * sin(t * 50), 0);
    if (s.jolt > 0) {
      p.turn("table", 0.2 * s.jolt, 0.1 * sin(t * 40) * s.jolt, 0);
      p.turn("mast", 0.1 * s.jolt, 0, 0.15 * sin(t * 33) * s.jolt);
    }
  },
};
