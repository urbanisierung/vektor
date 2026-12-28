/** What gardeners leave standing about: cans of brass, pots, labels; and the baskets that swing on chains. */
import type { V3 } from "@vektor/shell";
import type { Mover } from "../../core/level";
import { ball, turned } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { limb } from "../foes/shape";
import { slab } from "./house";
import { Grown, heart } from "./leaf";
import type { Stock } from "./stock";

const TAU = Math.PI * 2;

export function terracotta(
  model: Model,
  s: Stock,
  at: V3,
  r: number,
  h: number,
  tint: number,
): void {
  turned(
    model.round(s.clays[tint % 3]!),
    at,
    [
      [0, r * 0.1],
      [0, r * 0.66],
      [h * 0.72, r * 0.9],
      [h * 0.73, r],
      [h * 0.98, r * 1.04],
      [h, r],
      [h, r * 0.9],
      [h * 0.86, r * 0.86],
      [h * 0.86, 0],
    ],
    30,
  );
}

/** A watering can of brass with a long neck. */
export function can(model: Model, s: Stock, at: V3, q: number): void {
  const p = (x: number, y: number, z = 0): V3 => [at[0] + x * q, at[1] + y * q, at[2] + z * q];
  turned(
    model.round(s.brass),
    at,
    [
      [0, 0],
      [0, 0.72 * q],
      [0.06 * q, 0.78 * q],
      [0.16 * q, 0.74 * q],
      [0.9 * q, 0.7 * q],
      [0.96 * q, 0.74 * q],
      [1.02 * q, 0.7 * q],
      [1.25 * q, 0.42 * q],
      [1.27 * q, 0.38 * q],
      [1.1 * q, 0.36 * q],
    ],
    40,
  );
  limb(
    model.round(s.brass),
    [p(0.6, 0.25), p(1.15, 0.6), p(1.7, 1.3), p(2.05, 1.62)],
    [0.17 * q, 0.13 * q, 0.09 * q, 0.075 * q],
    12,
  );
  limb(model.round(s.copper), [p(2.02, 1.6), p(2.2, 1.76)], [0.08 * q, 0.27 * q], 16);
  ball(model.round(s.copper), p(2.21, 1.77), [0.25 * q, 0.25 * q, 0.25 * q], 14);
  limb(
    model.round(s.brass),
    Array.from({ length: 13 }, (_, i): V3 => {
      const a = (i / 12) * 3.5 - 0.35;
      return p(-0.5 - Math.sin(a) * 0.62, 0.95 - Math.cos(a) * 0.62);
    }),
    () => 0.055 * q,
    8,
  );
  limb(model.round(s.brass), [p(1.25, 0.72), p(0.6, 1.0)], [0.035 * q, 0.035 * q], 6);
}

/** A label on a rod: a plate with scribbles that say nothing. */
export function tag(model: Model, s: Stock, at: V3, turn = 0): void {
  const [x, y, z] = at;
  limb(
    model.round(s.dark),
    [
      [x, y - 0.3, z],
      [x, y + 1.05, z],
    ],
    [0.03, 0.03],
    6,
  );
  model.flat(s.tag).box([x, y + 1.3, z + 0.02], [0.55, 0.3, 0.03], 0.02, turn);
  model.flat(s.dark).box([x, y + 1.3, z], [0.59, 0.34, 0.02], 0.02, turn);
  const [c, d] = [Math.cos(turn), Math.sin(turn)];
  for (const [row, wide] of [
    [0.1, 0.36],
    [-0.08, 0.24],
  ] as const) {
    const line = Array.from({ length: 22 }, (_, i): V3 => {
      const u = (i / 21) * 2 * wide - wide;
      const v = 0.035 * Math.sin(i * 1.9 + row * 40) + 0.02 * Math.sin(i * 0.8);
      return [x + c * u + d * 0.055, y + 1.3 + row + v, z + 0.02 + c * 0.055 - d * u];
    });
    limb(model.round(s.ink), line, () => 0.012, 4);
  }
}

