/** Flowers as tall as trees, the grass on the banks, bushes and trees behind the meadow. */
import { type Mesher, type V3 } from "@vektor/shell";
import { growBush, growTree } from "@vektor/plants";
import { isLean } from "@vektor/engine";
import { ball, sheet, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import type { Ground } from "./banks";
import { tuft } from "./banks";

type Spot = [number, number, number, number, number];
const TAU = Math.PI * 2;

/** A stalk from the ground to `h`, leaning ahead (+z) at its top. */
function stalk(m: Mesher, h: number, r: number): void {
  m.pipe(
    Array.from({ length: 9 }, (_, i): V3 => {
      const t = i / 8;
      return [0.25 * Math.sin(t * 2.6) * t, h * t, 0.3 * t * t];
    }),
    r,
    7,
  );
}
/** Petals around `at`, the flower facing +z and a little up. */
function petals(
  m: Mesher,
  at: V3,
  n: number,
  long: number,
  wide: number,
  cup: number,
  both = true,
): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (i % 2) * 0.05;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const own = 1 + 0.09 * Math.sin(i * 5.3);
    sheet(
      m,
      4,
      5,
      (u, v) => {
        const r = 0.12 + v * long * own;
        const w = (u - 0.5) * wide * Math.sin(Math.min(1, v * 1.15 + 0.12) * 2.75) * 1.1;
        const z = cup * v * v * long + 0.16 * (u - 0.5) ** 2 * wide + 0.03 * Math.sin(i * 3.1) * v;
        // Leaned back by 25 degrees.
        const [px, py] = [c * r - s * w, s * r + c * w];
        return [at[0] + px, at[1] + py * 0.9 + z * 0.42, at[2] + z * 0.9 - py * 0.42];
      },
      both,
    );
  }
}

