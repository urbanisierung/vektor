/** The garden by the pond, on a clear morning. */
import { isLean, type MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { ball, turned } from "../look/forms";
import { type Kit, Model } from "../look/kit";
import { hills, smooth } from "../look/noise";
import { buildGround } from "./garden/banks";
import { plantGarden } from "./garden/flowers";
import type { Theme } from "./types";

/** Height of the pond. */
export const POND = -4.1;
const SIDE = 257;
const SPACING = 1.25;
const FROM = [-36, -290] as const;

/** Where the bank is low the pond opens up behind it: from, to. */
const COVES = [
  [64, 83],
  [174, 191],
  [202, 219],
] as const;

/** Land behind the pond: a bank, a meadow, hills. */
function height(x: number, z: number): number {
  const cove = Math.max(
    ...COVES.map(([a, b]) => smooth(a - 7, a + 2, x) * smooth(b + 7, b - 2, x)),
  );
  const shore = -9.5 - 15 * cove + 3.6 * hills(x * 0.045, 3, 2) + 1.2 * hills(x * 0.17, 8, 4);
  const inland = shore - z;
  const bed = POND - 3.2 + 0.5 * hills(x * 0.2, z * 0.2, 7);
  const meadow =
    POND +
    1.2 +
    4.4 * smooth(0, 34, inland) +
    9 * smooth(30, 160, inland) +
    1.6 * hills(x * 0.03, z * 0.03, 11) * smooth(4, 40, inland);
  return bed + (meadow - bed) * smooth(-3.4, 2.6, inland);
}

const sheetAt = (y: number, x0: number, x1: number, z0: number, z1: number): MeshData => ({
  vertices: new Float32Array(
    [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ].flatMap(([x, z]) => [x!, y, z!, 0, 1, 0, 0.05, 0.02]),
  ),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

/** What people have left standing about: a can, a fence, the house one wants to get to. */
function things(kit: Kit): void {
  const { of, plain, glow } = kit.stuff;
  const zinc = of("metal", 0xc2ccd0, { metallic: 0.75 });
  const white = of("board", 0xf2f0e6);
  const m = new Model();
  // A watering can on the meadow's edge.
  const at: V3 = [75, height(75, -31) - 0.3, -31];
  turned(
    m.round(zinc),
    at,
    [
      [0, 0],
      [0, 4],
      [0.25, 4.12],
      [0.5, 4],
      [7.6, 3.7],
      [7.7, 3.85],
      [7.9, 3.85],
      [8, 3.7],
      [8, 3.4],
      [6, 3.4],
      [6, 0],
    ],
    48,
  );
  const spout: V3[] = [
    [at[0] + 3.4, at[1] + 1.4, at[2]],
    [at[0] + 6, at[1] + 3, at[2] + 0.4],
    [at[0] + 10.4, at[1] + 9.4, at[2] + 1],
  ];
  m.round(zinc).pipe(spout, 0.62, 18);
  ball(m.round(zinc), spout[2]!, [1.7, 1.2, 1.7], 24);
  m.round(zinc).pipe(
    Array.from({ length: 15 }, (_, i): V3 => {
      const a = (i / 14) * 3.4 - 0.2;
      return [at[0] - 2 - Math.sin(a) * 4.6, at[1] + 5.4 - Math.cos(a) * 4, at[2]];
    }),
    0.24,
    10,
  );
  // The fence, one board as wide as three kettles.
  for (let i = 0; i < 74; i++) {
    const x = -44 + i * 4.6;
    const z = -58 + 5 * hills(x * 0.02, 1, 21);
    const y = height(x, z);
    const h = 15 + hills(x, 2, 22) * 0.5;
    m.flat(white).prism(
      [
        [-1.6, -2],
        [1.6, -2],
        [1.6, h - 1.6],
        [0, h],
        [-1.6, h - 1.6],
      ],
      [x, y, z],
      [Math.cos(0.02 * hills(x, 5, 1)), Math.sin(0.03 * hills(x, 6, 1)), 0],
      [-Math.sin(0.03 * hills(x, 6, 1)), Math.cos(0.02 * hills(x, 5, 1)), 0],
      0.22,
    );
    for (const up of [4, 10]) m.flat(white).box([x, y + up, z - 0.6], [2.35, 0.7, 0.3], 0.05);
  }
  // The house, far away and home.
  const wall = of("clay", 0xf0e2c4, { tiling: 0.03 });
  const tiles = of("clay", 0xb0573c, { tiling: 0.05 });
  const [hx, hz] = [228, -165];
  const hy = height(hx, hz) - 3;
  m.flat(wall).prism(
    [
      [-34, 0],
      [34, 0],
      [34, 42],
      [0, 74],
      [-34, 42],
    ],
    [hx, hy, hz],
    [1, 0, 0],
    [0, 1, 0],
    30,
  );
  for (const side of [-1, 1])
    m.flat(tiles).prism(
      [
        [0, 74],
        [0, 77.5],
        [side * 39, 41],
        [side * 39, 37.5],
      ],
      [hx, hy, hz],
      [1, 0, 0],
      [0, 1, 0],
      33,
    );
  m.flat(of("brick", 0xb87a60, { tiling: 0.08 })).box([hx + 17, hy + 72, hz + 6], [5, 16, 5], 0.3);
  const warm = glow(1.3, 0.8, 0.35);
  const frame = plain({ baseColor: [0.2, 0.32, 0.3], roughness: 0.6 });
  for (const [x, y] of [
    [-17, 14],
    [17, 14],
    [-14, 36],
    [14, 36],
    [0, 56],
  ] as const) {
    m.flat(warm).box([hx + x, hy + y, hz + 30.2], [4.4, 5.6, 0.2]);
    for (const d of [-6.8, 6.8])
      m.flat(frame).box([hx + x + d, hy + y, hz + 30.6], [2.1, 6, 0.3], 0.1);
    m.flat(white).box([hx + x, hy + y, hz + 30.5], [0.25, 5.6, 0.2]);
    m.flat(white).box([hx + x, hy + y + 0.8, hz + 30.5], [4.4, 0.25, 0.2]);
  }
  kit.place(m, true, 45);
}

export const garden: Theme = {
  carrier(kit, mover) {
    // A swing: a board on two ropes, from a branch out of sight.
    const model = new Model();
    const oak = kit.stuff.of("board", 0xd2ae7c);
    const rope = kit.stuff.plain({ baseColor: [0.5, 0.38, 0.22], roughness: 0.95 });
    model.flat(oak).box([mover.w / 2, -0.13, 0], [mover.w / 2, 0.13, 1], 0.035);
    for (const x of [0.22, mover.w - 0.22]) {
      model.round(rope).pipe(
        [
          [x, 0.02, -0.7],
          [x, 26, -1.4],
        ],
        0.055,
        7,
      );
      ball(model.round(rope), [x, -0.32, -0.7], [0.13, 0.13, 0.13], 10);
    }
    return model;
  },
  build(kit, level) {
    const { engine } = kit;
    const { environment, lens } = engine;
    const lean = isLean(engine.context.quality.tier);
    const l = Math.hypot(-0.62, 0.6, 0.42);
    environment.sun.direction = [-0.62 / l, 0.6 / l, 0.42 / l];
    environment.sun.color = [4.3, 3.65, 2.7];
    environment.sky = 3.7;
    environment.exposure = 1.05;
    environment.fogColor = [0, 0, 0];
    environment.fogDensity = 0.0009;
    environment.rain = environment.wetness = 0;
    environment.clouds = 0.32;
    environment.wind = [2.4, 0.6];
    environment.mist = { density: 0.004, height: POND + 0.4, depth: 2 };
    lens.lit = [0.02, 0.01, -0.02];
    lens.saturation = 0.1;
    lens.contrast = 0.06;

    const heights = new Float32Array(SIDE * SIDE);
    const cover = new Uint8Array(SIDE * SIDE);
    const density = new Uint8Array(SIDE * SIDE);
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) {
        const [x, z] = [FROM[0] + i * SPACING, FROM[1] + j * SPACING];
        const o = j * SIDE + i;
        const y = (heights[o] = height(x, z));
        cover[o] = y < POND + 0.5 ? 1 : 0;
        density[o] = y > POND + 0.2 ? 230 : y > POND - 1.6 ? 120 : 0;
      }
    const { of } = kit.stuff;
    engine.setTerrain({
      side: SIDE,
      spacing: SPACING,
      min: FROM,
      heights,
      cover,
      halved: true,
      layers: [of("turf", 0xdfe8c4), of("trodden", 0x9a8a72)],
    });
    engine.setGrass({
      density,
      kinds: [
        { height: 1.9, color: [0.17, 0.25, 0.055], flowers: [0.75, 0.7, 0.3], dry: 0.12, reeds: 5 },
        { height: 1.2, color: [0.12, 0.17, 0.05], reeds: 5 },
      ],
    });
    engine.addWater({
      mesh: sheetAt(POND, -120, 380, -16, 60),
      kind: "still",
      clarity: [0.5, 0.68, 0.55],
    });
    const ground = buildGround(kit, level);
    plantGarden(kit, ground, height, level.right);
    things(kit);

    /** Down that drifts by, seen against the light. */
    const seeds = lean ? 10 : 26;
    const seed = new Model();
    ball(
      seed.round(
        kit.stuff.plain({ baseColor: [0.9, 0.9, 0.85], roughness: 1, emissive: [0.25, 0.25, 0.2] }),
      ),
      [0, 0, 0],
      [0.035, 0.035, 0.035],
      6,
    );
    const first = kit.mover(seed, seeds, false);
    return {
      update(_dt, time, x, y) {
        for (let i = 0; i < seeds; i++) {
          const span = 26;
          const drift = (i * 7.31 + time * (0.5 + 0.05 * (i % 7)) - x + 1e4) % span;
          kit.put(
            first + i,
            x - span / 2 + drift,
            y - 4 + ((i * 3.77) % 9) + 0.5 * Math.sin(time * 0.7 + i),
            -4 + ((i * 1.93) % 6),
          );
        }
      },
    };
  },
};
