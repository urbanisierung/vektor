import { readFileSync } from "node:fs";
import { CHUNKS, loadCity } from "@vektor/wayleave-wasm";
import { expect, test, vi } from "vite-plus/test";
import type { Setup } from "../game";
import { TOWNS } from "../towns";
import type { Sky } from "../view/sky";
import { createTraffic } from "./index";
import { buildShapes } from "./shapes";
import { LANES, THINGS, thingsFor } from "./table";

vi.mock("@vektor/engine", () => ({ isLean: () => true }));

const wasm = readFileSync(
  new URL("../../../../packages/wayleave-wasm/dist/sim.wasm", import.meta.url),
);

/** What the crowd was given last, patch by patch. */
const stage = async (town: string, eye: number[], target: number[], days: number) => {
  const city = await loadCity(wasm);
  TOWNS[town]!(city);
  for (let i = 0; i < days * 60; i++) city.step();
  city.refresh();
  const patches: { data: Float32Array; count: number }[] = [];
  const crowd = {
    clock: 0,
    night: 0,
    add(data: Float32Array) {
      const patch = {
        data,
        count: data.length / 8,
        write: (_: Float32Array, n: number) => (patch.count = n),
        remove: () => patches.splice(patches.indexOf(patch), 1),
      };
      patches.push(patch);
      return patch;
    },
    keep() {},
  };
  const engine = {
    camera: { position: eye, target },
    context: { quality: { tier: "low" } },
    addCrowd: () => crowd,
  };
  const places = Array.from({ length: CHUNKS * CHUNKS }, () => ({
    version: 0,
    trees: new Float32Array(0),
    cars: new Float32Array(0),
  }));
  const setup = {
    engine,
    city,
    still: true,
    params: new URLSearchParams("jam=0.4"),
  } as unknown as Setup;
  const sky = { hour: 11, lamps: 0 } as Sky;
  const traffic = createTraffic(setup, sky, { places });
  await traffic.settle();
  for (let i = 0; i < 3; i++) traffic.update(1 / 60, 0);
  return patches;
};

test("a full street that is looked at from near by has cars that drive one by one", async () => {
  const patches = await stage("moving", [-1235, 52, -165], [-1262, 16, -200], 150);
  const driving = patches[1]!;
  expect(driving.count).toBeGreaterThan(30);
  const bits = new Uint32Array(driving.data.buffer);
  for (let i = 0; i < driving.count; i++) {
    const at = i * 8;
    for (let k = 0; k < 7; k++) expect(Number.isFinite(driving.data[at + k])).toBe(true);
    expect(bits[at + 7]! >>> 24).toBe(1);
    expect((bits[at + 7]! >> 16) & 255).toBeLessThan(THINGS.length);
  }
});

/** Triangles of everything within reach, as far as the detail says: walls hide nobody, so it is too many. */
test("on a phone a view into the full main street costs less than a third of the picture's budget", async () => {
  const eye = [-1272, 27, -193];
  const patches = await stage("moving", eye, [-1180, 16, -201], 150);
  const shapes = buildShapes(true);
  const things = thingsFor(true);
  let sum = 0;
  for (const { data, count } of patches) {
    const bits = new Uint32Array(data.buffer);
    for (let i = 0; i < count; i++) {
      const [at, info] = [i * 8, bits[i * 8 + 7]!];
      const id = (info >> 16) & 255;
      const lane = info >>> 24 === 0 ? LANES[id]! : null;
      const [x, z] = [data[at]! - eye[0]!, data[at + 2]! - eye[2]!];
      const far = Math.hypot(x, z);
      // The view goes east, and is less than 100 degrees wide on a phone held sideways.
      if (x < 0.64 * far) continue;
      const { levels } = things[lane ? lane.things[0]!.thing : id]!;
      const level = levels.find((l) => far <= l.to);
      if (level) sum += (lane?.density ?? 1) * (shapes[level.shape]!.indices.length / 3);
    }
  }
  expect(sum).toBeGreaterThan(5000);
  expect(sum).toBeLessThan(100_000);
});
