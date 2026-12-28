/** The goal: the brazier of the man who roasts chestnuts, let into the snow, his stove behind it. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { ball, turned } from "../../look/forms";
import { Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "../things/types";
import { awning, garland } from "./goods";
import { bulbs, createPalette, pad, slab, TAU } from "./plan";

export const roaster: Make = (kit, world) => {
  const [x, y] = world.level.goal;
  const p = createPalette(kit);
  const { stuff, engine } = kit;
  const nut = stuff.plain({ baseColor: [0.17, 0.045, 0.014], roughness: 0.25, clearcoat: 0.7 });
  const scar = stuff.plain({ baseColor: [0.62, 0.42, 0.2], roughness: 0.7 });
  const cast = stuff.of("metal", 0x3b393c, { metallic: 0.7, roughness: 0.8, tiling: 0.6 });
  const m = new Model();
  const r = dice(4);
  const nuts = (at: V3, s: number, k: number): void => {
    ball(m.round(nut), at, [0.13 * s, 0.1 * s, 0.12 * s], 8, 1, ([a, b, c]) => [
      a,
      b * (1 + 0.25 * Math.cos(a * 9)),
      c,
    ]);
    if (k % 2)
      limb(
        m.round(scar),
        [
          [at[0] - 0.06 * s, at[1] + 0.09 * s, at[2] + 0.04 * s],
          [at[0] + 0.06 * s, at[1] + 0.09 * s, at[2] - 0.03 * s],
        ],
        [0.02 * s, 0.014 * s],
        5,
      );
  };
  // The pan in the ground: a rim, embers, a grate as good as level.
  turned(
    m.round(cast),
    [x, y, 0],
    [
      [-0.1, 1.42],
      [0.03, 1.4],
      [0.065, 1.34],
      [0.065, 1.24],
      [0.02, 1.2],
      [-0.2, 1.16],
      [-0.24, 0],
    ],
    56,
  );
  turned(
    m.round(p.brass),
    [x, y, 0],
    [
      [0.063, 1.33],
      [0.078, 1.31],
      [0.078, 1.27],
      [0.063, 1.25],
    ],
    56,
  );
  for (let i = -5; i <= 5; i++) {
    const q = i * 0.21;
    const half = Math.sqrt(1.23 ** 2 - q * q);
    limb(
      m.round(cast),
      [
        [x + q, y + 0.0, -half],
        [x + q, y + 0.0, half],
      ],
      [0.036, 0.036],
      6,
    );
  }
  for (const z of [-0.7, 0.7])
    limb(
      m.round(cast),
      [
        [x - 1, y - 0.035, z],
        [x + 1, y - 0.035, z],
      ],
      [0.036, 0.036],
      6,
    );
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU + 0.2;
    if (Math.abs(Math.sin(a)) > 0.94) continue;
    nuts([x + Math.sin(a) * 1.36 * 1.16, y + 0.1, Math.cos(a) * 1.36 * 1.1], 0.9, i);
  }

  // His stove: a barrel of iron on legs, a door with the fire behind it, a broad pan on top.
  const [sx, sz] = [x - 0.1, -2.7];
  const top = y + 2.5;
  turned(
    m.round(cast),
    [sx, y, sz],
    [
      [0.42, 0],
      [0.42, 1.0],
      [0.5, 1.08],
      [0.62, 1.05],
      [1.3, 1.12],
      [2.0, 1.05],
      [2.1, 1.12],
      [2.2, 1.1],
      [2.22, 1.02],
      [2.36, 1.5],
      [2.5, 1.66],
      [2.56, 1.62],
      [2.46, 1.5],
      [2.4, 0],
    ],
    40,
  );
  for (const q of [0.62, 2.06])
    turned(
      m.round(p.brass),
      [sx, y, sz],
      [
        [q - 0.05, 1.05],
        [q - 0.03, 1.13],
        [q + 0.03, 1.13],
        [q + 0.05, 1.05],
      ],
      40,
    );
  for (const s of [-1, 1])
    for (const d of [-0.5, 0.6])
      limb(
        m.round(cast),
        [
          [sx + s * 0.75, y + 0.5, sz + d],
          [sx + s * 0.95, y - 0.05, sz + d * 1.3],
        ],
        [0.09, 0.07],
        8,
      );
  const f = sz + 1.06;
  slab(m, p.brass, [sx - 0.52, sx + 0.52], [y + 0.78, y + 1.78], [f - 0.2, f + 0.04], 0.04);
  slab(m, stuff.glow(5, 1.9, 0.4), [sx - 0.42, sx + 0.42], [y + 0.88, y + 1.68], [f, f + 0.055]);
  for (let i = 0; i < 5; i++)
    slab(
      m,
      cast,
      [sx - 0.42 + i * 0.21 - 0.035, sx - 0.42 + i * 0.21 + 0.035],
      [y + 0.88, y + 1.68],
      [f + 0.04, f + 0.1],
      0.012,
    );
  slab(m, cast, [sx - 0.44, sx + 0.44], [y + 1.25, y + 1.31], [f + 0.04, f + 0.11], 0.012);
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4;
    const q = 1.42 * Math.sqrt((i + 0.5) / 70);
    nuts(
      [sx + Math.sin(a) * q, top + 0.02 + 0.2 * (1 - q / 1.5) + r(0, 0.05), sz + Math.cos(a) * q],
      1.12,
      i,
    );
  }
  // A shovel in the nuts, a pipe with a hat, paper cones that are filled already.
  limb(
    m.round(p.oak),
    [
      [sx + 0.6, top + 0.25, sz + 0.3],
      [sx + 1.75, top + 1.05, sz + 0.6],
    ],
    [0.05, 0.06],
    8,
  );
  turned(
    m.round(cast),
    [sx - 0.75, y, sz - 1.15],
    [
      [1.4, 0.24],
      [5.6, 0.24],
      [5.6, 0.5],
      [5.68, 0.5],
      [6.0, 0.08],
      [6.0, 0],
    ],
    20,
  );
  ball(
    m.round(p.snow),
    [sx - 0.75, y + 5.75, sz - 1.15],
    [0.47, 0.32, 0.47],
    14,
    0.9,
    ([a, b, c]) => [a, Math.max(0, b), c],
  );
  const bench = x + 2.9;
  slab(m, p.pale, [bench - 1.05, bench + 1.05], [y + 1.42, y + 1.56], [-3.3, -2.1], 0.03);
  for (const a of [-0.85, 0.85])
    for (const z of [-3.15, -2.25])
      slab(
        m,
        p.oak,
        [bench + a - 0.08, bench + a + 0.08],
        [y - 0.1, y + 1.42],
        [z - 0.08, z + 0.08],
        0.02,
      );
  slab(m, p.oak, [bench - 0.9, bench + 0.9], [y + 0.5, y + 0.6], [-3.2, -2.2], 0.02);
  for (let i = 0; i < 6; i++) {
    const at: V3 = [bench - 0.72 + (i % 3) * 0.72, y + 1.56, -2.9 + Math.floor(i / 3) * 0.5];
    for (let k = 0; k < 8; k++)
      m.flat(k % 2 ? p.enamelCream : p.enamelRed).face(
        [
          [at[0], at[1], at[2]],
          [
            at[0] + Math.sin((k / 8) * TAU) * 0.27,
            at[1] + 0.62,
            at[2] + Math.cos((k / 8) * TAU) * 0.27,
          ],
          [
            at[0] + Math.sin(((k + 1) / 8) * TAU) * 0.27,
            at[1] + 0.62,
            at[2] + Math.cos(((k + 1) / 8) * TAU) * 0.27,
          ],
        ],
        [Math.sin(((k + 0.5) / 8) * TAU), -0.3, Math.cos(((k + 0.5) / 8) * TAU)],
      );
    for (let k = 0; k < 6; k++)
      nuts(
        [
          at[0] + Math.sin(k * 2.4) * 0.14 * (k > 0 ? 1 : 0),
          at[1] + 0.64 + (k ? 0 : 0.1),
          at[2] + Math.cos(k * 2.4) * 0.14 * (k > 0 ? 1 : 0),
        ],
        0.85,
        k,
      );
  }
  // A sack beside it.
  ball(
    m.round(stuff.of("cloth", 0xc09a62)),
    [x - 2.7, y + 0.62, -2.6],
    [0.72, 0.82, 0.62],
    22,
    0.85,
    ([a, b, c]) => [a * (1 + 0.05 * Math.sin(b * 9)), b, c],
  );
  for (let i = 0; i < 22; i++)
    nuts(
      [
        x - 2.7 + Math.sin(i * 2.4) * 0.09 * Math.sqrt(i),
        y + 1.36 + 0.14 * (1 - i / 22),
        -2.6 + Math.cos(i * 2.4) * 0.09 * Math.sqrt(i),
      ],
      1,
      i,
    );
  // A roof over it all.
  for (const a of [x - 3.5, x + 4.2]) {
    slab(m, p.oak, [a - 0.15, a + 0.15], [y - 0.2, y + 5], [-3.95, -3.65], 0.04);
    pad(m, p, [a, y, -3.7], 0.4, 0.36, 0.24, a);
  }
  awning(m, [p.red, p.cream], [x - 3.9, x + 4.6], [y + 5.7, -4.1], [y + 4.9, -1.5], 0.6, 0.7);
  m.round(p.snow).grid(
    [-1.75, -1.6, -1.75, -2.6, -3.5, -4.2].map((z, k) =>
      Array.from({ length: 22 }, (_, i): V3 => {
        const q = x - 3.9 + (8.5 * i) / 21;
        const e = i === 0 || i === 21 ? 0 : 1;
        return [
          q,
          y + 4.95 + (-1.5 - z) * 0.3 + [0, 0.14, 0.32, 0.4, 0.4, 0.3][k]! * e,
          z + (k < 3 ? 0.14 * Math.sin(q * 1.9) : 0),
        ];
      }),
    ),
  );
  bulbs(m, p, [x - 3.8, y + 4.45, -1.35], [x + 4.5, y + 4.45, -1.35], 0.35, 0.7, 0.11);
  garland(
    m,
    p,
    Array.from({ length: 13 }, (_, i): V3 => [
      bench - 1.05 + (2.1 * i) / 12,
      y + 1.36 - 0.14 * Math.abs(Math.sin((i / 12) * Math.PI * 2)),
      -2.05,
    ]),
    0.17,
    r,
  );
  kit.place(m);

  // Embers breathe; flames lick through the grate.
  const bed = new Model();
  for (let i = 0; i < 80; i++) {
    const q = 1.12 * Math.sqrt((i + 0.5) / 80);
    const at: V3 = [Math.sin(i * 2.4) * q, -0.12 + r(-0.02, 0.03), Math.cos(i * 2.4) * q];
    ball(
      bed.round(i % 4 ? stuff.glow(5.2, 1.25, 0.16) : stuff.glow(1.1, 0.16, 0.03)),
      at,
      [0.12, 0.07, 0.11],
      7,
      0.8,
    );
  }
  const embers = kit.mover(bed, 1, false);
  const burning = stuff.plain({
    baseColor: [0, 0, 0],
    roughness: 2,
    opacity: 0.25,
    emissive: [3, 1.15, 0.25],
  });
  const tongues = [0, 1].map((half) => {
    const t = new Model();
    for (let k = half; k < 24; k += 2) {
      const a = (k / 24) * TAU;
      t.round(burning).lathe(
        [
          [0, 0.03],
          [0.06, 0.07],
          [0.15, 0.05],
          [0.24, 0.02],
          [0.3 + 0.05 * (k % 3), 0],
        ],
        8,
        [Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02],
        "y",
      );
    }
    return kit.mover(t, 1, false);
  });
  const { lights, effects } = engine;
  const lamp = (position: V3, range: number): number =>
    addLight(lights, {
      kind: LightKind.point,
      position,
      direction: [0, 1, 0],
      color: [0, 0, 0],
      range,
    }) *
      LIGHT_FLOATS +
    4;
  const [near, door, roof] = [
    lamp([x, y + 0.7, 1.2], 6),
    lamp([sx, y + 1.3, f + 0.7], 7),
    lamp([x + 0.6, y + 4, -1.6], 9),
  ];
  let high = 1;
  return {
    update(dt, time) {
      const { state: s } = world;
      if (Math.abs(s[S.x]! - x) > SEEN + 4) {
        kit.hide(embers);
        for (const slot of tongues) kit.hide(slot);
        return;
      }
      const done = s[S.done]! > 0;
      high += ((done ? 1.8 : 1) - high) * (1 - Math.exp(-4 * dt));
      const dance = 1 + 0.12 * Math.sin(time * 11) + 0.08 * Math.sin(time * 27 + 1);
      kit.put(embers, x, y, 0);
      for (let i = 0; i < 2; i++)
        kit.put(
          tongues[i]!,
          x,
          y - 0.06,
          0,
          0.03 * Math.sin(time * 9 + i),
          0,
          0,
          1,
          high * (1 + 0.2 * Math.sin(time * 17 + i * 2.6)),
          1,
        );
      for (const [o, k] of [
        [near, 4.4],
        [door, 6.5],
      ] as const) {
        lights.data[o] = k * dance * high;
        lights.data[o + 1] = 0.42 * k * dance * high;
        lights.data[o + 2] = 0.1 * k * dance * high;
      }
      lights.data[roof] = 15;
      lights.data[roof + 1] = 7.4;
      lights.data[roof + 2] = 2.6;
      if (dt === 0) return;
      effects.emit(0, sx - 0.75, y + 6.2, sz - 1.15, 0.5, 1.6, 0, 7 * dt);
      effects.emit(0, sx + 0.3, top + 0.4, sz + 0.2, 0.2, 0.9, 0, 3 * dt);
      if (done) effects.emit(1, x, y + 0.3, 0.8, Math.sin(time * 13), 3, 0.5, 24 * dt);
    },
  };
};
