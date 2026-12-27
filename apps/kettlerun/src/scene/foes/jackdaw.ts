/** A jackdaw: sits and squints at the kettle, bows with half open wings, glides across. */
import { Mesher, type V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { tones } from "./eyes";
import { blade, type Cut, limb, loft, smooth, spike } from "./shape";
import { type Breed, hideAll } from "./types";

/** Body feathers: short and round. */
const DOWN = [0.5, 1, 0.85, 0.1];
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export const jackdaw: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const black = stuff.plain({ baseColor: [0.018, 0.018, 0.023], roughness: 0.42, clearcoat: 0.25 });
  const sheen = stuff.plain({ baseColor: [0.03, 0.034, 0.055], roughness: 0.34, clearcoat: 0.4 });
  const soot = stuff.plain({ baseColor: [0.045, 0.045, 0.054], roughness: 0.75 });
  const grey = stuff.plain({ baseColor: [0.36, 0.36, 0.39], roughness: 0.8 });
  const ash = stuff.plain({ baseColor: [0.4, 0.4, 0.42], roughness: 0.8 });
  const horn = stuff.plain({ baseColor: [0.03, 0.03, 0.034], roughness: 0.28, clearcoat: 0.5 });
  const iris = stuff.plain({
    baseColor: [0.82, 0.9, 0.95],
    roughness: 0.15,
    clearcoat: 1,
    emissive: [0.12, 0.14, 0.16],
  });
  const tone = tones(kit);
  const luck = random(31);

  // The body as it flies: its middle at the origin.
  const body = new Model();
  const cuts = smooth<Cut>(
    [
      [-0.46, 0.05, 0.03, 0.02],
      [-0.36, 0.04, 0.1, 0.07],
      [-0.18, 0, 0.19, 0.17],
      [0.03, -0.02, 0.235, 0.225],
      [0.2, -0.005, 0.215, 0.215],
      [0.33, 0.04, 0.15, 0.155],
      [0.42, 0.08, 0.1, 0.1],
    ],
    5,
  );
  loft(() => body.round(soot), cuts, 22);
  for (let i = 0; i < 150; i++) {
    const c = cuts[Math.floor(luck() * (cuts.length - 6)) + 4]!;
    const a = luck() * Math.PI * 2;
    const [x, y] = [Math.cos(a), Math.sin(a)];
    const from: V3 = [x * c[2] * 0.99, c[1] + y * c[3] * 0.99, c[0]];
    const to: V3 = [from[0] * 1.02, from[1] * 1.0 + y * 0.004, c[0] - 0.13];
    const chest = c[0] > 0.24;
    blade(body.round(chest ? grey : y < -0.2 ? soot : black), from, to, [x, y, 0.25], 0.045, DOWN);
  }
  const bodies = kit.mover(body, count);

  // Wings laid on the flanks: long feathers one over the other.
  const laid = new Model();
  for (const side of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const t = k / 6;
      blade(
        laid.round(k % 2 ? black : sheen),
        [side * (0.215 + 0.02 * t), 0.13 - 0.17 * t, 0.16 - 0.1 * t],
        [side * (0.07 + 0.05 * t), 0.09 - 0.1 * t, -0.74 + 0.26 * t],
        [side, 0.45, 0.12],
        0.062,
      );
    }
    for (let k = 0; k < 12; k++) {
      const [u, v] = [(k % 4) / 3, Math.floor(k / 4)];
      blade(
        laid.round(v % 2 ? black : sheen),
        [side * (0.238 - v * 0.006), 0.13 - 0.19 * u, 0.24 - v * 0.09],
        [side * (0.235 - v * 0.012), 0.1 - 0.18 * u, 0.05 - v * 0.1],
        [side, 0.35, 0.1],
        0.05,
        DOWN,
      );
    }
  }
  const folded = kit.mover(laid, count);

  const fan = new Model();
  for (let k = 0; k < 9; k++) {
    const t = k / 4 - 1;
    blade(
      fan.round(k % 2 ? black : sheen),
      [t * 0.035, 0.012 - Math.abs(t) * 0.012, 0],
      [t * 0.17, -0.02 - Math.abs(t) * 0.012, -0.5 + 0.04 * Math.abs(t)],
      [0, 1, 0],
      0.036,
      [0.6, 0.9, 1, 1.05, 1, 0.75, 0.2],
    );
  }
  const tails = kit.mover(fan, count);

  // The head's origin is where the neck begins; the grey shawl hides the joint.
  const head = new Model();
  ball(head.round(grey), [0, 0.0, -0.035], [0.165, 0.19, 0.17], 20);
  ball(head.round(black), [0, 0.075, 0.045], [0.145, 0.135, 0.155], 20);
  ball(head.round(black), [0, -0.02, 0.085], [0.11, 0.11, 0.11], 14);
  for (let i = 0; i < 90; i++) {
    const a = (0.75 + luck() * 1.25) * Math.PI - Math.PI * 1.375 + Math.PI;
    const h = luck();
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    const from: V3 = [sx * 0.158, 0.11 - h * 0.2, -0.035 + cz * 0.163];
    const to: V3 = [sx * (0.17 + 0.05 * h), from[1] - 0.12, -0.04 + cz * (0.175 + 0.05 * h)];
    blade(head.round(i % 3 ? ash : grey), from, to, [sx, 0.3, cz], 0.026, DOWN);
  }
  // Beak: short, stout, a little hooked; bristles over its root.
  const beak = smooth<Cut>(
    [
      [0.16, 0.055, 0.05, 0.05],
      [0.23, 0.052, 0.04, 0.042],
      [0.31, 0.038, 0.024, 0.027],
      [0.37, 0.016, 0.004, 0.005],
    ],
    4,
  );
  loft(() => head.round(horn), beak, 12);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++)
      spike(
        head.round(black),
        [side * (0.02 + k * 0.014), 0.1 - k * 0.014, 0.15],
        [side * (0.015 + k * 0.013), 0.088 - k * 0.016, 0.26],
        0.013,
        4,
      );
    ball(head.round(iris), [side * 0.112, 0.09, 0.122], [0.036, 0.04, 0.04], 14);
    ball(head.round(tone.black), [side * 0.129, 0.092, 0.142], [0.021, 0.024, 0.024], 10);
    ball(head.round(tone.shine), [side * 0.139, 0.104, 0.162], [0.008, 0.008, 0.007], 6);
    limb(
      head.round(black),
      [
        [side * 0.085, 0.122, 0.172],
        [side * 0.125, 0.136, 0.135],
        [side * 0.143, 0.122, 0.09],
      ],
      [0.008, 0.016, 0.008],
      6,
    );
  }
  const heads = kit.mover(head, count);

  // Wings that fly: the arm with its row of feathers, and the hand with its fingers.
  const wing = (part: "arm" | "hand", side: number): number => {
    const model = new Model();
    const parts = [black, sheen, soot] as const;
    const made = parts.map(() => new Mesher());
    if (part === "arm") {
      limb(
        made[0]!,
        [
          [-0.05, 0, 0.02],
          [0.2, 0.02, 0.09],
          [0.42, 0.01, 0.1],
          [0.56, 0, 0.06],
        ],
        [0.06, 0.05, 0.036, 0.028],
        9,
      );
      for (let k = 0; k < 9; k++) {
        const x = 0.01 + k * 0.066;
        const lift = 0.004 * (k % 2);
        blade(
          made[k % 2]!,
          [x, lift, 0.05],
          [x + 0.03 + k * 0.012, -0.02 + lift, -0.42 + 0.012 * k],
          [0, 1, 0],
          0.05,
          undefined,
          0.03,
        );
        blade(made[2]!, [x, 0.024, 0.08], [x + 0.02, 0.012, -0.15], [0, 1, 0], 0.045, DOWN);
        blade(made[0]!, [x, 0.038, 0.11], [x + 0.01, 0.034, -0.01], [0, 1, 0], 0.045, DOWN);
      }
    } else {
      limb(
        made[0]!,
        [
          [-0.02, 0, 0.06],
          [0.13, 0, 0.055],
          [0.27, 0, 0.01],
        ],
        [0.03, 0.024, 0.01],
        7,
      );
      for (let k = 0; k < 9; k++) {
        const t = k / 8;
        const a = mix(1.42, 0.12, t);
        const long = mix(0.46, 0.78, Math.sin(t * Math.PI * 0.62));
        const root: V3 = [0.02 + 0.2 * t, 0.003 * k, 0.045 - 0.03 * t];
        blade(
          made[k % 2]!,
          root,
          [root[0] + Math.cos(a) * long, root[1], root[2] - Math.sin(a) * long],
          [0, 1, 0],
          0.043,
          [0.4, 0.95, 1, 0.9, 0.6, 0.42, 0.08],
          -0.05,
        );
        const short = 0.2;
        blade(
          made[2]!,
          [root[0], 0.026, root[2] + 0.02],
          [root[0] + Math.cos(a) * short, 0.022, root[2] - Math.sin(a) * short],
          [0, 1, 0],
          0.036,
          DOWN,
        );
      }
    }
    parts.forEach((p, i) => model.round(p).append(made[i]!, undefined, side < 0));
    return kit.mover(model, count);
  };
  const arms = [wing("arm", -1), wing("arm", 1)];
  const hands = [wing("hand", -1), wing("hand", 1)];

  const stand = new Model();
  for (const side of [-1, 1]) {
    ball(stand.round(soot), [side * 0.09, -0.02, 0.0], [0.065, 0.12, 0.075], 12);
    limb(
      stand.round(horn),
      [
        [side * 0.09, -0.1, 0],
        [side * 0.1, -0.2, -0.02],
        [side * 0.1, -0.3, 0.0],
      ],
      [0.022, 0.018, 0.02],
    );
    for (const a of [-0.45, 0, 0.45, Math.PI])
      limb(
        stand.round(horn),
        [
          [side * 0.1, -0.295, 0],
          [side * 0.1 + Math.sin(a) * 0.06, -0.285, Math.cos(a) * 0.06],
          [side * 0.1 + Math.sin(a) * 0.1, -0.33, Math.cos(a) * 0.1],
        ],
        [0.017, 0.015, 0.003],
        5,
      );
  }
  const legs = kit.mover(stand, count);

  const parts = [bodies, folded, tails, heads, legs, ...arms, ...hands].map((s) => [s, 1] as const);
  const open = new Float32Array(count);
  return {
    hide(i) {
      hideAll(kit, parts, i);
      open[i] = 0;
    },
    pose(i, a) {
      const wanted = a.gone || a.mood === 2 ? 1 : a.mood === 1 ? 0.62 : 0;
      open[i] = mix(open[i]!, wanted, 1 - Math.exp(-(wanted ? 13 : 7) * a.dt));
      const o = open[i]!;
      const bow = a.mood === 1 ? Math.min(1, a.since / 16) : 0;
      const tilt = a.mood === 2 ? Math.max(-0.6, Math.min(0.6, a.climb)) : 0;
      // Wing beats at the start and on the way up, in between it glides.
      const works = a.gone
        ? 1
        : a.mood === 2
          ? Math.max(0.12, Math.min(1, 0.45 + a.climb * 1.4))
          : 0;
      const beat = a.time * (a.gone ? 31 : 17) + a.seed;
      // It lies over to who looks on, or one would see its wings from the edge.
      const bank = a.way * 0.34 * (a.gone ? 0 : o) + 0.03 * Math.sin(beat) * works;
      rig.at(a.x, a.y + 0.46, a.z, a.yaw, a.spin ? a.spin : -tilt, bank);

      const idle = Math.sin(a.time * 1.7 + a.seed);
      const pitch = mix(-0.72 + 0.03 * idle, 0.02, Math.max(o, bow * 0.95)) + bow * 0.12;
      const heave = -works * 0.05 * Math.sin(beat);
      rig.part(bodies + i, 0, mix(0.02, 0, o) + heave, mix(-0.02, 0, o), 0, pitch);
      const nx = mix(0.12, 0.42, Math.max(o, bow));
      const ny = mix(0.31, 0.1, Math.max(o, bow)) + heave;
      // It looks at the kettle, first with one eye, then with the other.
      const down = a.gone ? 0 : Math.atan2(-a.ky, Math.max(1.2, Math.abs(a.kx)));
      const turn = Math.sin(a.time * 0.9 + a.seed) > 0 ? 1 : -1;
      const calm = 1 - Math.max(o, bow);
      rig.part(
        heads + i,
        0,
        ny,
        nx,
        calm * turn * 0.25,
        Math.max(-0.35, Math.min(0.6, down * mix(0.4, 0.7, calm))) + 0.05,
        calm * turn * 0.2,
      );
      rig.part(
        legs + i,
        0,
        mix(-0.13, -0.05, o),
        mix(0, -0.12, o),
        0,
        o * 1.5,
        0,
        1,
        mix(1, 0.55, o),
      );

      rig.on(bodies + i);
      rig.part(tails + i, 0, 0.055, -0.36, 0, mix(0.12, -0.05, o), 0, mix(0.55, 1.35, o), 1, 1);
      rig.part(folded + i, 0, 0, 0, 0, 0, 0, Math.max(0.001, 1 - o * 1.7));
      const grown = Math.max(0, Math.min(1, o * 2.2 - 0.15));
      for (let k = 0; k < 2; k++) {
        const side = k ? 1 : -1;
        if (grown === 0) {
          kit.hide(arms[k]! + i);
          kit.hide(hands[k]! + i);
          continue;
        }
        const up = mix(0.45, 0.16, o) + works * 0.62 * Math.sin(beat);
        const tip = mix(0.5, 0.1, o) + works * 0.7 * Math.sin(beat - 1.1);
        const back = mix(1.25, 0.05, Math.min(1, o * 1.15));
        rig.on(bodies + i);
        rig.part(arms[k]! + i, side * 0.13, 0.12, 0.12, side * back * 0.5, 0, side * up, grown);
        rig.on(arms[k]! + i);
        rig.part(hands[k]! + i, side * 0.55, 0, 0.02, side * back, 0, side * tip, 1);
      }
    },
  };
};
