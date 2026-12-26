/** The land around the circuit, from open height data. */
import type { Part, Stage } from "../part";
import { prepare } from "../venue/ground";
import { readLand } from "./read";
import { SURFACES } from "../surfaces";
import { GROUND } from "../road/surfaces";

export async function createLand(stage: Stage): Promise<Part> {
  const { engine, track, road } = stage;
  const answer = await fetch(`${import.meta.env.BASE_URL}${track}/land.bin`);
  if (!answer.ok) throw new Error(`The land around ${track} did not load (${answer.status}).`);
  const ground = readLand(await answer.arrayBuffer());
  prepare(road, track, ground);
  stage.ground = ground;
  const { side, spacing, heights } = ground;
  const grass = (r: number, g: number, b: number, size = 1) =>
    engine.addMaterial({
      baseColor: [r, g, b],
      roughness: 1,
      layer: SURFACES["turf"]!,
      tiling: 1 / (GROUND.layers["turf"]! * size),
    });
  const half = ((side - 1) * spacing) / 2;
  engine.setTerrain({
    side,
    spacing,
    min: [-half, -half],
    heights,
    cover: new Uint8Array(side * side),
    layers: [
      grass(1, 1, 1),
      grass(0.32, 0.42, 0.4, 3),
      engine.addMaterial({ baseColor: [0.3, 0.29, 0.27], roughness: 0.95 }),
      engine.addMaterial({ baseColor: [0.8, 0.82, 0.85], roughness: 0.9 }),
    ],
    // Metres above the start line, clockwise from north: the Tauern, the Mur's valley, the Alps to the south.
    beyond: {
      reach: 24000,
      peaks: [1500, 1100, 500, 700, 1100, 1300, 1000, 1400],
      snow: 1350,
      layers: { low: 0, wood: 1, steep: 2, high: 3 },
    },
  });
  return { update() {} };
}