export function plantGarden(
  kit: Kit,
  ground: Ground,
  height: (x: number, z: number) => number,
  right: number,
): void {
  const { plain, of, layer } = kit.stuff;
  const lean = isLean(kit.engine.context.quality.tier);
  const luck = random(12);
  const green = plain({
    baseColor: [0.13, 0.25, 0.05],
    roughness: 0.6,
    translucency: 0.35,
    sway: 0.5,
  });
  const leafy = plain({
    baseColor: [0.1, 0.2, 0.05],
    roughness: 0.5,
    translucency: 0.5,
    sway: 0.5,
  });
  const petal = (r: number, g: number, b: number) =>
    plain({ baseColor: [r, g, b], roughness: 0.65, translucency: 0.6, sway: 0.5 });
  const gold = plain({ baseColor: [0.75, 0.42, 0.03], roughness: 0.9, sway: 0.5 });
  const black = plain({ baseColor: [0.02, 0.015, 0.025], roughness: 0.8, sway: 0.5 });

  // Grass on the banks: short where one runs, long behind and hanging over the edge.
  const blades = [
    plain({ baseColor: [0.17, 0.27, 0.05], roughness: 0.6, translucency: 0.45, sway: 9 }),
    plain({ baseColor: [0.11, 0.2, 0.04], roughness: 0.6, translucency: 0.45, sway: 9 }),
    plain({ baseColor: [0.3, 0.31, 0.1], roughness: 0.7, translucency: 0.4, sway: 9 }),
  ];
  const kinds = blades.flatMap((material, i) => {
    const short = new Model();
    tuft(short.round(material), 9, 0.3, 0.2, 0.024, 3 + i);
    const long = new Model();
    tuft(long.round(material), 13, 1.05, 0.55, 0.036, 30 + i);
    return [
      { model: short, spots: [] as Spot[] },
      { model: long, spots: [] as Spot[] },
    ];
  });
  const sow = (long: boolean, x: number, y: number, z: number, size: number): void => {
    const k = Math.floor(luck() ** 1.5 * 3) * 2 + (long ? 1 : 0);
    kinds[k]!.spots.push([x, y, z, luck() * TAU, size]);
  };
  const thin = lean ? 1.8 : 1;
  for (const { x, w, y0, y1 } of ground.lawns) {
    const top = (px: number): number => y0 + ((y1 - y0) * (px - x)) / w;
    for (let px = x + 0.1; px < x + w; px += 0.13 * thin) {
      sow(false, px, top(px) - 0.03, -0.9 + luck() * 2.1, 0.7 + luck() * 0.5);
      if (luck() < 0.7) sow(false, px, top(px) - 0.12, 1.25 + luck() * 0.4, 0.9 + luck() * 0.9);
      if (luck() < 0.5) sow(true, px, top(px) - 0.08, -1.7 - luck() * 3.2, 0.6 + luck() * 0.8);
      // A few before the way, low enough to run behind.
      if (luck() < 0.05) sow(true, px, top(px) - 0.25, 1.55, 0.5 + luck() * 0.3);
    }
  }
  for (const { model, spots } of kinds)
    kit.many(model, spots, { far: 46, castsShadow: false, crease: 60 });

  // Heads: daisies, poppies, bluebells, dandelions gone to seed.
  const daisy = (h: number): Model => {
    const m = new Model();
    stalk(m.round(green), h, 0.085);
    const at: V3 = [0.13, h, 0.34];
    petals(m.round(petal(0.86, 0.85, 0.8)), at, 21, 1.15, 0.36, 0.05);
    ball(m.round(gold), at, [0.36, 0.34, 0.22], 18);
    return m;
  };
  const poppy = (h: number): Model => {
    const m = new Model();
    stalk(m.round(green), h, 0.06);
    const at: V3 = [0.13, h, 0.34];
    petals(m.round(petal(0.72, 0.045, 0.02)), at, 5, 1.2, 1.9, 0.55);
    ball(m.round(black), [at[0], at[1] + 0.08, at[2] + 0.18], [0.2, 0.2, 0.2], 12);
    return m;
  };
  const bell = (h: number): Model => {
    const m = new Model();
    stalk(m.round(green), h, 0.07);
    const blue = m.round(petal(0.17, 0.16, 0.62));
    for (let i = 0; i < 9; i++) {
      const y = h * (0.52 + 0.052 * i);
      const a = i * 2.2;
      const size = 1 - i * 0.07;
      turned(
        blue,
        [Math.sin(a) * 0.34 + 0.15, y - 0.42 * size, Math.cos(a) * 0.34 + 0.15],
        [
          [0, 0.3 * size],
          [0.05, 0.22 * size],
          [0.3, 0.2 * size],
          [0.5 * size, 0.09 * size],
          [0.55 * size, 0],
        ],
        10,
      );
    }
    return m;
  };
  const dock = (): Model => {
    const m = new Model();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + luck();
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [long, high] = [2 + luck(), 1.4 + luck() * 1.2];
      sheet(
        m.round(leafy),
        5,
        8,
        (u, v) => {
          const r = 0.1 + v * long;
          const wide = 0.85 * Math.sin(Math.min(1, v + 0.06) * 2.9) + 0.05;
          const w = (u - 0.5) * wide;
          const y = high * Math.sin(v * 2.1) + 0.3 * Math.abs(u - 0.5) + 0.05 * Math.sin(v * 24);
          return [c * r - s * w, y, s * r + c * w];
        },
        true,
      );
    }
    return m;
  };
  const beds: { model: Model; spots: Spot[] }[] = [
    { model: daisy(5.4), spots: [] },
    { model: daisy(3.8), spots: [] },
    { model: poppy(5), spots: [] },
    { model: poppy(6.6), spots: [] },
    { model: bell(5.4), spots: [] },
    { model: dock(), spots: [] },
    { model: dock(), spots: [] },
  ];
  const stand = (kind: number, x: number, y: number, z: number, size: number): void => {
    beds[kind]!.spots.push([x, y, z, (luck() - 0.5) * 0.9, size]);
  };
  // Behind the way, in drifts of one kind each.
  for (const { x, w, y0, y1 } of ground.lawns)
    for (let px = x + 0.8; px < x + w - 0.4; px += 0.9 + luck() * 1.3) {
      const drift = Math.floor(px / 17 + 300) % 3;
      const y = y0 + ((y1 - y0) * (px - x)) / w - 0.4;
      const z = -3 - luck() * 1.9;
      const kind =
        luck() < 0.3
          ? 5 + Math.floor(luck() * 2)
          : drift * 2 + (drift < 2 ? Math.floor(luck() * 2) : 0);
      stand(kind, px, y, z, 0.62 + luck() * 0.45);
    }
  for (let i = 0; i < (lean ? 240 : 460); i++) {
    const px = -16 + luck() * (right + 26);
    const pz = -15 - luck() ** 1.4 * 40;
    const y = height(px, pz);
    if (y < -3.6) continue;
    const drift = Math.floor((px + pz * 0.4) / 15 + 900) % 3;
    stand(
      luck() < 0.35 ? 5 : drift * 2 + (drift < 2 ? Math.floor(luck() * 2) : 0),
      px,
      y - 0.2,
      pz,
      0.8 + luck() * 0.7,
    );
  }
  for (const { model, spots } of beds) kit.many(model, spots, { far: 95, crease: 60 });

  // Bushes and trees: the far end of the garden.
  const bark = of("beechbark", 0xb0a898, { tiling: 0, sway: 0.4 });
  const crown = plain({
    baseColor: [1, 1, 0.92],
    layer: layer("twigs"),
    roughness: 1,
    cutout: 0.5,
    translucency: 0.9,
    sway: 0.3,
  });
  const brush = plain({
    baseColor: [0.9, 1, 0.8],
    layer: layer("brush"),
    roughness: 1,
    cutout: 0.5,
    translucency: 0.7,
    sway: 0.5,
  });
  const grown = (shape: number, bush: boolean, spots: Spot[], lod: number): void => {
    const level = (bush ? growBush(shape) : growTree(0, shape)).levels[lod]!;
    const matrices = new Float32Array(spots.length * 16);
    spots.forEach(([x, y, z, yaw, size], i) => {
      const [s, c] = [Math.sin(yaw) * size, Math.cos(yaw) * size];
      matrices.set([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
    });
    const transforms = kit.engine.createTransforms(spots.length);
    transforms.write(matrices);
    for (const [data, material] of [
      [level.wood, bark],
      [level.leaves, bush ? brush : crown],
    ] as const)
      if (data)
        kit.engine.addBatch({
          mesh: kit.engine.addMesh(data),
          material,
          transforms,
          instances: Uint32Array.from(spots, (_, i) => i),
          castsShadow: false,
        });
  };
  const at = (n: number, z0: number, z1: number, low: number, high: number): Spot[] =>
    Array.from({ length: n }, (_, i): Spot => {
      const px = -40 + ((i + luck() * 0.9) / n) * (right + 90);
      const pz = z0 + luck() * (z1 - z0);
      return [px, height(px, pz) - 0.6, pz, luck() * TAU, low + luck() * (high - low)];
    }).filter(([, y]) => y > -3.5);
  grown(0, true, at(26, -22, -48, 2.4, 4.4), 1);
  grown(1, true, at(26, -24, -56, 2.4, 4.6), 1);
  grown(0, false, at(16, -62, -100, 1.9, 3), 1);
  grown(1, false, at(16, -70, -120, 2, 3.4), 1);
}
