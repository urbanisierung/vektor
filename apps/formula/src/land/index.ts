/** The country around the circuit, out of open map and height data: crates/formula/tool/country.py. */
import type { Part, Stage } from "../part";
import { carve, createBridge, planBridge } from "../road/bridge";
import { layPoints, sinkUnder } from "../road/lay";
import { SURFACES } from "../surfaces";
import { heightAt, prepare, Taken } from "../venue/ground";
import { createCity } from "./city";
import { createEdge } from "./edge";
import { createGround } from "./ground";
import { createHouses } from "./houses";
import { fetchFile, readCountry, readFar, readLand } from "./read";
import { createSea } from "./sea";
import { Bands, createBales, createRoads, createWater } from "./things";
import { createTrees } from "./trees";

export async function createLand(stage: Stage): Promise<Part> {
  const { engine, road, circuit } = stage;
  const [land, country, far] = await Promise.all(
    ["land", "country", "far"].map((name) =>
      fetchFile(`${import.meta.env.BASE_URL}${circuit.folder}/${name}.bin`),
    ),
  );
  const ground = readLand(land!);
  const { side, spacing } = ground;
  const all = readCountry(country!, side);
  const taken = prepare(road, circuit.venue, ground);
  const bridge = circuit.crossing && planBridge(road, circuit.crossing);
  sinkUnder(layPoints(road, 2, bridge?.tight), ground);
  if (bridge) {
    carve(bridge, ground);
    createBridge(engine, ground, bridge);
  }
  stage.ground = ground;

  const half = ((side - 1) * spacing) / 2;
  const at = (x: number, z: number): number =>
    taken[Math.round((z + half) / spacing) * side + Math.round((x + half) / spacing)] ?? Taken.free;
  const free = (x: number, z: number, reach = 2): boolean =>
    [
      [0, 0],
      [reach, 0],
      [-reach, 0],
      [0, reach],
      [0, -reach],
    ].every(([a, b]) => at(x + a!, z + b!) === Taken.free);
  const height = (x: number, z: number): number => heightAt(ground, x, z);
  stage.growth = { trees: all.trees, free };

  const { look } = circuit;
  createGround(
    engine,
    ground,
    all,
    readFar(far!),
    taken,
    look?.ground,
    look?.rows,
    look?.far,
    look?.snow,
  );
  // For stills: `without=trees,houses` finds out what costs or hides something.
  const without = stage.params.get("without")?.split(",") ?? [];
  const make = (name: string, by: () => void): void => {
    if (!without.includes(name)) by();
  };
  const treeLevel = stage.params.has("trees") ? Number(stage.params.get("trees")) : null;
  make("trees", () => createTrees(engine, all, height, treeLevel, free, look));
  make("houses", () =>
    createHouses(engine, all.houses, all.pylons, height, free, SURFACES, look?.houses, look?.roofs),
  );
  const { city } = all;
  if (city)
    make("houses", () =>
      createCity(engine, city, height, free, SURFACES, look?.towers, look?.town),
    );
  make("roads", () => createRoads(engine, all.roads, height, free, look?.towers?.streets));
  make("water", () => createWater(engine, all.water, look?.water, look?.ponds));
  if (look?.edge) make("water", () => createEdge(engine, all.water, look.edge!));
  let sea: Part | null = null;
  make("sea", () => {
    if (all.sea !== undefined)
      sea = createSea(engine, all.sea, all.surf ?? [], Bands, look?.offshore ?? {});
  });
  make("bales", () => createBales(engine, { ...ground, cover: all.cover }, all.fields, height));
  return sea ?? { update() {} };
}
