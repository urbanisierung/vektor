import type { Engine, MaterialId, MeshData } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { PLANT_STRIDE, type Valley } from "@vektor/longshadow-wasm";
import type { Part } from "../game";
import { createRuns } from "./runs";
import { streamMeshes } from "./water";

/** By `Cover`, linear. */
const COLORS = [
  [0.13, 0.15, 0.045],
  [0.07, 0.075, 0.03],
  [0.27, 0.25, 0.22],
  [0.45, 0.39, 0.28],
  [0.33, 0.15, 0.075],
  [0.42, 0.48, 0.55],
  [0.3, 0.24, 0.16],
  [0.75, 0.78, 0.82],
  [0.66, 0.64, 0.57],
  [0.3, 0.29, 0.26],
  [0.31, 0.28, 0.24],
  [0.27, 0.11, 0.06],
  [0.2, 0.18, 0.07],
  [0.08, 0.11, 0.035],
] as const;

const turn = (m: Mesher, profile: [number, number][], n: number) =>
  m.lathe(profile, n, [0, 0, 0], "y");

/** What is left of light after a metre of water: brown from the bogs, and fresh from the snow. */
const PEAT = [0.55, 0.72, 0.64] as const;
const MELT = [0.66, 0.8, 0.78] as const;

/** Level water between two corners. */
const sheet = (x0: number, z0: number, x1: number, z1: number, y: number): MeshData => ({
  vertices: new Float32Array(
    [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ].flatMap(([x, z]) => [x!, y, z!, 0, 1, 0, 0, 0]),
  ),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

/** By `PlantKind`: a trunk and a crown, or a stone. Only here so that the valley has its shape. */
function plainPlant(kind: number): { trunk: MeshData; crown: MeshData | null } {
  const trunk = new Mesher();
  const crown = new Mesher();
  if (kind === 4)
    turn(
      trunk,
      [
        [-0.5, 0.9],
        [0.3, 1.1],
        [0.9, 0.6],
        [1.1, 0.01],
      ],
      7,
    );
  else
    turn(
      trunk,
      kind === 3
        ? [
            [0, 0.2],
            [3, 0.1],
          ]
        : [
            [0, 0.42],
            [1, 0.3],
            [9, 0.12],
          ],
      6,
    );
  if (kind === 0)
    turn(
      crown,
      [
        [4, 0.1],
        [5.5, 3],
        [8.5, 4.2],
        [12, 3],
        [14, 0.1],
      ],
      9,
    );
  if (kind === 1)
    turn(
      crown,
      [
        [2.5, 0.1],
        [3, 2.6],
        [15, 0.05],
      ],
      8,
    );
  if (kind === 3)
    turn(
      crown,
      [
        [1.4, 0.1],
        [2, 1.6],
        [3.2, 1.9],
        [4.6, 0.1],
      ],
      8,
    );
  return { trunk: trunk.build(40), crown: crown.triangles > 0 ? crown.build(60) : null };
}

const CROWNS = [
  [0.09, 0.13, 0.03],
  [0.03, 0.06, 0.03],
  [0, 0, 0],
  [0.12, 0.14, 0.04],
] as const;

/** The ground, its plants and the water. */
export function createLand(engine: Engine, valley: Valley): Part {
  const layers: MaterialId[] = COLORS.map((baseColor) =>
    engine.addMaterial({ baseColor, roughness: 0.95 }),
  );
  const { side, spacing, heights, cover, plants } = valley;
  const from = (-(side - 1) * spacing) / 2;
  engine.setTerrain({
    side,
    spacing,
    min: [from, from],
    heights,
    cover,
    layers,
    beyond: {
      reach: 15000,
      // N, NE, E, SE, S, SW, W, NW. Low in the west-south-west, where the held sun stands.
      peaks: [900, 800, 520, 200, 0, 60, 110, 500],
      snow: 420,
      layers: { low: 0, wood: 1, steep: 2, high: 7 },
    },
  });

  const count = plants.length / PLANT_STRIDE;
  const transforms = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  const byKind: number[][] = [[], [], [], [], []];
  for (let i = 0; i < count; i++) {
    const [kind, x, y, z, yaw, scale] = plants.subarray(
      i * PLANT_STRIDE,
      (i + 1) * PLANT_STRIDE,
    ) as unknown as [number, number, number, number, number, number];
    const [s, c] = [Math.sin(yaw) * scale, Math.cos(yaw) * scale];
    matrices.set([c, 0, -s, 0, 0, scale, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
    byKind[kind]!.push(i);
  }
  transforms.write(matrices);
  const bark = engine.addMaterial({ baseColor: [0.11, 0.085, 0.06], roughness: 0.95 });
  const stone = engine.addMaterial({ baseColor: [0.3, 0.28, 0.25], roughness: 0.9 });
  byKind.forEach((which, kind) => {
    if (which.length === 0) return;
    const { trunk, crown } = plainPlant(kind);
    const instances = new Uint32Array(which);
    const mesh = engine.addMesh(trunk);
    engine.addBatch({ mesh, material: kind === 4 ? stone : bark, transforms, instances });
    if (!crown) return;
    const material = engine.addMaterial({ baseColor: CROWNS[kind]!, roughness: 0.9 });
    engine.addBatch({ mesh: engine.addMesh(crown), material, transforms, instances });
  });

  // `LAKE`, `TARN` and `SEA_LEVEL` in crates/longshadow/src/map.rs.
  engine.addWater({ mesh: sheet(-840, -65, -362, 285, 28), kind: "still", clarity: PEAT });
  engine.addWater({ mesh: sheet(332, -616, 488, -504, 214), kind: "still", clarity: MELT });
  const { rivers, falls } = streamMeshes(valley.streams);
  const stretches = [
    ...rivers.map((mesh) => ({
      mesh,
      water: engine.addWater({ mesh, kind: "river", clarity: MELT }),
    })),
    ...falls.map((mesh) => ({ mesh, water: engine.addWater({ mesh, kind: "fall" }) })),
  ];
  engine.addWater({ mesh: sheet(-15000, 600, 15000, 15000, 0), kind: "sea" });
  const { environment } = engine;
  const runs = createRuns(valley, stretches, environment.sun, () => (environment.night ?? 0) > 0);
  // For stills: `held=0.5` stops every stream half way.
  const fixed = new URLSearchParams(location.search).get("held");
  return {
    update(dt) {
      if (fixed === null) runs(dt);
      else for (const { water } of stretches) water.held = Number(fixed);
    },
  };
}
