/** A hairy caterpillar in the colours that say no: orange and black, stiff bristles all around. */
import type { V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { eyes, tones } from "./eyes";
import { limb, spike } from "./shape";
import { type Breed, hideAll } from "./types";

const RINGS = 9;
const STEP = 0.148;
/** Radius of each ring, from behind the head to the tail. */
const THICK = [0.17, 0.195, 0.205, 0.21, 0.21, 0.205, 0.195, 0.175, 0.13];
const MIDDLE = 0.27;

export const bristle: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const orange = stuff.of("clay", 0xe8641c, { roughness: 0.62, tiling: 1.6 });
  const black = stuff.plain({ baseColor: [0.016, 0.014, 0.018], roughness: 0.42 });
  const wart = stuff.plain({ baseColor: [0.82, 0.16, 0.03], roughness: 0.35, clearcoat: 0.5 });
  const hair = stuff.plain({ baseColor: [0.02, 0.016, 0.016], roughness: 0.38 });
  const flame = stuff.plain({ baseColor: [0.95, 0.3, 0.04], roughness: 0.5 });
  const pale = stuff.plain({ baseColor: [0.85, 0.72, 0.42], roughness: 0.5 });
  const face = stuff.plain({ baseColor: [0.05, 0.022, 0.02], roughness: 0.16, clearcoat: 1 });
  const amber = stuff.plain({ baseColor: [0.95, 0.5, 0.05], roughness: 0.2, clearcoat: 1 });
  const tone = tones(kit);
  const luck = random(77);

  /** Bristles on a wart, spread about its own direction. */
  const tuft = (model: Model, at: V3, out: V3, n: number, long: number): void => {
    ball(model.round(wart), at, [0.042, 0.038, 0.042], 8);
    for (let i = 0; i < n; i++) {
      const l = long * (0.7 + 0.45 * luck());
      const to: V3 = [
        at[0] + (out[0] + (luck() - 0.5) * 0.85) * l,
        Math.max(0.02 - MIDDLE, at[1] + (out[1] + (luck() - 0.5) * 0.7) * l),
        at[2] + (out[2] + (luck() - 0.5) * 0.95) * l,
      ];
      const colour = i % 4 === 0 ? flame : i % 7 === 3 ? pale : hair;
      spike(model.flat(colour), at, to, 0.0125);
    }
  };
  const rings = THICK.map((r, i) => {
    const model = new Model();
    ball(model.round(black), [0, 0, 0], [r, r * 0.98, STEP * 0.78], 20);
    // A band of orange with a dark line down the back.
    for (const side of [-1, 1])
      ball(
        model.round(orange),
        [side * r * 0.16, 0.004, 0.012],
        [r * 0.88, r * 0.99, STEP * 0.52],
        18,
      );
    for (const a of [-1.75, -1.05, -0.36, 0.36, 1.05, 1.75]) {
      const out: V3 = [Math.sin(a), Math.cos(a), i === RINGS - 1 ? -0.5 : 0];
      const low = Math.abs(a) > 1.5;
      tuft(
        model,
        [out[0] * r * 0.98, out[1] * r * 0.98, 0.015],
        out,
        low ? 7 : 12,
        low ? 0.2 : 0.3,
      );
    }
    if (i % 2 === 1 || i < 3)
      for (const side of [-1, 1])
        limb(
          model.round(i < 3 ? face : orange),
          [
            [side * r * 0.5, -r * 0.7, 0],
            [side * r * 0.62, -r * 1.05, 0.01],
            [side * r * 0.62, -MIDDLE + 0.01, 0.02],
          ],
          i < 3 ? [0.04, 0.03, 0.012] : [0.06, 0.055, 0.065],
          8,
        );
    return kit.mover(model, count);
  });

  const front = new Model();
  for (const side of [-1, 1])
    ball(front.round(face), [side * 0.065, 0.01, 0], [0.135, 0.17, 0.14], 18);
  for (const side of [-1, 1]) {
    ball(front.round(amber), [side * 0.105, 0.035, 0.098], [0.062, 0.07, 0.05], 14);
    // Lids that frown.
    ball(
      front.round(face),
      [side * 0.105, 0.098, 0.112],
      [0.078, 0.028, 0.055],
      12,
      1,
      ([x, y, z]) => [x, y + x * side * 0.55, z],
    );
    spike(front.round(wart), [side * 0.03, -0.1, 0.11], [side * 0.008, -0.17, 0.17], 0.028, 6);
    limb(
      front.round(wart),
      [
        [side * 0.07, -0.05, 0.12],
        [side * 0.1, -0.05, 0.18],
        [side * 0.12, -0.03, 0.22],
      ],
      [0.016, 0.014, 0.004],
      6,
    );
    tuft(front, [side * 0.09, 0.145, -0.02], [side * 0.35, 0.75, 0.75], 11, 0.27);
  }
  eyes(front, tone, [0.112, 0.03, 0.128], 0.03, 0.045);
  const heads = kit.mover(front, count);

  const parts = [...rings, heads].map((s) => [s, 1] as const);
  return {
    hide: (i) => hideAll(kit, parts, i),
    pose(i, a) {
      rig.at(a.x, a.y + (a.spin ? 0.3 : 0), a.z, a.yaw, a.spin, 0);
      const drop = a.spin ? 0.3 : 0;
      const walk = a.gone ? a.time * 9 : a.x * a.way * 5.2 + a.seed;
      for (let k = 0; k < RINGS; k++) {
        const t = walk + (k - 1) * 0.86;
        const heave = Math.max(0, Math.sin(t)) ** 1.5 * 0.085;
        // Rings draw together where the back is up.
        const z = 0.44 - k * STEP + Math.cos(t) * 0.022;
        const sway = Math.sin(t * 0.5 + 1) * 0.02;
        rig.part(rings[k]! + i, sway, MIDDLE + heave - drop, z, 0, -Math.cos(t) * 0.22, 0);
      }
      const t = walk - 1.7;
      rig.part(
        heads + i,
        0,
        MIDDLE + 0.045 + Math.max(0, Math.sin(t)) * 0.05 - drop,
        0.575 + Math.cos(t) * 0.02,
        0.16 * Math.sin(a.time * 1.3 + a.seed),
        0.1 * Math.sin(a.time * 2.1 + a.seed),
      );
    },
  };
};
