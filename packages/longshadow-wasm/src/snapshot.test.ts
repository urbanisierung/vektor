import { readFile } from "node:fs/promises";
import { loadSim, preparedMemory, type Sim } from "@vektor/shell";
import { expect, test, vi } from "vite-plus/test";
import { LAYOUT, openValley, Place } from "./index";

vi.setConfig({ testTimeout: 30_000 });

const wasm = () => readFile(new URL("../dist/sim.wasm", import.meta.url));

/** 300 steps from the same start: everything the client reads, and a save. */
function play(sim: Sim) {
  const valley = openValley(sim);
  sim.solo(0, 1, Place.haverley, 7);
  sim.setControls({ x: 0.3, y: 1, buttons: 0, yaw: 1, pitch: 0 });
  for (let i = 0; i < 300; i++) sim.step();
  sim.view(1);
  return {
    save: valley.save(),
    floats: new Uint32Array(sim.floats.slice().buffer),
    words: sim.words.slice(),
    solids: new Uint32Array(sim.solids.slice().buffer),
    heights: new Uint32Array(valley.heights.slice().buffer),
  };
}

test("a copy of a prepared module's memory plays bit for bit like one that prepared itself", async () => {
  const built = await loadSim(await wasm(), LAYOUT);
  let copied = 0;
  const copy = await loadSim(await wasm(), LAYOUT, async (module) => {
    const memory = await preparedMemory(module);
    copied = memory.byteLength;
    return memory;
  });
  expect(copied).toBeGreaterThan(1e6);
  expect(play(copy)).toEqual(play(built));
});

test("without a copy it prepares itself", async () => {
  const sim = await loadSim(await wasm(), LAYOUT, async () => null);
  expect(openValley(sim).heights.length).toBe(1025 * 1025);
});
