import { createLights, LIGHT_FLOATS, MAX_LIGHTS } from "@vektor/engine";
import { readFileSync } from "node:fs";
import { openRoad } from "@vektor/formula-wasm";
import { describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { readLand } from "../land/read";
import { fillsOf, lampsOf } from "./floodlights";
import { clearOf, groupsIn, prepare } from "./ground";
import { chooseShadows, mastsOf } from "./masts";
import { TRIBUNE_DEPTH } from "./places";
import { BAY, outOf, spotAt } from "./plan";

const wasm = readFileSync(
  new URL(import.meta.resolve("@vektor/formula-wasm/sim.wasm")),
) as Uint8Array<ArrayBuffer>;
const lit = CIRCUITS.map((it, i) => [it.folder, i] as const).filter(
  ([, i]) => CIRCUITS[i]!.venue.masts,
);
describe.each(lit)("%s at night", async (folder, index) => {
  const { instance } = await WebAssembly.instantiate(wasm, {});
  const land = readFileSync(new URL(`../../public/${folder}/land.bin`, import.meta.url));
  const file = readLand(land.buffer.slice(land.byteOffset, land.byteOffset + land.byteLength));
  (instance.exports as { track_file(track: number): number }).track_file(index);
  (instance.exports as { desk(): number }).desk();
  const road = openRoad({ exports: instance.exports } as never, index);
  const { venue } = CIRCUITS[index]!;
  prepare(road, venue, file);
  const masts = mastsOf(road, file, venue);
  const roofs = lampsOf(file, 2);

  test("the engine has room for all lamps", () => {
    const all = masts.length + roofs.length + fillsOf(road, file, venue).length;
    expect(all).toBeLessThan(MAX_LIGHTS - 16);
  });

  test("masts stand outside of all walls and not in a stand", () => {
    for (const mast of masts) {
      expect(clearOf(road, mast.x, mast.z)).toBeGreaterThan(1.5);
      for (const g of groupsIn(file)) {
        const [x, z] = outOf(g, 0, TRIBUNE_DEPTH[g.tribune.kind] / 2);
        const far = Math.hypot(mast.x - x, mast.z - z);
        expect(far, `${g.tribune.s}`).toBeGreaterThan(
          Math.min((g.bays * BAY) / 2, TRIBUNE_DEPTH[g.tribune.kind] / 2),
        );
      }
    }
  });

  test("no piece of road is dark", () => {
    const met = [
      ...masts.map(({ at }) => [at[0], at[2]] as const),
      ...roofs.map(
        ({ position: [x, , z], direction: [a, , c], far }) => [x + a * far, z + c * far] as const,
      ),
    ];
    for (let s = 0; s < road.length; s += 10) {
      const { x, z } = spotAt(road, s, 0.01);
      const near = Math.min(...met.map(([a, b]) => Math.hypot(a - x, b - z)));
      expect(near, `at ${s}`).toBeLessThan(50);
    }
  });
});

test("shadows come from the nearest masts", () => {
  const { data } = createLights();
  for (let i = 0; i < 6; i++) data[(2 + i) * LIGHT_FLOATS] = i * 40;
  chooseShadows({ data, count: 8 }, 2, 6, 2, [90, 0, 0]);
  const flagged = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => data[i * LIGHT_FLOATS + 13] === 1);
  expect(flagged).toEqual([4, 5]);
  chooseShadows({ data, count: 8 }, 2, 6, 2, [0, 0, 0]);
  expect(data[5 * LIGHT_FLOATS + 13]).toBe(0);
});
