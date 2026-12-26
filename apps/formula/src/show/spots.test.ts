import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { LAYOUT, openRoad } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { readCountry, readLand } from "../land/read";
import { prepare, Taken } from "../venue/ground";
import { spotAt } from "../venue/plan";
import { VENUES } from "../venue/tracks";
import { createAir } from "./air";
import { lineUp } from "./spots";

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
async function open(name: string): Promise<ArrayBuffer> {
  const file = await readFile(at(`../../public/spielberg/${name}.bin`));
  const bytes = file[0] === 0x1f ? gunzipSync(file) : file;
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** The real circuit, as the page builds it. */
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

test("cameras hand the cars on around the whole lap, and see them", async () => {
  const { road, ground, venue, air } = await circuit();
  const before = performance.now();
  const { takes, covers } = lineUp(road, ground, venue, air);
  console.log(`${Math.round(performance.now() - before)} ms, covers ${covers.toFixed(3)}`);
  expect(covers).toBeGreaterThan(0.95);
  for (const list of takes) {
    console.log(
      list
        .map(
          (t) =>
            `${Math.round(t.from)}-${Math.round(t.to)}${t.camera.tower ? "T" : ""}@${Math.round(t.camera.s)}${t.camera.side > 0 ? "r" : "l"}`,
        )
        .join(" "),
    );
    expect(list.length).toBeGreaterThan(8);
    for (const { camera, from, to, sees } of list) {
      expect(sees[0]).toBeLessThanOrEqual(from + 0.1);
      expect(sees[1]).toBeGreaterThanOrEqual(to - 0.1);
      for (let s = from; s < to; s += 7) {
        const car = spotAt(road, s, 0.01);
        expect(
          air.clear(camera.x, camera.y, camera.z, car.x, car.y + 0.5, car.z, camera.tower ? 4 : 2),
        ).toBe(true);
      }
    }
  }
  // Three laps, three programmes.
  const [a, b] = takes.map((list) => new Set(list.map((t) => t.camera)));
  expect([...b!].filter((c) => a!.has(c)).length).toBeLessThan(b!.size * 0.4);
});

test("nothing is seen through a wood, a stand or a bridge", async () => {
  const { road, air, venue } = await circuit();
  const { s, side, behind } = venue.tribunes[0]!;
  const back = spotAt(road, s, (side === "left" ? -1 : 1) * (behind + 60));
  const car = spotAt(road, s, 0.01);
  expect(air.clear(back.x, back.y + 5, back.z, car.x, car.y + 0.5, car.z)).toBe(false);
  // From above the bridge down to the other side of it.
  const [here, there] = [spotAt(road, 640 - 12, 0.01), spotAt(road, 640 + 12, 0.01)];
  expect(air.clear(here.x, here.y + 14, here.z, there.x, there.y + 0.5, there.z)).toBe(false);
  expect(air.clear(here.x, here.y + 3, here.z, there.x, there.y + 0.5, there.z)).toBe(true);
});
