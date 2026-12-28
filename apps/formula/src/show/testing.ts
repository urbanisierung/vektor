/** For tests: the real circuit, as the page builds it. */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { LAYOUT, openRoad } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { readCountry, readLand } from "../land/read";
import { layTerraces } from "../land/terraces";
import { carveTunnel, planTunnel } from "../road/tunnel";
import { prepare, Taken } from "../venue/ground";
import { CIRCUITS } from "../circuits";
import { createAir } from "./air";

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
async function open(folder: string, name: string): Promise<ArrayBuffer> {
  const file = await readFile(at(`../../public/${folder}/${name}.bin`));
  const bytes = file[0] === 0x1f ? gunzipSync(file) : file;
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function circuit(track = 0) {
  const { folder, venue, barriers, crossing, terraces, tunnel } = CIRCUITS[track]!;
  const sim = await loadSim(
    await readFile(at("../../../../packages/formula-wasm/dist/sim.wasm")),
    LAYOUT,
  );
  const road = openRoad(sim, track);
  const ground = readLand(await open(folder, "land"));
  const taken = prepare(road, venue, ground);
  if (terraces) layTerraces(road, ground, terraces);
  if (tunnel) carveTunnel(planTunnel(road, tunnel), ground);
  const { trees } = readCountry(await open(folder, "country"), ground.side);
  const half = ((ground.side - 1) * ground.spacing) / 2;
  const cell = (v: number): number => Math.round((v + half) / ground.spacing);
  const free = (x: number, z: number, reach: number): boolean =>
    [
      [0, 0],
      [reach, 0],
      [-reach, 0],
      [0, reach],
      [0, -reach],
    ].every(([a, b]) => taken[cell(z + b!) * ground.side + cell(x + a!)] === Taken.free);
  const air = createAir(road, ground, venue, { trees, free }, crossing);
  return { sim, road, ground, venue, barriers, air };
}
