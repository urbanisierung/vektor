/** The country around the circuit, out of open map and height data: crates/formula/tool/country.py. */
import { breathe, inTurn } from "@vektor/shell";
import type { Part, Stage } from "../part";
import { carve, createBridge, planBridge } from "../road/bridge";
import { layPoints, sinkUnder } from "../road/lay";
import { carveTunnel, createTunnel, planTunnel } from "../road/tunnel";
import { SURFACES } from "../surfaces";
import { heightAt, prepare, Taken } from "../venue/ground";
import { cityOf, createCity } from "./city";
import { createEdge } from "./edge";
import { RIVIERA } from "./riviera";
import { createGround } from "./ground";
import { createHouses } from "./houses";
import { fetchFile, readCountry, readLand } from "./read";
import { readFar } from "@vektor/shell/far";
import { createHarbour } from "./harbour";
import { createSea } from "./sea";
import { createTerraces, layTerraces } from "./terraces";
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
  await breathe();
  const taken = prepare(road, circuit.venue, ground);
  const bridge = circuit.crossing && planBridge(road, circuit.crossing);
  sinkUnder(layPoints(road, 2, bridge?.tight), ground);
  if (bridge) {
    carve(bridge, ground);
    createBridge(engine, ground, bridge);
  }
  if (circuit.terraces) createTerraces(engine, layTerraces(road, ground, circuit.terraces));
  if (circuit.tunnel) {
    const gallery = planTunnel(road, circuit.tunnel);
    carveTunnel(gallery, ground);
    createTunnel(engine, gallery);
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
  await breathe();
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
  const make = async (name: string, by: () => void | Promise<void>): Promise<void> => {
    if (!without.includes(name)) await inTurn(by);
  };
  const treeLevel = stage.params.has("trees") ? Number(stage.params.get("trees")) : null;
  await make("trees", () => createTrees(engine, all, height, treeLevel, free, look));
  await make("houses", () =>
    createHouses(engine, all.houses, all.pylons, height, free, SURFACES, look?.houses, look?.roofs),
  );
  const { city } = all;
  if (city)
    await make("houses", () =>
      createCity(
        engine,
        city,
        height,
        free,
        SURFACES,
        look?.city === "riviera" ? RIVIERA : cityOf(look?.towers, look?.town),
      ),
    );
  await make("roads", () => createRoads(engine, all.roads, height, free, look?.towers?.streets));
  await make("water", () => createWater(engine, all.water, look?.water, look?.ponds));
  if (look?.edge) await make("water", () => createEdge(engine, all.water, look.edge!));
  let sea: Part | null = null;
  await make("sea", () => {
    if (all.sea !== undefined)
      sea = createSea(engine, all.sea, all.surf ?? [], Bands, look?.offshore ?? {});
  });
  await make("bales", () =>
    createBales(engine, { ...ground, cover: all.cover }, all.fields, height),
  );
  if (!all.quays || without.includes("harbour")) return sea ?? { update() {} };
  await breathe();
  const harbour = createHarbour(engine, ground, all.sea ?? 0, all.quays, look?.boats ?? []);
  const waves = sea as Part | null;
  return {
    update(dt, time, cues) {
      waves?.update(dt, time, cues);
      harbour.update(dt, time, cues);
    },
  };
}
