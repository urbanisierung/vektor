/** A cross spider on its thread, head down a little, eight bent legs around it. */
import type { V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { eyes, tones } from "./eyes";
import { limb, spike } from "./shape";
import { type Breed, hideAll } from "./types";

/** Far enough to be out of the picture from everywhere. */
const THREAD = 16;

export const spider: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const back = stuff.of("clay", 0x7e4c2a, { roughness: 0.7, tiling: 1.5 });
  const dark = stuff.plain({ baseColor: [0.07, 0.032, 0.016], roughness: 0.6 });
  const pale = stuff.plain({ baseColor: [0.86, 0.76, 0.56], roughness: 0.6 });
  const chest = stuff.of("clay", 0x7a4a28, { roughness: 0.6, tiling: 1.5 });
  const silk = stuff.plain({
    baseColor: [0.85, 0.85, 0.82],
    roughness: 0.3,
    emissive: [0.12, 0.12, 0.12],
  });
  const tone = tones(kit);
  const luck = random(5);

  const body = new Model();
  // The belly above, its back to the camera, with the white cross.
  const [hx, hy, hz] = [0.3, 0.32, 0.27];
  const on = (x: number, y: number, r = 1): V3 => [
    x * hx * r,
    0.56 + y * hy * r,
    Math.sqrt(Math.max(0, 1 - x * x - y * y)) * hz * r,
  ];
  ball(body.round(back), [0, 0.56, 0], [hx, hy, hz], 26, 1, ([x, y, z]) => {
    const wide = 1 + 0.14 * (y / hy);
    return [x * wide, y, z];
  });
  const dots: [number, number, number][] = [
    [0, 0.05, 0.034],
    [0, 0.2, 0.036],
    [0, 0.36, 0.04],
    [0, 0.52, 0.038],
    [0, 0.67, 0.03],
    [-0.17, 0.4, 0.034],
    [0.17, 0.4, 0.034],
    [-0.33, 0.43, 0.03],
    [0.33, 0.43, 0.03],
    [0, -0.1, 0.022],
  ];
  for (const [x, y, r] of dots) ball(body.round(pale), on(x, y, 0.985), [r, r, 0.016], 10);
  // A leaf in dark brown around it, by its edge.
  for (const side of [-1, 1])
    for (let k = 0; k < 9; k++) {
      const t = k / 8;
      const x = side * (0.62 - 0.4 * t + (k % 2 ? 0.07 : 0));
      ball(body.round(dark), on(x, 0.5 - 1.25 * t, 0.985), [0.03, 0.05, 0.012], 8);
    }
  for (let i = 0; i < 220; i++) {
    const [a, b] = [luck() * 6.28, luck() * 2 - 1];
    const c = Math.sqrt(1 - b * b);
    const d: V3 = [Math.cos(a) * c, b, Math.sin(a) * c];
    const at: V3 = [d[0] * hx * (1 + 0.14 * b), 0.56 + d[1] * hy, d[2] * hz];
    spike(
      body.flat(i % 3 ? dark : pale),
      at,
      [at[0] + d[0] * 0.05, at[1] + d[1] * 0.05 - 0.02, at[2] + d[2] * 0.05],
      0.006,
    );
  }
  ball(body.round(chest), [0, 0.235, 0.08], [0.17, 0.15, 0.17], 20);
  ball(body.round(dark), [0, 0.27, 0.13], [0.07, 0.09, 0.115], 12);
  // Eyes: a big pair to the front, small ones above.
  eyes(body, tone, [0.062, 0.2, 0.222], 0.05, 0.053);
  eyes(body, tone, [0.13, 0.225, 0.178], 0.028);
  eyes(body, tone, [0.04, 0.29, 0.222], 0.022);
  for (const side of [-1, 1]) {
    ball(body.round(dark), [side * 0.045, 0.115, 0.2], [0.04, 0.06, 0.04], 10);
    spike(
      body.round(tone.black),
      [side * 0.045, 0.075, 0.215],
      [side * 0.02, 0.02, 0.235],
      0.018,
      6,
    );
    limb(
      body.round(chest),
      [
        [side * 0.09, 0.14, 0.18],
        [side * 0.14, 0.12, 0.27],
        [side * 0.12, 0.05, 0.31],
      ],
      [0.022, 0.024, 0.02],
    );
  }
  const bodies = kit.mover(body, count);

  // Legs in rings of brown and cream, all from the chest: hip, knee, ankle, claw.
  const knee: V3[][] = [
    [
      [0.3, 0.46, 0.34],
      [0.42, 0.2, 0.48],
      [0.34, -0.02, 0.5],
    ],
    [
      [0.4, 0.5, 0.2],
      [0.6, 0.26, 0.25],
      [0.57, 0.02, 0.26],
    ],
    [
      [0.38, 0.52, -0.02],
      [0.57, 0.36, -0.06],
      [0.58, 0.16, -0.08],
    ],
    [
      [0.36, 0.62, -0.14],
      [0.5, 0.86, -0.18],
      [0.42, 1.02, -0.12],
    ],
  ];
  const legs = [0, 1].map((set) => {
    const model = new Model();
    knee.forEach((path, k) => {
      for (const side of [-1, 1]) {
        if ((k + (side > 0 ? 1 : 0)) % 2 !== set) continue;
        const joints: V3[] = [
          [side * 0.1, 0, 0.05 - k * 0.05],
          ...path.map(([x, y, z]): V3 => [x * side, y - 0.235, z - 0.08]),
        ];
        const radius = [0.034, 0.036, 0.024, 0.006];
        for (let j = 0; j < 3; j++) {
          const [a, b] = [joints[j]!, joints[j + 1]!];
          const n = 4;
          for (let q = 0; q < n; q++) {
            const at = (t: number): V3 => [
              a[0] + (b[0] - a[0]) * t,
              a[1] + (b[1] - a[1]) * t + 0.03 * Math.sin(t * Math.PI),
              a[2] + (b[2] - a[2]) * t,
            ];
            const r = (t: number): number => radius[j]! + (radius[j + 1]! - radius[j]!) * t;
            const band = q % 2 === 1 ? dark : pale;
            limb(
              model.round(q === 0 && j === 0 ? chest : band),
              [at(q / n), at((q + 0.5) / n), at((q + 1) / n)],
              [r(q / n), r((q + 0.5) / n) * (band === dark ? 1.12 : 1), r((q + 1) / n)],
            );
            for (let h = 0; h < 3; h++) {
              const p = at((q + h / 3) / n);
              const d = (h - 1) * 0.05;
              spike(model.flat(dark), p, [p[0] + d, p[1] + 0.055, p[2] + d * 0.6], 0.006);
            }
          }
        }
      }
    });
    return kit.mover(model, count);
  });

  const line = new Model();
  limb(
    line.round(silk),
    [
      [0, 0, 0],
      [0, 0.5, 0],
      [0, 1, 0],
    ],
    [0.014, 0.014, 0.014],
    5,
  );
  const threads = kit.mover(line, count);

  const parts = [bodies, ...legs, threads].map((s) => [s, 1] as const);
  return {
    hide: (i) => hideAll(kit, parts, i),
    pose(i, a) {
      // Turns slowly on its thread, and looks for the kettle.
      const look = a.gone ? 0 : Math.max(-0.75, Math.min(0.75, a.kx * 0.16));
      const yaw = look + 0.14 * Math.sin(a.time * 0.9 + a.seed);
      const roll = 0.05 * Math.sin(a.time * 1.4 + a.seed);
      rig.at(a.x, a.y, a.z, yaw, a.spin, roll);
      rig.part(bodies + i);
      legs.forEach((slot, set) => {
        const t = a.time * (a.gone ? 34 : 3.1) + set * Math.PI + a.seed;
        const wave = a.gone ? 0.3 : 0.075;
        const reach = 1 + 0.05 * Math.sin(t);
        rig.part(
          slot + i,
          0,
          0.235,
          0.08,
          wave * Math.sin(t),
          wave * Math.cos(t * 0.7),
          0,
          reach,
          2 - reach,
          1,
        );
      });
      if (a.gone) kit.hide(threads + i);
      else kit.put(threads + i, a.x - roll * 0.88, a.y + 0.86, a.z, 0, 0, 0, 1, THREAD, 1);
    },
  };
};
