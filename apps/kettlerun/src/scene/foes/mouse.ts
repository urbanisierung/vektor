/** A mouse of tin, wound up: it runs on wheels, the key in its back turns, and stomped it falls into its parts. */
import type { V3 } from "@vektor/shell";
import { ball, turned } from "../../look/forms";
import { Model } from "../../look/kit";
import { eyes, tones } from "./eyes";
import { type Cut, limb, smooth } from "./shape";
import { type Breed, hideAll } from "./types";

const TAIL = 5;
const LINK = 0.15;
/** Where the body is cut into its two shells. */
const SEAM = 0.27;

export const mouse: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const tin = stuff.of("enamel", 0x8fa9b5, { clearcoat: 0.7, tiling: 0.9 });
  const cream = stuff.of("enamel", 0xf1e2bf, { clearcoat: 0.7, tiling: 0.9 });
  const red = stuff.of("enamel", 0xc43a24, { clearcoat: 0.6 });
  const brass = stuff.plain({ baseColor: [0.86, 0.55, 0.2], roughness: 0.28, metallic: 0.7 });
  const steel = stuff.plain({ baseColor: [0.5, 0.5, 0.5], roughness: 0.35, metallic: 0.8 });
  const rubber = stuff.plain({ baseColor: [0.03, 0.026, 0.024], roughness: 0.7 });
  const leather = stuff.of("clay", 0x6b3a22, { roughness: 0.6, tiling: 1.4 });
  const pink = stuff.plain({ baseColor: [0.75, 0.3, 0.26], roughness: 0.45, clearcoat: 0.4 });
  const tone = tones(kit);

  // The body as one shape along z, of which each shell takes its half.
  const cuts = smooth<Cut>(
    [
      [-0.5, 0.29, 0.02, 0.02],
      [-0.47, 0.3, 0.16, 0.13],
      [-0.32, 0.33, 0.29, 0.235],
      [-0.08, 0.34, 0.33, 0.265],
      [0.16, 0.32, 0.28, 0.225],
      [0.36, 0.285, 0.18, 0.145],
      [0.52, 0.26, 0.085, 0.075],
      [0.58, 0.255, 0.02, 0.02],
    ],
    5,
  );
  const half = (model: Model, up: boolean): void => {
    const sides = 13;
    const row = ([z, y, rx, ry]: Cut): V3[] =>
      Array.from({ length: sides }, (_, k): V3 => {
        const a = (k / (sides - 1)) * Math.PI + (up ? 0 : Math.PI);
        const h = y + Math.sin(a) * ry;
        return [Math.cos(a) * rx, up ? Math.max(SEAM, h) : Math.min(SEAM + 0.01, h), z];
      });
    model.round(up ? tin : cream).grid(cuts.map(row));
  };
  const upper = new Model();
  half(upper, true);
  // The seam that is crimped, and a saddle of red with a line.
  for (const side of [-1, 1])
    limb(
      upper.round(brass),
      cuts.map(([z, , rx]): V3 => [side * (rx + 0.004), SEAM, z]),
      () => 0.014,
      5,
    );
  const saddle: Cut[] = cuts
    .filter(([z]) => z > -0.3 && z < 0.03)
    .map(([z, y, rx, ry]) => [z, y, rx + 0.006, ry + 0.006]);
  upper.round(red).grid(
    saddle.map(([z, y, rx, ry]) =>
      Array.from({ length: 11 }, (_, k): V3 => {
        const a = 0.5 + (k / 10) * (Math.PI - 1);
        return [Math.cos(a) * rx, y + Math.sin(a) * ry, z];
      }),
    ),
  );
  // Ears of tin, nose, whiskers.
  for (const side of [-1, 1]) {
    ball(upper.round(tin), [side * 0.21, 0.58, 0.14], [0.135, 0.145, 0.03], 18);
    ball(upper.round(pink), [side * 0.21, 0.58, 0.158], [0.095, 0.105, 0.022], 16);
    for (const [dy, dx] of [
      [0.05, 0.2],
      [0, 0.23],
      [-0.045, 0.19],
    ] as const)
      limb(
        upper.round(steel),
        [
          [side * 0.05, 0.26, 0.5],
          [side * dx, 0.27 + dy, 0.5],
        ],
        [0.007, 0.004],
        4,
      );
  }
  eyes(upper, tone, [0.135, 0.37, 0.345], 0.062);
  ball(upper.round(red), [0, 0.27, 0.6], [0.05, 0.045, 0.045], 12);
  turned(
    upper.round(brass),
    [0, 0.57, -0.14],
    [
      [0, 0.075],
      [0.05, 0.07],
      [0.055, 0.03],
    ],
    14,
  );
  const uppers = kit.mover(upper, count);

  const lower = new Model();
  half(lower, false);
  lower.flat(steel).box([0, 0.24, -0.05], [0.19, 0.015, 0.36]);
  for (const z of [-0.12, 0.08]) {
    const cog = Array.from({ length: 20 }, (_, i): [number, number] => {
      const a = (i / 20) * Math.PI * 2;
      const q = i % 2 ? 0.1 : 0.075;
      return [Math.cos(a) * q, Math.sin(a) * q];
    });
    cog.forEach((q, i) =>
      lower
        .flat(brass)
        .prism([[0, 0], q, cog[(i + 1) % 20]!], [0.05, 0.29, z], [0, 1, 0], [0, 0, 1], 0.015),
    );
  }
  const lowers = kit.mover(lower, count);

  const axle = new Model();
  for (const side of [-1, 1]) {
    axle.round(rubber).lathe(
      [
        [side * 0.24 - 0.045, 0],
        [side * 0.24 - 0.045, 0.115],
        [side * 0.24 - 0.02, 0.135],
        [side * 0.24 + 0.02, 0.135],
        [side * 0.24 + 0.045, 0.115],
        [side * 0.24 + 0.045, 0],
      ],
      18,
      [0, 0, 0],
      "x",
    );
    axle.round(red).lathe(
      [
        [side * 0.24 - 0.05, 0],
        [side * 0.24 - 0.05, 0.075],
        [side * 0.24 + 0.05, 0.075],
        [side * 0.24 + 0.05, 0],
      ],
      14,
      [0, 0, 0],
      "x",
    );
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      ball(
        axle.round(brass),
        [side * 0.295, Math.cos(a) * 0.045, Math.sin(a) * 0.045],
        [0.01, 0.014, 0.014],
        6,
      );
    }
  }
  axle.round(steel).pipe(
    [
      [-0.27, 0, 0],
      [0.27, 0, 0],
    ],
    0.02,
    6,
  );
  const axles = kit.mover(axle, count * 2);

  // Two rings and a shaft; it turns about the upright.
  const key = new Model();
  key.round(brass).pipe(
    [
      [0, 0, 0],
      [0, 0.17, 0],
    ],
    0.03,
    8,
  );
  for (const side of [-1, 1]) {
    const loop = Array.from({ length: 15 }, (_, i): V3 => {
      const a = (i / 14) * Math.PI * 2;
      return [side * (0.115 + Math.cos(a) * 0.09), 0.25 + Math.sin(a) * 0.085, 0];
    });
    limb(key.round(brass), loop, () => 0.028, 7);
  }
  ball(key.round(brass), [0, 0.2, 0], [0.05, 0.06, 0.035], 10);
  const keys = kit.mover(key, count);

  const tail = new Model();
  limb(
    tail.round(leather),
    [
      [0, 0, 0.01],
      [0, 0, -LINK / 2],
      [0, 0, -LINK - 0.01],
    ],
    [0.03, 0.03, 0.028],
    7,
  );
  ball(tail.round(leather), [0, 0, -LINK], [0.03, 0.03, 0.03], 8);
  const tails = kit.mover(tail, count * TAIL);

  // What was wound up in there: only seen when it comes out.
  const coil = new Model();
  limb(
    coil.round(steel),
    Array.from({ length: 50 }, (_, i): V3 => {
      const a = i * 0.5;
      return [Math.cos(a) * 0.1, (i / 49) * 0.42 - 0.2, Math.sin(a) * 0.1];
    }),
    () => 0.014,
    5,
  );
  const coils = kit.mover(coil, count);

  const parts = [
    [uppers, 1],
    [lowers, 1],
    [axles, 2],
    [keys, 1],
    [tails, TAIL],
    [coils, 1],
  ] as const;
  return {
    hide: (i) => hideAll(kit, parts, i),
    pose(i, a) {
      // Seconds since it was stomped; blown away it stays whole and tumbles.
      const t = a.gone && a.spin > 0 ? (a.spin - 0.001) / 5 : 0;
      const apart = t > 0;
      // Whoever is stomped sinks out of the picture; these parts stay on the floor and hop there.
      if (apart) rig.at(a.x, a.y - 3 * t + 26 * t * t, a.z, a.yaw);
      else if (a.spin) rig.at(a.x, a.y + 0.3, a.z, a.yaw, a.spin);
      else {
        // It rattles as it runs, nose up; close to the kettle it shivers more.
        const near = Math.abs(a.kx) < 4 ? 1.6 : 1;
        const rattle = 0.012 * near * Math.sin(a.time * 43 + a.seed);
        const sway = 0.02 * near * Math.sin(a.time * 31 + a.seed);
        rig.at(a.x, a.y + Math.abs(rattle), a.z, a.yaw, -0.03 + rattle, sway);
      }
      const down = a.spin && !apart ? -0.3 : 0;
      const hop = (speed: number, rest: number): number =>
        apart ? Math.max(rest, speed * t - 15 * t * t) : down;
      rig.part(uppers + i, -0.9 * t, hop(6, -0.2), -0.6 * t, t * 2, t * 5, t * 2);
      rig.part(lowers + i, 0.4 * t, hop(1.5, -0.12), 0.5 * t, 0, -t, t * 0.6);
      const roll = apart ? t * 20 : a.gone ? a.time * 40 : a.x * a.way * 7.4;
      for (let k = 0; k < 2; k++)
        rig.part(
          axles + i * 2 + k,
          (k ? -1.6 : 1.4) * t,
          0.135 + hop(3 + k, 0),
          (k ? -0.3 : 0.26) + (k ? -1.8 : 2.4) * t,
          t * (k ? 3 : -3),
          roll % 6.2832,
        );
      const wound = (a.time * 7.5 + a.seed) % 6.2832;
      rig.part(keys + i, 0.8 * t, 0.59 + hop(9, -0.52), -0.14 - 1.2 * t, wound, t * 9);
      if (apart) {
        const jump = Math.abs(Math.sin(t * 9)) * Math.exp(-t * 2);
        rig.part(coils + i, -0.5 * t, 0.4 + hop(7.4, -0.2), 0, t * 4, t, t * 2, 1, 1 + jump, 1);
      } else kit.hide(coils + i);
      // The tail trails behind, each link a little later.
      let [x, y, z, yaw, pitch] = [0, 0.3 + down, -0.47, 0, 0.1];
      for (let k = 0; k < TAIL; k++) {
        yaw += 0.3 * Math.sin(a.time * 13 + a.seed - k * 0.9);
        pitch += k < 2 ? 0.14 : -0.2;
        rig.part(
          tails + i * TAIL + k,
          x - 0.8 * t,
          Math.max(y + (apart ? hop(2.4, -0.3) : 0), 0.04 + down),
          z - 2.2 * t,
          yaw,
          pitch,
          0,
          1 - k * 0.12,
        );
        const s = LINK * (1 - k * 0.12);
        x -= Math.sin(yaw) * Math.cos(pitch) * s;
        y += Math.sin(pitch) * s;
        z -= Math.cos(yaw) * Math.cos(pitch) * s;
      }
    },
  };
};
