/** What one sees through the glass: a square, a garden, trees, the roofs from below nobody ever looks at. */
import { isLean } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { breathe, Mesher } from "@vektor/shell";
import { Instances } from "../art/instances";
import { type Kit, random } from "../look/kit";

const NOWHERE = -1;

export async function buildOutside(kit: Kit): Promise<void> {
  const { materials: m } = kit;
  const slab = (material: number, a: V3, b: V3, shadow = false): void =>
    kit
      .flat(material as typeof m.gravel, NOWHERE, shadow)
      .box(
        [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2],
        0.01,
      );
  slab(m.grass, [-140, -0.6, -120], [140, -0.12, 140]);
  slab(m.limestone, [-16, -0.4, 15.25], [16, -0.02, 34]);
  slab(m.gravel, [24, -0.4, -13], [34, -0.05, 1]);
  // The higher room behind the hall, through its vault: an attic of stone with a cornice.
  slab(m.limestone, [-9.3, 5.9, -24.9], [9.3, 10.2, -24.7]);
  slab(m.stone, [-9.4, 9.62, -24.9], [9.4, 9.72, -24.64]);
  slab(m.stone, [-9.6, 10.2, -25.3], [9.6, 10.42, -24.45]);
  // Steps, a basin with still water, benches, hedges.
  slab(m.stone, [-5, -0.3, 21], [5, 0.38, 21.35], true);
  slab(m.stone, [-5, -0.3, 27.65], [5, 0.38, 28], true);
  slab(m.stone, [-5, -0.3, 21.35], [-4.65, 0.38, 27.65], true);
  slab(m.stone, [4.65, -0.3, 21.35], [5, 0.38, 27.65], true);
  slab(m.blackFloor, [-4.65, -0.3, 21.35], [4.65, 0.26, 27.65]);
  for (const x of [-10.5, 10.5]) slab(m.stone, [x - 1.3, 0, 24], [x + 1.3, 0.45, 24.6], true);
  const leaves = new Instances(kit, leaf().build(), true);
  const rnd = random(11);
  // On phones half as many leaves, each larger.
  const lean = isLean(kit.engine.context.quality.tier);
  const foliage = (at: V3, size: V3, many: number, wide = 1, hollow = 0.55): void => {
    const count = lean ? many >> 1 : many;
    const big = lean ? wide * 1.38 : wide;
    for (let i = 0; i < count; i++) {
      // Points near the surface of an ellipsoid, denser outside.
      const [a, b] = [rnd() * Math.PI * 2, Math.acos(2 * rnd() - 1)];
      const d = hollow + (1 - hollow) * Math.sqrt(rnd());
      const n: V3 = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      const p: V3 = [
        at[0] + n[0] * size[0] * d,
        at[1] + n[1] * size[1] * d,
        at[2] + n[2] * size[2] * d,
      ];
      const s = (0.13 + rnd() * 0.12) * big;
      const [y, t] = [rnd() * 6.28, (rnd() - 0.2) * 1.4];
      const [cy, sy, ct, st] = [Math.cos(y), Math.sin(y), Math.cos(t), Math.sin(t)];
      leaves.add(i % 3 ? m.grass : m.hedge, NOWHERE, [
        cy * s,
        0,
        -sy * s,
        0,
        sy * st * s,
        ct * s,
        cy * st * s,
        0,
        sy * ct * s,
        -st * s,
        cy * ct * s,
        0,
        ...p,
        1,
      ]);
    }
  };
  const tree = (x: number, z: number, h: number, w: number, far = false): void => {
    const trunk = kit.round(m.bark, NOWHERE);
    trunk.pipe(
      [
        [x, -0.2, z],
        [x + 0.08, h * 0.3, z],
        [x - 0.05, h * 0.62, z + 0.06],
      ],
      0.13,
      9,
    );
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + x;
      const y = h * (0.34 + i * 0.045);
      trunk.pipe(
        [
          [x, y, z],
          [x + Math.cos(a) * w * 0.35, y + h * 0.14, z + Math.sin(a) * w * 0.35],
          [x + Math.cos(a) * w * 0.62, y + h * 0.3, z + Math.sin(a) * w * 0.62],
        ],
        0.045,
        6,
      );
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + z;
      const k = i === 6 ? 0 : 0.55;
      foliage(
        [
          x + Math.cos(a) * w * k,
          h * (0.66 + 0.05 * (i % 3)) + (i === 6 ? h * 0.12 : 0),
          z + Math.sin(a) * w * k,
        ],
        [w * 0.55, h * 0.2, w * 0.55],
        far ? 170 : 520,
        far ? 1.9 : 1,
      );
    }
  };
  for (const [x, z, h, w] of [
    [-12, 21, 7.5, 2.6],
    [-12.5, 29, 8.2, 2.8],
    [12, 21, 7.8, 2.7],
    [12.5, 29, 7.2, 2.6],
    [31, -9.5, 7, 2.6],
    [30.2, -2.2, 6.2, 2.3],
    [36, -5.5, 8.5, 3.2],
  ] as const) {
    await breathe();
    tree(x, z, h, w);
  }
  await breathe();
  // Behind the hedges the park goes on, and hides the feet of the town.
  for (let i = 0; i < 9; i++)
    tree(44 + 5 * (i % 2) + rnd() * 2, -30 + i * 5, 11 + rnd() * 4, 4.2, true);
  for (let i = 0; i < 8; i++)
    tree(-24.5 + i * 7, 43 + 5 * (i % 2) + rnd() * 2, 10.5 + rnd() * 4, 4.2, true);
  for (const [a, b] of [
    [
      [-16, 34.4],
      [-3, 35.4],
    ],
    [
      [3, 34.4],
      [16, 35.4],
    ],
    [
      [37.5, -15],
      [38.5, 3],
    ],
  ] as const) {
    slab(m.hedge, [a[0], -0.2, a[1]], [b[0], 1.55, b[1]]);
    const [w, d] = [b[0] - a[0], b[1] - a[1]];
    for (let i = 0; i < (lean ? 1300 : 2600); i++) {
      const s = (0.09 + rnd() * 0.07) * (lean ? 1.38 : 1);
      const top = rnd() < 0.4;
      const y = rnd() * 6.28;
      const [cy, sy] = [Math.cos(y), Math.sin(y)];
      leaves.add(m.hedge, NOWHERE, [
        cy * s,
        0,
        -sy * s,
        0,
        sy * 0.5 * s,
        0.86 * s,
        cy * 0.5 * s,
        0,
        sy * 0.86 * s,
        -0.5 * s,
        cy * 0.86 * s,
        0,
        a[0] + rnd() * w,
        top ? 1.55 : rnd() * 1.55,
        a[1] + (top ? rnd() * d : w > d ? 0 : rnd() * d),
        1,
      ]);
    }
  }
  // The town behind: plain blocks in the haze, with rows of windows.
  const walls = [m.stone, m.concrete, m.ivory] as const;
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    const d = 78 + rnd() * 26;
    const [x, z] = [Math.cos(a) * d + 4, Math.sin(a) * d];
    const [w, h, l] = [8 + rnd() * 7, 11 + rnd() * 13, 8 + rnd() * 6];
    slab(walls[i % 3]!, [x - w, -1, z - l], [x + w, h, z + l]);
    slab(m.darkSteel, [x - w + 0.5, h, z - l + 0.5], [x + w - 0.5, h + 1.6, z + l - 0.5]);
    for (let f = 1; f * 3.2 < h - 1; f++)
      for (let u = -w + 1.4; u < w - 0.8; u += 2.3)
        for (const s of [-1, 1])
          slab(
            m.blackFloor,
            [x + u - 0.6, f * 3.2 - 0.9, z + s * l - 0.04],
            [x + u + 0.6, f * 3.2 + 1, z + s * l + 0.04],
          );
    for (let f = 1; f * 3.2 < h - 1; f++)
      for (let u = -l + 1.4; u < l - 0.8; u += 2.3)
        for (const s of [-1, 1])
          slab(
            m.blackFloor,
            [x + s * w - 0.04, f * 3.2 - 0.9, z + u - 0.6],
            [x + s * w + 0.04, f * 3.2 + 1, z + u + 0.6],
          );
  }
  leaves.flush();
}

/** Two bent leaves, seen from both sides. */
function leaf(): Mesher {
  const m = new Mesher();
  const [a, b, c, d]: V3[] = [
    [0, -0.8, 0],
    [0.42, 0, 0.12],
    [0, 0.8, 0],
    [-0.42, 0, 0.12],
  ] as V3[] as [V3, V3, V3, V3];
  for (const [p, q, s] of [
    [a!, b!, c!],
    [a!, c!, d!],
  ] as const) {
    m.tri(p, q, s);
    m.tri(p, s, q);
  }
  return m;
}
