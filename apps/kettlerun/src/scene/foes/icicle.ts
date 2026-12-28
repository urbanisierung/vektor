/** An icicle with a cold temper: hangs and squints, trembles, falls, breaks, grows again. */
import type { V3 } from "@vektor/shell";
import { FOES, ICICLE } from "../../core/world";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { dice, smooth } from "../../look/noise";
import { tones } from "./eyes";
import { limb } from "./shape";
import { type Breed, hideAll } from "./types";

/** From the tip to where it grew on. */
const LONG = FOES.icicle[1];
const WIDE = 0.3;
const SPLINTERS = 7;
const TAU = Math.PI * 2;

const thick = (t: number): number =>
  WIDE * ((1 - t) ** 0.8 * 0.94 + 0.02) * (1 + 0.07 * Math.sin(t * 23) * (1 - t)) +
  (t < 0.06 ? 0.1 : 0);
const skin = (from: number, to: number, out: number, sides = 22): V3[][] =>
  Array.from({ length: 19 }, (_, j) =>
    Array.from({ length: sides }, (__, k): V3 => {
      const t = to + (from - to) * (j / 18);
      const a = (k / sides) * TAU;
      const r =
        (thick(t) + out) * (1 + 0.075 * Math.cos(a * 5 + t * 2) + 0.04 * Math.cos(a * 8 - t * 4));
      return [Math.sin(a) * r + 0.03 * Math.sin(t * 5), -t * LONG, Math.cos(a) * r];
    }),
  );

