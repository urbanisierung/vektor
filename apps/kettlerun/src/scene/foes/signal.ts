/**
 * A signal beside the line that reaches over the roofs: a mast of lattice behind the train, an arm, and on it a lamp as red as
 * a warning can be. It has seen every train of the last hundred years and never moved aside for one.
 */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { train } from "../../core/levels/train";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { limb } from "./shape";
import { type Breed, hideAll } from "./types";

/** Where the mast stands: behind our train, before the other track. */
const BACK = -4.5;
/** Height of the arm's hinge over the lowest point of what hangs on it. */
const ARM = 2.5;
/** Units a second, as in the rules: it goes on when its time is over, with its arm drawn up. */
const SPEED = 11;
const TAU = Math.PI * 2;

/** Half the mast's width at a height. */
const leg = (y: number): number => 0.24 - y * 0.016;
/** The rim of the lamp. */
const ring = (z: number, r: number): V3[] =>
  Array.from({ length: 28 }, (_, k): V3 => {
    const a = (k / 28) * TAU;
    return [Math.cos(a) * r, 0.72 + Math.sin(a) * r, z];
  });

export const signal: Breed = (kit, rig, count) => {
  const { stuff, engine } = kit;
  const ends = train.foes.filter((f) => f.kind === "signal").map((f) => f.x);
  const iron = stuff.of("metal", 0x3a3c42, { metallic: 0.5, roughness: 0.8, tiling: 0.7 });
  const red = stuff.of("enamel", 0xd42a1c, { clearcoat: 0.6, emissive: [0.05, 0.004, 0.003] });
  const cream = stuff.of("enamel", 0xf4e7c8, { clearcoat: 0.6, emissive: [0.03, 0.026, 0.02] });
  const black = stuff.of("enamel", 0x17181c, { clearcoat: 0.5 });
  const brass = stuff.plain({ baseColor: [0.83, 0.57, 0.24], roughness: 0.24, metallic: 1 });
  const dark = stuff.plain({ baseColor: [0.012, 0.011, 0.014], roughness: 0.1, clearcoat: 1 });

  // The mast: four legs with lattice, a ladder, a finial. Its origin is the hinge.
  const mast = new Model();
  const low = -18;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      limb(
        mast.round(iron),
        [
          [sx * leg(low), low, sz * leg(low)],
          [sx * leg(1.6), 1.6, sz * leg(1.6)],
        ],
        () => 0.06,
        5,
      );
  for (let y = low; y < 1.2; y += 0.95) {
    const [a, b] = [leg(y), leg(y + 0.95)];
    for (const sz of [-1, 1])
      for (const s of [-1, 1])
        limb(
          mast.round(iron),
          [
            [s * a, y, sz * a],
            [-s * b, y + 0.95, sz * b],
          ],
          () => 0.03,
          4,
        );
  }
  mast.round(brass).lathe(
    [
      [1.55, 0.36],
      [1.66, 0.36],
      [1.7, 0.16],
      [1.86, 0.2],
      [2.02, 0.17],
      [2.16, 0.07],
      [2.6, 0],
    ],
    16,
    [0, 0, 0],
    "y",
  );
  const masts = kit.mover(mast, count);

  // The arm comes forward over the train and drops to the lamp. It swings up around its hinge.
  const arm = new Model();
  const reach = -BACK;
  for (const y of [0.16, -0.16])
    limb(
      arm.round(iron),
      [
        [0, y, -0.4],
        [0, y, reach + 0.25],
      ],
      () => 0.07,
      7,
    );
  for (let i = 0; i < 7; i++) {
    const z = -0.2 + i * 0.66;
    limb(
      arm.round(iron),
      [
        [0, -0.16, z],
        [0, 0.16, z + 0.33],
        [0, -0.16, z + 0.66],
      ],
      () => 0.035,
      5,
    );
  }
  arm.flat(black).box([0, 0, -0.75], [0.26, 0.32, 0.32], 0.05);
  // Straps down to the lamp, a board with stripes above it.
  for (const z of [reach - 0.3, reach + 0.3])
    limb(
      arm.round(iron),
      [
        [0, 0, z],
        [0, 1.38 - ARM, z],
      ],
      () => 0.05,
      6,
    );
  for (let k = 0; k < 6; k++) {
    // A blade of red and white as on every signal, seen from the side.
    const [a, b] = [-1.05 + k * 0.35, -1.05 + (k + 1) * 0.35];
    arm
      .flat(k % 2 ? cream : red)
      .box([(a + b) / 2, 1.75 - ARM, reach], [(b - a) / 2, 0.17, 0.05], 0.012);
  }
  const arms = kit.mover(arm, count);

  // The lamp fills what hurts: 0.8 wide, 1.4 high. Its origin is its lowest point.
  const lamp = new Model();
  lamp.flat(black).box([0, 0.71, -0.06], [0.42, 0.64, 0.3], 0.1);
  lamp.flat(brass).box([0, 0.08, -0.04], [0.45, 0.08, 0.35], 0.04);
  lamp.flat(brass).box([0, 1.33, -0.04], [0.45, 0.07, 0.35], 0.04);
  lamp
    .round(brass)
    .grid(
      [ring(0.2, 0.42), ring(0.36, 0.41), ring(0.4, 0.38), ring(0.38, 0.34), ring(0.26, 0.33)],
      true,
    );
  // Lids of iron over the glass: it looks cross.
  for (const s of [-1, 1])
    limb(
      lamp.round(black),
      [
        [s * 0.44, 1.18, 0.34],
        [s * 0.2, 1.08, 0.43],
        [0, 0.99, 0.45],
      ],
      [0.06, 0.09, 0.075],
      8,
    );
  const lampsAt = kit.mover(lamp, count);
  const glass = new Model();
  ball(glass.round(stuff.glow(24, 1.2, 0.4)), [0, 0, 0], [0.33, 0.33, 0.13], 20);
  const panes = kit.mover(glass, count, false);
  const pupil = new Model();
  ball(pupil.round(dark), [0, 0, 0], [0.11, 0.13, 0.04], 14);
  ball(pupil.round(stuff.glow(5, 4.4, 4)), [0.04, 0.045, 0.034], [0.03, 0.03, 0.012], 8);
  const pupils = kit.mover(pupil, count, false);
  const lights = Array.from(
    { length: count },
    () =>
      addLight(engine.lights, {
        kind: LightKind.point,
        position: [0, -90, 0],
        direction: [0, 1, 0],
        color: [0, 0, 0],
        range: 15,
      }) * LIGHT_FLOATS,
  );
  const parts = [masts, arms, lampsAt, panes, pupils].map((s) => [s, 1] as const);
  const { data } = engine.lights;
  const { position } = engine.camera;
  /** Of each: where it was last, how high, how far its arm is up, and the clock then. */
  const last = new Float64Array(count).fill(Number.NaN);
  const high = new Float32Array(count);
  const up = new Float32Array(count);
  let step = 1 / 60;

  const draw = (i: number, x: number, y: number, time: number, kx: number, ky: number): void => {
    const lift = up[i]!;
    const nod = 0.02 * Math.sin(time * 9) - lift * 1.15;
    kit.put(masts + i, x, y + ARM, BACK);
    kit.put(arms + i, x, y + ARM, BACK, 0, nod);
    const [c, s] = [Math.cos(nod), Math.sin(nod)];
    // What hangs at the end of the arm goes where the arm takes it: z ahead, y down by `ARM`.
    const [ly, lz] = [-ARM * c - reach * s, -ARM * s + reach * c];
    rig.at(x, y + ARM + ly, BACK + lz, 0, nod);
    rig.part(lampsAt + i);
    const blink = 0.5 + 0.5 * Math.sin(time * 15);
    const size = 0.9 + 0.12 * blink;
    rig.part(panes + i, 0, 0.72, 0.28, 0, 0, 0, size, size, 1);
    const far = Math.hypot(kx, ky) || 1;
    rig.part(pupils + i, (kx / far) * 0.12, 0.72 + (ky / far) * 0.07, 0.41);
    const o = lights[i]!;
    data[o] = x;
    data[o + 1] = y + ARM + ly + 0.7;
    data[o + 2] = BACK + lz + 1.1;
    const k = 10 + 13 * blink;
    data[o + 4] = k;
    data[o + 5] = k * 0.05;
    data[o + 6] = k * 0.02;
  };
  let clock = 0;
  return {
    hide(i) {
      const x = last[i]!;
      // Its time over the roofs is up: the arm goes up, the mast stays behind like all the land.
      if (x === x && x < ends[i]! + 1 && Math.abs(x - position[0]!) < 40) {
        last[i] = x - SPEED * step;
        up[i] = Math.min(1, up[i]! + step * 4);
        clock += step;
        draw(i, last[i]!, high[i]!, clock, -4, 0);
        return;
      }
      last[i] = Number.NaN;
      hideAll(kit, parts, i);
      const o = lights[i]!;
      data[o + 4] = data[o + 5] = data[o + 6] = 0;
    },
    pose(i, a) {
      if (a.dt > 0) step = a.dt;
      clock = a.time;
      last[i] = a.x;
      high[i] = a.y;
      up[i] = 0;
      draw(i, a.x, a.y, a.time, a.kx, a.ky);
    },
  };
};
