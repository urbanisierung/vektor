/** A harbour crab: goes sideways and looks at us, holds up its claws, tucks everything in when it is hit. */
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { tones } from "./eyes";
import { limb, spike } from "./shape";
import { type Breed, hideAll } from "./types";

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Legs on each side. */
const LEGS = 4;
/** Height of the middle of the shell over the ground. */
const HIGH = 0.4;

export const crab: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const shell = stuff.of("clay", 0xe8542a, { tiling: 0.9, roughness: 0.42, clearcoat: 0.7 });
  const dark = stuff.of("clay", 0xa82a1a, { tiling: 0.9, roughness: 0.42, clearcoat: 0.7 });
  const cream = stuff.of("clay", 0xf4cfa0, { tiling: 0.9, roughness: 0.5, clearcoat: 0.4 });
  const tip = stuff.plain({ baseColor: [0.035, 0.016, 0.014], roughness: 0.25, clearcoat: 0.8 });
  const white = stuff.plain({ baseColor: [0.86, 0.83, 0.74], roughness: 0.3, clearcoat: 1 });
  const chalk = stuff.plain({ baseColor: [0.62, 0.58, 0.5], roughness: 0.8 });
  const tone = tones(kit);
  const luck = dice(12);

  // The shell: broad, arched, with a row of teeth along its front edge.
  const body = new Model();
  ball(body.round(shell), [0, 0.03, 0], [0.6, 0.27, 0.4], 36, 0.86, ([x, y, z]) => {
    const a = Math.atan2(x, z);
    const tooth = Math.max(0, Math.cos(a)) * 0.022 * Math.cos(a * 17);
    const bump = 0.012 * Math.sin(x * 19) * Math.sin(z * 17);
    const k = 1 + tooth * (Math.abs(y) < 0.12 ? 1.6 : 0.3);
    return [x * k, y > 0 ? y * (1 + 0.16 * Math.cos(x * 4)) + bump : y * 0.72, z * k];
  });
  ball(body.round(cream), [0, -0.07, 0.03], [0.5, 0.15, 0.36], 26, 0.86);
  // Lighter spots, and three barnacles that travel along.
  for (let i = 0; i < 16; i++) {
    const [a, q] = [luck(0, 6.28), luck(0.1, 0.72)];
    const [x, z] = [Math.sin(a) * q * 0.5, Math.cos(a) * q * 0.32];
    const y = 0.03 + 0.29 * Math.sqrt(Math.max(0, 1 - (x / 0.62) ** 2 - (z / 0.42) ** 2)) - 0.005;
    const s = luck(0.018, 0.042);
    ball(body.round(i % 3 ? cream : dark), [x, y, z], [s, s * 0.45, s], 8);
  }
  for (const [x, z, s] of [
    [0.3, -0.05, 0.075],
    [0.41, 0.02, 0.05],
    [0.33, 0.1, 0.045],
  ] as const) {
    const y = 0.03 + 0.28 * Math.sqrt(1 - (x / 0.62) ** 2 - (z / 0.42) ** 2) - 0.02;
    body.round(chalk).lathe(
      [
        [0, s],
        [s * 0.9, s * 0.55],
        [s * 0.75, s * 0.35],
        [s * 0.5, 0],
      ],
      12,
      [x, y, z],
      "y",
    );
  }
  // A mouth that thinks it over.
  limb(
    body.round(tip),
    [
      [-0.13, -0.035, 0.375],
      [-0.05, -0.065, 0.397],
      [0.05, -0.065, 0.397],
      [0.13, -0.03, 0.375],
    ],
    [0.008, 0.015, 0.015, 0.008],
    7,
  );
  for (const s of [-1, 1])
    limb(
      body.round(dark),
      [
        [s * 0.05, 0.1, 0.38],
        [s * 0.09, 0.19, 0.46],
        [s * 0.15, 0.25, 0.49],
      ],
      [0.014, 0.01, 0.004],
      5,
    );
  const bodies = kit.mover(body, count);

  // Eyes on stalks, each alone: they look about.
  const eye = new Model();
  limb(
    eye.round(shell),
    [
      [0, -0.04, 0],
      [0, 0.1, 0.01],
      [0, 0.2, 0.02],
    ],
    [0.05, 0.036, 0.045],
    10,
  );
  ball(eye.round(white), [0, 0.27, 0.02], [0.105, 0.115, 0.1], 20);
  ball(eye.round(tone.black), [0, 0.27, 0.085], [0.057, 0.07, 0.045], 14);
  ball(eye.round(tone.shine), [0.022, 0.302, 0.122], [0.017, 0.019, 0.012], 8);
  const eyes = kit.mover(eye, count * 2);
  // The lid comes down to a scowl.
  const lid = new Model();
  ball(lid.round(dark), [0, 0.012, 0.004], [0.118, 0.1, 0.112], 18, 1, ([x, y, z]) => [
    x,
    Math.max(y, -0.004),
    z,
  ]);
  const lids = kit.mover(lid, count * 2);

  // The arm goes out from the shoulder at the origin; the claw hangs on its end.
  const arm = new Model();
  limb(
    arm.round(shell),
    [
      [0, 0, 0],
      [0.13, 0.03, 0],
      [0.25, 0.04, 0],
    ],
    [0.06, 0.085, 0.07],
    12,
  );
  ball(arm.round(dark), [0.26, 0.04, 0], [0.08, 0.08, 0.08], 12);
  const arms = kit.mover(arm, count * 2);
  // Palm and lower finger; it points along x... up is y.
  const palm = new Model();
  ball(palm.round(shell), [0.2, 0.02, 0], [0.21, 0.165, 0.125], 22, 0.9);
  limb(
    palm.round(shell),
    [
      [0.27, -0.06, 0],
      [0.4, -0.085, 0],
      [0.5, -0.05, 0],
    ],
    [0.09, 0.066, 0.04],
    12,
  );
  spike(palm.round(tip), [0.485, -0.057, 0], [0.585, 0.012, 0], 0.041, 8);
  for (const x of [0.36, 0.42, 0.47])
    spike(palm.round(cream), [x, -0.03, 0], [x + 0.01, 0.018, 0], 0.024, 5);
  for (const [x, y] of [
    [0.12, 0.11],
    [0.2, 0.13],
    [0.28, 0.11],
  ] as const)
    for (const z of [-0.085, 0.085]) ball(palm.round(cream), [x, y, z], [0.024, 0.024, 0.016], 7);
  const palms = kit.mover(palm, count * 2);
  // The finger that moves, hinged at its origin.
  const finger = new Model();
  limb(
    finger.round(dark),
    [
      [0, 0, 0],
      [0.1, 0.05, 0],
      [0.2, 0.035, 0],
    ],
    [0.075, 0.06, 0.038],
    12,
  );
  spike(finger.round(tip), [0.185, 0.038, 0], [0.285, -0.035, 0], 0.039, 8);
  for (const x of [0.09, 0.15])
    spike(finger.round(cream), [x, 0, 0], [x + 0.01, -0.045, 0], 0.022, 5);
  const fingers = kit.mover(finger, count * 2);

  // Legs: a knee high up, a dark point on the ground. The hip is the origin.
  const leg = new Model();
  limb(
    leg.round(shell),
    [
      [0, 0, 0],
      [0.13, 0.1, 0],
      [0.25, 0.13, 0],
    ],
    [0.045, 0.058, 0.04],
    9,
  );
  ball(leg.round(dark), [0.255, 0.13, 0], [0.046, 0.046, 0.046], 10);
  limb(
    leg.round(cream),
    [
      [0.255, 0.13, 0],
      [0.34, -0.03, 0],
      [0.37, -0.15, 0],
    ],
    [0.036, 0.04, 0.026],
    9,
  );
  spike(leg.round(tip), [0.368, -0.14, 0], [0.38, -0.335, 0], 0.027, 7);
  const legs = kit.mover(leg, count * 2 * LEGS);

  const parts = [
    [bodies, 1],
    [eyes, 2],
    [lids, 2],
    [arms, 2],
    [palms, 2],
    [fingers, 2],
    [legs, 2 * LEGS],
  ] as const;
  /** How far its claws are up, and for how long they have been down. */
  const raised = new Float32Array(count);
  const calm = new Float32Array(count);
  return {
    hide: (i) => hideAll(kit, parts, i),
    pose(i, a) {
      const threat = a.mood === 2 && !a.gone;
      calm[i] = threat ? 0 : calm[i]! + a.dt;
      // They are down for 1.9 s: at the end it gets restless.
      const warn = a.gone ? 0 : Math.max(0, Math.min(1, (calm[i]! - 1.35) / 0.4));
      const wanted = threat ? 1 : warn * 0.24;
      if (a.dt === 0) raised[i] = wanted;
      raised[i] = mix(raised[i]!, wanted, 1 - Math.exp(-(threat ? 20 : 11) * a.dt));
      const up = raised[i]!;
      const tuck = a.gone ? 1 : 0;
      const walk = a.time * 13 + a.seed;
      const bob = tuck ? 0 : 0.018 * Math.sin(walk * 2);
      const tremble = threat ? 0.012 * Math.sin(a.time * 46) : warn * 0.014 * Math.sin(a.time * 60);
      rig.at(
        a.x + tremble,
        a.y + HIGH + bob + 0.05 * up,
        a.z,
        0.12 * a.way,
        a.spin,
        -0.05 * a.way * (1 - tuck),
      );
      rig.part(bodies + i, 0, 0, 0, 0, -0.14 * up);

      for (let k = 0; k < 2; k++) {
        const side = k ? 1 : -1;
        const n = i * 2 + k;
        // One eye is always a little ahead of the other.
        const look = tuck ? 0 : Math.max(-0.42, Math.min(0.42, a.kx * 0.12));
        const lift = tuck ? -0.15 : 0.03 * Math.sin(a.time * 2.1 + k * 1.7 + a.seed);
        const [ex, ey] = [side * 0.15, 0.24 + lift];
        rig.part(eyes + n, ex, ey, 0.21, look, 0.05, -side * 0.12 - look * 0.12);
        const blink = Math.sin(a.time * 0.9 + a.seed) > 0.985 ? 1 : 0;
        const scowl = Math.max(up, blink);
        rig.part(
          lids + n,
          ex + side * 0.033 + look * 0.03,
          ey + 0.27 + 0.004,
          0.23,
          look,
          mix(-0.62, 0.24, tuck ? 1 : scowl) + blink * 0.3,
          tuck ? 0 : side * up * 0.32,
        );
        // Down in front they are folded like hands; up they stand over it and snap.
        const snap = threat
          ? 0.5 + 0.38 * Math.sin(a.time * 15 + k * 1.3)
          : 0.1 + 0.08 * Math.sin(a.time * 2.6 + k);
        const turn = side > 0 ? 0 : Math.PI;
        const swing = 0.05 * Math.sin(walk + k * 2);
        rig.on(bodies + i);
        rig.part(
          arms + n,
          side * mix(0.42, 0.47, up),
          mix(-0.02, 0.06, up),
          0.2,
          side > 0 ? mix(-0.55, 0, up) : Math.PI + mix(0.55, 0, up),
          0,
          mix(-0.35, 1.02, up) + swing,
          mix(1, 1.25, up) * (1 - 0.35 * tuck),
        );
        rig.on(arms + n);
        rig.part(
          palms + n,
          0.27,
          0.045,
          0,
          mix(-2.15, 0, up) * side,
          0,
          mix(0.22, 0.62, up),
          mix(1.02, 1.12, up) * (k ? 1.12 : 0.94),
        );
        rig.on(palms + n);
        rig.part(
          fingers + n,
          0.29,
          0.085,
          0,
          0,
          0,
          mix(0.08, 0.35, up) + snap * mix(0.4, 0.75, up),
        );
        rig.at(
          a.x + tremble,
          a.y + HIGH + bob + 0.05 * up,
          a.z,
          0.12 * a.way,
          a.spin,
          -0.05 * a.way * (1 - tuck),
        );

        for (let q = 0; q < LEGS; q++) {
          const beat = walk + q * 1.7 + k * Math.PI;
          const reach = a.way * side * 0.05 * Math.sin(beat);
          const step = tuck ? 0 : Math.max(0, Math.cos(beat)) * 0.2;
          const fan = (q - 1.3) * 0.36;
          rig.part(
            legs + i * 2 * LEGS + k * LEGS + q,
            side * (0.4 + reach),
            -0.055 - bob,
            0.19 - q * 0.15,
            turn + fan * side,
            0,
            tuck ? -1.5 : step - 0.02,
            tuck ? 0.8 : 1.02 - 0.05 * Math.abs(q - 1.3),
          );
        }
      }
    },
  };
};