/** A basket for a kettle: slats on top, moss and flowers below, four chains to a hook. Its top is at height 0. */
export function basket(s: Stock, { w }: Mover): Grown {
  const model = new Grown();
  const luck = random(18);
  const [half, deep] = [w / 2, 1.12];
  for (let i = 0; i < 5; i++) {
    const z = -deep + ((2 * deep) / 5) * (i + 0.5);
    slab(
      model,
      s.wood,
      [0, w],
      [-0.13, -0.004 * i],
      [z - deep / 5 + 0.02, z + deep / 5 - 0.02],
      0.035,
    );
  }
  for (const x of [0.22, w - 0.22])
    slab(model, s.old, [x - 0.1, x + 0.1], [-0.27, -0.12], [-deep - 0.05, deep + 0.05], 0.03);
  // Hoops of brass around a belly of moss.
  const belly = (v: number, a: number, out: number): V3 => {
    const q = Math.cos(v * 1.45) ** 0.7;
    return [
      half + Math.sin(a) * (half - 0.12) * q * out,
      -0.2 - 1.05 * Math.sin(v * 1.5),
      Math.cos(a) * (deep - 0.05) * q * out,
    ];
  };
  const rows = Array.from({ length: 8 }, (_, j) =>
    Array.from({ length: 26 }, (__, i): V3 =>
      belly(j / 7, (i / 26) * TAU, 1 + 0.035 * Math.sin(i * 5.1 + j * 3)),
    ),
  );
  model.round(s.moss).grid(rows.toReversed(), true);
  for (const v of [0.02, 0.42, 0.75])
    limb(
      model.round(s.brass),
      Array.from({ length: 33 }, (_, i) => belly(v, (i / 32) * TAU, 1.045)),
      () => 0.032,
      6,
    );
  for (let k = 0; k < 10; k++)
    limb(
      model.round(s.brass),
      Array.from({ length: 8 }, (_, j) => belly(j / 7, (k / 10) * TAU, 1.045)),
      () => 0.022,
      5,
    );
  // Leaves and small stars of flowers hang over its rim, below the top.
  for (let i = 0; i < 44; i++) {
    const a = luck() * TAU;
    const v = 0.05 + 0.75 * luck();
    const at = belly(v, a, 1.04);
    const out: V3 = [Math.sin(a), -0.1, Math.cos(a)];
    const size = 0.3 + 0.2 * luck();
    heart(
      model,
      i % 5 ? s.green : s.lime,
      {
        at,
        way: [out[0] * 0.6, -0.8, out[2] * 0.6],
        face: [out[0], 0.5, out[2]],
        long: size,
        wide: size * 0.45,
        droop: 0.1,
      },
      0.34,
    );
    if (i % 3 === 0 && Math.cos(a) > -0.3) {
      const c: V3 = [at[0] + out[0] * 0.16, at[1], at[2] + out[2] * 0.16];
      for (let k = 0; k < 5; k++) {
        const b = (k / 5) * TAU;
        const side: V3 = [out[2], 0, -out[0]];
        ball(
          model.round(i % 2 ? s.orchid : s.pale),
          [
            c[0] + side[0] * Math.sin(b) * 0.09,
            c[1] + Math.cos(b) * 0.09,
            c[2] + side[2] * Math.sin(b) * 0.09,
          ],
          [0.062, 0.062, 0.045],
          7,
        );
      }
      ball(
        model.round(s.gold),
        [c[0] + out[0] * 0.04, c[1], c[2] + out[2] * 0.04],
        [0.04, 0.04, 0.04],
        6,
      );
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const from = belly(0.25, a, 1.05);
    const long = 0.9 + 1.4 * luck();
    limb(
      model.round(s.stem),
      Array.from({ length: 6 }, (_, k): V3 => [
        from[0] + 0.1 * Math.sin(k),
        from[1] - (long * k) / 5,
        from[2] * 1.05,
      ]),
      () => 0.02,
      4,
    );
    for (let k = 1; k < 6; k++)
      heart(
        model,
        s.green,
        {
          at: [from[0], from[1] - (long * k) / 5.5, from[2] * 1.05],
          way: [k % 2 ? 0.6 : -0.6, -0.7, 0.3],
          face: [0, 0.3, 1],
          long: 0.32,
          wide: 0.15,
        },
        0.34,
      );
  }
  // Chains come together at a hook high over the kettle.
  const hook: V3 = [half, 5.2, -0.5];
  const link = (from: V3, to: V3): void => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const n = Math.round(long / 0.3);
    const at = (t: number, x: number, z: number): V3 => [
      from[0] + (to[0] - from[0]) * t + x,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t + z,
    ];
    for (let i = 0; i < n; i++) {
      const flat = i % 2 === 0;
      limb(
        model.round(s.brass),
        Array.from({ length: 9 }, (_, k): V3 => {
          const a = (k / 8) * TAU;
          const side = Math.sin(a) * 0.075;
          return at((i + 0.5 + Math.cos(a) * 0.62) / n, flat ? side : 0, flat ? 0 : side);
        }),
        () => 0.024,
        4,
      );
    }
  };
  for (const x of [0.12, w - 0.12])
    for (const z of [-deep + 0.06, deep - 0.06]) link([x, -0.05, z], hook);
  limb(
    model.round(s.brass),
    Array.from({ length: 13 }, (_, i): V3 => {
      const a = (i / 12) * 5 - 0.6;
      return [hook[0] + Math.sin(a) * 0.2, hook[1] + 0.2 - Math.cos(a) * 0.2, hook[2]];
    }),
    () => 0.05,
    7,
  );
  limb(
    model.round(s.dark),
    [
      [half, 5.55, -0.5],
      [half, 34, -0.5],
    ],
    [0.05, 0.05],
    6,
  );
  return model;
}
