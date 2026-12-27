/** A wasp: hangs in the air by the blur of its wings, sting and legs below. */
import type { V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { eyes, tones } from "./eyes";
import { type Cut, limb, loft, smooth, spike } from "./shape";
import { type Breed, hideAll } from "./types";

/** Whether the abdomen is black here. */
const stripe = (z: number): boolean => {
  const t = (-z / 0.56) * 5.4;
  return z > -0.05 || t % 1 < 0.42 || t > 5.2;
};

export const wasp: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const yellow = stuff.plain({ baseColor: [0.95, 0.6, 0.03], roughness: 0.28, clearcoat: 0.6 });
  const black = stuff.plain({ baseColor: [0.018, 0.015, 0.014], roughness: 0.25, clearcoat: 0.6 });
  const fur = stuff.plain({ baseColor: [0.06, 0.04, 0.025], roughness: 0.95 });
  const leg = stuff.plain({ baseColor: [0.8, 0.42, 0.04], roughness: 0.35 });
  const blur = stuff.plain({ baseColor: [0.8, 0.78, 0.72], roughness: 0.4, opacity: 0.2 });
  const wing = stuff.plain({ baseColor: [0.75, 0.62, 0.42], roughness: 0.15, opacity: 0.42 });
  const vein = stuff.plain({ baseColor: [0.16, 0.08, 0.03], roughness: 0.5 });
  const tone = tones(kit);

  const body = new Model();
  ball(body.round(black), [0, 0, 0], [0.165, 0.175, 0.2], 20);
  // Yellow collar, shoulders and the two spots behind the wings.
  for (const side of [-1, 1]) {
    limb(
      body.round(yellow),
      [
        [side * 0.02, 0.135, 0.13],
        [side * 0.09, 0.105, 0.135],
        [side * 0.145, 0.03, 0.115],
        [side * 0.15, -0.05, 0.09],
      ],
      [0.01, 0.026, 0.026, 0.01],
    );
    ball(body.round(yellow), [side * 0.055, 0.13, -0.115], [0.04, 0.025, 0.03], 9);
    ball(body.round(yellow), [side * 0.15, 0.0, -0.03], [0.022, 0.045, 0.045], 9);
  }
  for (let i = 0; i < 90; i++) {
    const [a, b] = [i * 2.4, 0.15 + (i / 90) * 1.3];
    const d: V3 = [Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)];
    const at: V3 = [d[0] * 0.16, d[1] * 0.17, d[2] * 0.195];
    spike(body.flat(fur), at, [at[0] * 1.3, at[1] * 1.28 - 0.01, at[2] * 1.25 - 0.02], 0.007);
  }
  // The blur of the wings: fans on both sides, thin at the rims.
  for (const side of [-1, 1]) {
    const fan = (long: number, low: number, high: number, z: number): V3[][] =>
      Array.from({ length: 9 }, (_row, j) => {
        const a = low + ((high - low) * j) / 8;
        return Array.from({ length: 9 }, (_, k): V3 => {
          const t = k / 8;
          const l = long * t * (1 - 0.1 * ((j - 4) / 4) ** 2);
          return [
            side * (0.07 + Math.cos(a) * l),
            0.13 + Math.sin(a) * l,
            z - 0.32 * t * t - 0.1 * t,
          ];
        });
      });
    body.round(blur).grid(fan(0.72, -0.35, 1.05, 0.02));
    body.round(blur).grid(fan(0.6, -0.1, 0.8, -0.04));
  }
  const bodies = kit.mover(body, count);

  const head = new Model();
  ball(head.round(yellow), [0, -0.012, 0.02], [0.135, 0.15, 0.1], 18);
  ball(head.round(black), [0, 0.065, -0.012], [0.142, 0.1, 0.1], 16);
  // A mask: the black mark on its brow and the jaws.
  spike(head.round(black), [0, 0.07, 0.112], [0, -0.045, 0.126], 0.03, 6);
  for (const side of [-1, 1]) {
    spike(head.round(vein), [side * 0.055, -0.11, 0.07], [side * 0.005, -0.165, 0.1], 0.034, 6);
    limb(
      head.round(black),
      [
        [side * 0.035, 0.09, 0.09],
        [side * 0.07, 0.19, 0.17],
        [side * 0.13, 0.25, 0.25],
        [side * 0.2, 0.22, 0.34],
        [side * 0.24, 0.14, 0.38],
      ],
      [0.014, 0.013, 0.017, 0.018, 0.012],
    );
  }
  eyes(head, tone, [0.098, 0.022, 0.058], 0.062, 0.092);
  const heads = kit.mover(head, count);

  // The abdomen's origin is the waist.
  const tail = new Model();
  const outline = smooth<Cut>(
    [
      [-0.62, 0, 0.004, 0.004],
      [-0.55, 0, 0.04, 0.04],
      [-0.44, 0, 0.105, 0.105],
      [-0.3, 0.004, 0.155, 0.16],
      [-0.18, 0.004, 0.165, 0.172],
      [-0.08, 0, 0.13, 0.135],
      [-0.02, 0, 0.05, 0.05],
      [0.06, 0, 0.026, 0.026],
    ],
    7,
  );
  loft((z) => tail.round(stripe(z) ? black : yellow), outline, 22);
  // Points of the black bands reach back over the yellow ones.
  for (let k = 0; k < 4; k++) {
    const z = -0.56 * ((k + 0.42) / 5.4) - 0.015;
    const r = [0.115, 0.165, 0.165, 0.13][k]!;
    for (const a of [-0.8, 0, 0.8])
      ball(
        tail.round(black),
        [Math.sin(a) * r * 0.985, Math.cos(a) * r, z],
        [0.024, 0.012, 0.036],
        8,
      );
  }
  spike(tail.round(vein), [0, 0, -0.6], [0, -0.03, -0.75], 0.016, 6);
  const tails = kit.mover(tail, count);

  const legs = [0, 1].map((set) => {
    const model = new Model();
    for (let k = 0; k < 3; k++)
      for (const side of [-1, 1]) {
        if ((k + (side > 0 ? 1 : 0)) % 2 !== set) continue;
        const l = 1 + k * 0.28;
        const path: V3[] = [
          [side * 0.06, -0.1, 0.09 - k * 0.08],
          [side * 0.16, -0.14, 0.13 - k * 0.13],
          [side * 0.17, -0.14 - 0.14 * l, 0.06 - k * 0.15],
          [side * 0.13, -0.14 - 0.25 * l, 0.03 - k * 0.19],
          [side * 0.15, -0.16 - 0.29 * l, 0.06 - k * 0.2],
        ];
        limb(model.round(black), path.slice(0, 2), [0.02, 0.024]);
        limb(model.round(leg), path.slice(1), [0.024, 0.016, 0.01, 0.005]);
      }
    return kit.mover(model, count);
  });

  const wings = [-1, 1].map((side) => {
    const model = new Model();
    const blade = (long: number, wide: number, back: number): void => {
      const row = (s: number): V3[] =>
        [0, 0.15, 0.4, 0.65, 0.85, 1].map((t, k): V3 => {
          const w = [0.02, 0.4, 0.75, 1, 0.9, 0.25][k]! * wide;
          return [side * long * t, 0, -back * t - 0.02 + (s - 0.35) * w];
        });
      model.flat(wing).grid([row(0), row(1)]);
      limb(model.round(vein), row(1), [0.012, 0.011, 0.009, 0.007, 0.005, 0.002], 5);
      limb(model.round(vein), row(0.5).slice(0, 5), [0.007, 0.006, 0.005, 0.004, 0.002], 4);
    };
    blade(0.74, 0.2, 0.42);
    blade(0.52, 0.16, 0.52);
    return kit.mover(model, count, false);
  });

  const parts = [bodies, heads, tails, ...legs, ...wings].map((s) => [s, 1] as const);
  return {
    hide: (i) => hideAll(kit, parts, i),
    pose(i, a) {
      const buzz = 0.008 * Math.sin(a.time * 61 + a.seed);
      const lean = a.spin ? a.spin : -0.22 + 0.06 * Math.sin(a.time * 2.7 + a.seed);
      rig.at(a.x, a.y + 0.42 + buzz, a.z, a.yaw, lean, 0.07 * Math.sin(a.time * 1.9 + a.seed));
      rig.part(bodies + i, 0, 0, 0.08);
      // It keeps its eyes on the kettle, as far as its neck goes.
      const nod = a.gone ? 0 : Math.max(-0.35, Math.min(0.5, -a.ky * 0.09));
      rig.part(heads + i, 0, 0.02, 0.33, 0.12 * Math.sin(a.time * 3.1 + a.seed), nod + 0.15);
      rig.part(tails + i, 0, -0.02, -0.13, 0, -0.42 + 0.1 * Math.sin(a.time * 5.3 + a.seed));
      legs.forEach((slot, set) => {
        const t = a.time * (a.gone ? 30 : 4.2) + set * 1.7 + a.seed;
        rig.part(slot + i, 0, 0, 0.08, 0.04 * Math.sin(t), 0.12 + 0.12 * Math.sin(t));
      });
      wings.forEach((slot, k) => {
        const beat = a.gone ? 0.9 * Math.sin(a.time * 25) : 0.35 + 0.72 * Math.sin(a.time * 143);
        rig.part(slot + i, k ? 0.07 : -0.07, 0.13, 0.1, 0, 0, k ? beat : -beat);
      });
    },
  };
};
