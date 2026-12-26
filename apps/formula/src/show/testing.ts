/** For tests: the real circuit, as the page builds it. */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { LAYOUT, openRoad } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { readCountry, readLand } from "../land/read";
import { prepare, Taken } from "../venue/ground";
import { VENUES } from "../venue/tracks";
import { createAir } from "./air";

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
async function open(name: string): Promise<ArrayBuffer> {
  const file = await readFile(at(`../../public/spielberg/${name}.bin`));
  const bytes = file[0] === 0x1f ? gunzipSync(file) : file;
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function circuit() {
  const sim = await loadSim(
    await readFile(at("../../../../packages/formula-wasm/dist/sim.wasm")),
    LAYOUT,
  );
  const road = openRoad(sim, 0);
  const ground = readLand(await open("land"));
  const taken = prepare(road, "spielberg", ground);
  const { trees } = readCountry(await open("country"), ground.side);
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
  const venue = VENUES["spielberg"]!;
  const air = createAir(road, ground, venue, { trees, free });
  return { sim, road, ground, venue, air };
}
