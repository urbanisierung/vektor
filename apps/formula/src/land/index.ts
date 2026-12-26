/** The country around the circuit, out of open map and height data: crates/formula/tool/country.py. */
import type { Part, Stage } from "../part";
import { layPoints, sinkUnder } from "../road/lay";
import { SURFACES } from "../surfaces";
import { heightAt, prepare, Taken } from "../venue/ground";
import { createGround } from "./ground";
import { createHouses } from "./houses";
import { fetchFile, readCountry, readFar, readLand } from "./read";
import { createBales, createRoads, createWater } from "./things";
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
  sinkUnder(layPoints(road), ground);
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

  createGround(engine, ground, all, readFar(far!), taken, circuit.look?.ground);
  // For stills: `without=trees,houses` finds out what costs or hides something.
  const without = stage.params.get("without")?.split(",") ?? [];
  const make = (name: string, by: () => void): void => {
    if (!without.includes(name)) by();
  };
  const treeLevel = stage.params.has("trees") ? Number(stage.params.get("trees")) : null;
  make("trees", () => createTrees(engine, all, height, treeLevel, free, circuit.look?.leaves));
  make("houses", () =>
    createHouses(engine, all.houses, all.pylons, height, free, SURFACES, circuit.look?.houses),
  );
  make("roads", () => createRoads(engine, all.roads, height, free));
  make("water", () => createWater(engine, all.water));
  make("bales", () => createBales(engine, { ...ground, cover: all.cover }, all.fields, height));
  return { update() {} };
}
