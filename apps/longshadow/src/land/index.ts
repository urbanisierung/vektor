import type { Engine, MeshData } from "@vektor/engine";
import type { Sim } from "@vektor/shell";
import { Hero, stands, type Valley } from "@vektor/longshadow-wasm";
import type { Part } from "../game";
import type { Steps } from "../steps";
import { createRuns } from "./runs";
import { groundMaterials } from "./covers";
import { buildPlants } from "./plants";
import { createMeadow } from "./plants/meadow";
import { streamMeshes } from "./water";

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

/** The ground, its plants and the water. */
export function* buildLand(
  engine: Engine,
  sim: Pick<Sim, "words" | "floats">,
  valley: Valley,
): Steps<Part> {
  const layers = groundMaterials(engine);
  const { side, spacing, heights, cover } = valley;
  const from = (-(side - 1) * spacing) / 2;
  engine.setTerrain({
    side,
    spacing,
    halved: engine.context.quality.tier === "phone",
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
  yield;
  createMeadow(engine, valley);
  yield;
  yield* buildPlants(engine, valley);
  yield;

  // `LAKE`, `TARN` and `SEA_LEVEL` in crates/longshadow/src/map.rs.
  engine.addWater({ mesh: sheet(-840, -65, -362, 285, 28), kind: "still", clarity: PEAT });
  engine.addWater({ mesh: sheet(332, -616, 488, -504, 214), kind: "still", clarity: MELT });
  const { rivers, falls } = streamMeshes(valley.streams);
  const stretches = [
    ...rivers.map(({ mesh, part }) => ({
      part,
      water: engine.addWater({ mesh, kind: "river", clarity: MELT }),
    })),
    ...falls.map(({ mesh, part }) => ({ part, water: engine.addWater({ mesh, kind: "fall" }) })),
  ];
  engine.addWater({ mesh: sheet(-15000, 600, 15000, 15000, 0), kind: "sea" });
  const runs = createRuns(stretches, (part) => stands(sim, part));
  // For stills: `held=0.5` stops every stream half way.
  const fixed = new URLSearchParams(location.search).get("held");
  return {
    update(dt) {
      // The grass leans away from Tam.
      for (let c = 0; c < 3; c++) engine.bend[c] = sim.floats[Hero.pos + c]!;
      engine.bend[3] = 0.8;
      if (fixed === null) runs(dt);
      else for (const { water } of stretches) water.held = Number(fixed);
    },
  };
}
