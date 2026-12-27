/** The sea to the horizon, and what stands and lies far out in it. */
import { type Engine, isLean, type MeshData } from "@vektor/engine";
import type { Look } from "../circuits/circuit";
import type { Part } from "../part";
import { Kit, paint, type Stuff } from "../venue/kit";
import { type Bands, dense } from "./things";

/** Metres; the engine's own sea goes no further. */
const HORIZON = 15000;
const WHITE = paint([0.7, 0.72, 0.74], 0.5);
const YELLOW = paint([0.7, 0.42, 0.03], 0.6);

/** A sheet from the first corner to the second, `cells` a side, so that what depends on the distance is right along it. */
export function sheet(
  [x0, z0]: readonly [number, number],
  [x1, z1]: readonly [number, number],
  y: number,
  cells = 1,
): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let k = 0; k <= cells; k++)
    for (let i = 0; i <= cells; i++)
      vertices.push(x0 + ((x1 - x0) * i) / cells, y, z0 + ((z1 - z0) * k) / cells, 0, 1, 0, 0, 0);
  for (let k = 0; k < cells; k++)
    for (let i = 0; i < cells; i++) {
      const p = k * (cells + 1) + i;
      indices.push(p, p + cells + 1, p + 1, p + 1, p + cells + 1, p + cells + 2);
    }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

const mill = (kit: Kit): void => {
  kit.of(YELLOW).lathe(
    [0, 0, 0],
    [
      [3.4, -4],
      [3.4, 17],
    ],
    8,
  );
  kit.of(WHITE).lathe(
    [0, 0, 0],
    [
      [2.9, 17],
      [1.9, 92],
    ],
    8,
  );
  kit.of(WHITE).box([0, 93.5, 1.5], [4.2, 4.2, 12]);
};
/** Around its hub, which is the origin. */
const rotor = (kit: Kit): void => {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const at = (r: number, side: number): [number, number, number] => [
      s * r + c * side,
      c * r - s * side,
      0,
    ];
    const blade = [at(1, -1.4), at(1, 1.4), at(14, 3.4), at(58, 0.5), at(58, -0.3), at(14, -0.8)];
    kit.of(WHITE).facing(blade, [0, 0, 1]);
    kit.of(WHITE).facing(blade, [0, 0, -1]);
  }
};
/** Waits for the tide before the harbour: along x, 190 m. */
const freighter =
  (hull: Stuff) =>
  (kit: Kit): void => {
    const deck = 9;
    kit.of(hull).walls(
      [
        [-92, -14],
        [70, -14],
        [96, 0],
        [70, 14],
        [-92, 14],
      ],
      { from: -2, to: deck, bottom: false },
    );
    kit.of(paint([0.2, 0.07, 0.05], 0.8)).flat(
      [
        [-92, -14],
        [70, -14],
        [96, 0],
        [70, 14],
        [-92, 14],
      ],
      deck,
    );
    kit.of(WHITE).box([-78, deck + 11, 0], [16, 22, 26]);
    kit.of(hull).box([-86, deck + 26, 0], [7, 9, 7]);
    for (let i = 0; i < 4; i++) kit.of(YELLOW).box([-46 + i * 30, deck + 9, 0], [2.4, 18, 2.4]);
    for (let i = 0; i < 5; i++) kit.of(WHITE).box([-56 + i * 30, deck + 1.6, 0], [20, 3.2, 20]);
  };

type Offshore = NonNullable<Look["offshore"]>;

export function createSea(
  engine: Engine,
  level: number,
  surf: readonly number[][],
  Lines: new () => Bands,
  { clarity = [0.42, 0.6, 0.55], colour = [0.02, 0.045, 0.045], mills = [], ships = [] }: Offshore,
): Part {
  if (isLean(engine.context.quality.tier)) {
    // As in `createWater`: a phone gets no waves, but light on it and lines of surf.
    const transforms = engine.createTransforms(1);
    transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    engine.addBatch({
      mesh: engine.addMesh(
        sheet([-HORIZON * 2, -HORIZON * 2], [HORIZON * 2, HORIZON * 2], level, 24),
      ),
      material: engine.addMaterial({ baseColor: colour, roughness: 0.32 }),
      transforms,
      instances: new Uint32Array([0]),
      castsShadow: false,
    });
    const foam = new Lines();
    for (const [width, ...line] of surf) {
      const points = dense(
        line.map((v) => v / 10),
        12,
      );
      // Each comes to a point.
      const half = width! / 20;
      foam.add(points, -half, half, 2, () => level, 0.12);
    }
    foam.build(engine, engine.addMaterial({ baseColor: [0.62, 0.66, 0.66], roughness: 0.9 }));
  } else
    engine.addWater({
      mesh: sheet([-HORIZON, -HORIZON], [HORIZON, HORIZON], level),
      kind: "sea",
      clarity,
    });

  const put = (build: (kit: Kit) => void, spots: readonly number[][]) => {
    if (!spots.length) return null;
    const matrices = new Float32Array(spots.length * 16);
    spots.forEach(([x, y, z, yaw], i) => {
      const [c, s] = [Math.cos(yaw!), Math.sin(yaw!)];
      matrices.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x!, y!, z!, 1], i * 16);
    });
    const transforms = engine.createTransforms(spots.length);
    transforms.write(matrices);
    const kit = new Kit(true);
    build(kit);
    for (const { stuff, vertices, indices } of kit.pieces()) {
      const { surface: _, repeat: __, ...as } = stuff;
      engine.addBatch({
        mesh: engine.addMesh({ vertices, indices }),
        material: engine.addMaterial(as),
        transforms,
        instances: Uint32Array.from({ length: spots.length }, (_x, i) => i),
        castsShadow: false,
      });
    }
    return { transforms, matrices };
  };
  /** They all look into the wind. */
  const facing = Math.atan2(engine.environment.wind[0], engine.environment.wind[1]) + Math.PI;
  put(
    mill,
    mills.map(([x, z]) => [x, level, z, facing]),
  );
  const turning = put(
    rotor,
    mills.map(([x, z]) => [
      x - Math.sin(facing) * 6,
      level + 93.5,
      z - Math.cos(facing) * 6,
      facing,
    ]),
  );
  const hulls = [paint([0.03, 0.05, 0.1], 0.6), paint([0.22, 0.035, 0.025], 0.6)] as const;
  hulls.forEach((hull, k) =>
    put(
      freighter(hull),
      ships.filter((_, i) => i % 2 === k).map(([x, z, yaw = 0]) => [x, level, z, yaw]),
    ),
  );
  if (!turning) return { update() {} };
  const { transforms, matrices } = turning;
  const [c, s] = [Math.cos(facing), Math.sin(facing)];
  return {
    update(_, time) {
      for (let i = 0; i < mills.length; i++) {
        const a = time * 1.05 + i * 2.4;
        const [u, v] = [Math.cos(a), Math.sin(a)];
        const o = i * 16;
        matrices[o] = c * u;
        matrices[o + 1] = v;
        matrices[o + 2] = -s * u;
        matrices[o + 4] = -c * v;
        matrices[o + 5] = u;
        matrices[o + 6] = s * v;
      }
      transforms.write(matrices);
    },
  };
}