export const icicle: Breed = (kit, rig, count) => {
  const { stuff, engine } = kit;
  const clear = stuff.plain({
    baseColor: [0.36, 0.68, 0.88],
    roughness: 0.05,
    clearcoat: 1,
    emissive: [0.03, 0.12, 0.2],
  });
  const milk = stuff.plain({
    baseColor: [0.86, 0.94, 1],
    roughness: 0.4,
    emissive: [0.05, 0.08, 0.12],
  });
  const brow = stuff.plain({ baseColor: [0.75, 0.86, 0.95], roughness: 0.75 });
  const white = stuff.plain({
    baseColor: [0.9, 0.95, 1],
    roughness: 0.2,
    clearcoat: 1,
    emissive: [0.1, 0.13, 0.17],
  });
  const tone = tones(kit);

  // Its root at the origin. Grown in rings, thick above, with ribs where water ran down.
  const body = new Model();
  body.round(clear).grid(skin(0, 1, 0), true);
  ball(body.round(milk), [0, 0.02, 0], [0.42, 0.13, 0.4], 18, 0.9);
  // White threads that run through it, seen where they come to the surface.
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    limb(
      body.round(milk),
      Array.from({ length: 7 }, (_, k): V3 => {
        const t = 0.05 + (0.62 + 0.05 * (i % 3)) * (k / 6);
        const r = thick(t) * 1.03;
        const b = a + 0.14 * Math.sin(k * 1.7 + i);
        return [Math.sin(b) * r + 0.03 * Math.sin(t * 5), -t * LONG, Math.cos(b) * r];
      }),
      (t) => 0.017 * (1 - t) + 0.003,
      5,
    );
  }
  // Small brothers at its root.
  for (const [x, z, h, r] of [
    [-0.33, 0.06, 0.42, 0.085],
    [0.31, 0.12, 0.3, 0.075],
    [0.2, -0.2, 0.5, 0.09],
  ] as const)
    body.round(clear).lathe(
      [
        [-h, 0],
        [-h * 0.5, r * 0.55],
        [0, r],
      ],
      8,
      [x, 0, z],
      "y",
    );
  limb(
    body.round(tone.black),
    [
      [-0.075, -0.585, 0.2],
      [0, -0.555, 0.222],
      [0.075, -0.585, 0.2],
    ],
    [0.008, 0.015, 0.008],
    6,
  );
  const bodies = kit.mover(body, count);

  const eye = new Model();
  ball(eye.round(white), [0, 0, 0], [0.095, 0.1, 0.07], 16);
  const eyes = kit.mover(eye, count * 2);
  const pupil = new Model();
  ball(pupil.round(tone.black), [0, 0, 0], [0.045, 0.052, 0.03], 12);
  ball(pupil.round(tone.shine), [0.015, 0.02, 0.024], [0.012, 0.013, 0.009], 6);
  const pupils = kit.mover(pupil, count * 2);
  const lid = new Model();
  limb(
    lid.round(brow),
    [
      [-0.125, -0.012, 0],
      [0, 0.012, 0.03],
      [0.125, 0, 0],
    ],
    [0.018, 0.042, 0.02],
    8,
  );
  const brows = kit.mover(lid, count * 2);

  const splinter = new Model();
  splinter.flat(clear).prism(
    [
      [-0.07, -0.13],
      [0.075, -0.07],
      [0.04, 0.17],
      [-0.03, 0.2],
    ],
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    0.045,
  );
  const splinters = kit.mover(splinter, count * SPLINTERS);
  const luck = dice(77);
  const throws = Float32Array.from({ length: SPLINTERS * 5 }, () => luck());

  const root = new Float32Array(count).fill(NaN);
  const before = new Uint8Array(count);
  const parts = [
    [bodies, 1],
    [eyes, 2],
    [pupils, 2],
    [brows, 2],
    [splinters, SPLINTERS],
  ] as const;
  const face = (i: number, a: { kx: number; ky: number }, wild: number, shut: number): void => {
    rig.on(bodies + i);
    const far = Math.hypot(a.kx, a.ky) || 1;
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1;
      const n = i * 2 + k;
      rig.part(
        eyes + n,
        s * 0.108,
        -0.36,
        0.232,
        s * 0.3,
        0,
        0,
        1,
        Math.max(0.12, (1 + 0.22 * wild) * (1 - shut)),
        1,
      );
      rig.part(
        pupils + n,
        s * 0.112 + (a.kx / far) * 0.04,
        -0.36 + (a.ky / far) * 0.04,
        0.29,
        s * 0.2,
        0,
        0,
        1 - 0.25 * wild,
        Math.max(0.1, (1 - 0.25 * wild) * (1 - shut)),
        1,
      );
      rig.part(
        brows + n,
        s * 0.115,
        -0.245 + 0.03 * wild,
        0.262,
        s * 0.3,
        0,
        s * (0.42 - 0.12 * wild),
      );
    }
  };
  return {
    hide(i) {
      hideAll(kit, parts, i);
      before[i] = 0;
    },
    pose(i, a) {
      const broken = a.mood === 8 && !a.gone;
      if (a.mood === 0 || Number.isNaN(root[i]!)) root[i] = a.y + LONG;
      for (let k = 0; k < SPLINTERS; k++) {
        const slot = splinters + i * SPLINTERS + k;
        const t = a.since / 60;
        if (!broken || t > 1.1) {
          kit.hide(slot);
          continue;
        }
        const o = k * 5;
        const c = (k / SPLINTERS) * TAU;
        const high = t * (2.6 + 4 * throws[o]!) - 11 * t * t;
        const lies = high < 0.04;
        kit.put(
          slot,
          a.x + Math.sin(c) * (1 + 2.6 * throws[o + 1]!) * Math.min(t, 0.45),
          a.y + Math.max(0.04, high),
          Math.cos(c) * 1.5 * Math.min(t, 0.45),
          c,
          lies ? 1.5 : t * 12 * throws[o + 2]!,
          lies ? 0 : t * 9 * throws[o + 3]!,
          (0.7 + 0.8 * throws[o + 4]!) * Math.min(1, (1.1 - t) * 4),
        );
      }
      if (broken) {
        if (before[i] !== 8 && a.dt > 0)
          for (let k = 0; k < 9; k++)
            engine.effects.emit(
              k % 3 ? 2 : 0,
              a.x,
              a.y + 0.15,
              0,
              Math.sin(k * 2.4) * 3,
              2.4 + (k % 4),
              Math.cos(k * 2.4) * 2,
              1.4,
            );
        before[i] = 8;
        // A bud of ice first, then it draws out.
        const g = smooth(0.42, 1, a.since / ICICLE[1]);
        if (g <= 0.01) {
          for (const [first, each] of parts.slice(0, 4))
            for (let k = 0; k < each; k++) kit.hide(first + i * each + k);
          return;
        }
        rig.at(a.x, root[i]!, 0, 0, 0, 0, 0.35 + 0.65 * g, g, 0.35 + 0.65 * g);
        rig.part(bodies + i);
        face(i, a, 0, 1 - smooth(0.8, 1, g));
        return;
      }
      before[i] = a.mood;
      if (a.gone) {
        rig.at(a.x, a.y + LONG * 0.5, a.z, 0, 0, a.spin);
        rig.part(bodies + i, 0, LONG * 0.5, 0);
        face(i, a, 1, 0);
        return;
      }
      const falls = a.mood === 2;
      const shake = a.mood === 1 ? Math.min(1, a.since / 6) : 0;
      const [q, w] = [
        shake * 0.035 * Math.sin(a.time * 83 + i),
        shake * 0.07 * Math.sin(a.time * 71),
      ];
      if (shake > 0 && a.dt > 0) {
        engine.effects.emit(2, a.x - 0.2, root[i]! - 0.1, 0.2, -0.6, 0.3, 0.3, 16 * a.dt);
        engine.effects.emit(0, a.x + 0.1, root[i]!, 0.2, 0.3, -0.6, 0.2, 10 * a.dt);
      }
      rig.at(
        a.x + q,
        a.y + LONG,
        0,
        0.1 * Math.sin(a.time * 0.7 + a.seed),
        0,
        w,
        falls ? 0.94 : 1,
        1,
        falls ? 0.94 : 1,
      );
      rig.part(bodies + i);
      const blink = Math.sin(a.time * 0.8 + a.seed) > 0.988 ? 0.9 : 0;
      face(i, a, falls || shake ? 1 : 0, falls || shake ? 0 : blink + 0.22);
    },
  };
};
