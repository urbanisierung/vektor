import { readFile } from "node:fs/promises";
import { expect, test } from "vite-plus/test";
import { Box, BoxKind, BOX_STRIDE, Button, loadSim, packInput, PARTS, Tel } from "./index";

const load = async () => loadSim(await readFile(new URL("../dist/sim.wasm", import.meta.url)));

test("packInput matches the Rust bit layout", () => {
  expect(packInput(-1, 1, 0, Button.handbrake)).toBe(0x01_00_ff_81);
});

test("throttle moves the local car, seen through the memory views", async () => {
  const sim = await load();
  sim.view(1);
  const z = sim.transforms[14] ?? 0;
  sim.setInput(packInput(0, 1, 0, 0));
  for (let i = 0; i < 600; i++) sim.step();
  sim.view(1);
  expect(sim.transforms.byteLength).toBeGreaterThan(0); // memory did not grow
  expect(sim.transforms[14]).toBeLessThan(z - 1); // yaw 0 faces -Z
  expect(sim.telemetry[Tel.active]).toBe(1);
  expect(sim.transforms[PARTS * 16]).toBe(0); // slot 1 is empty
});

test("the level comes through", async () => {
  const sim = await load();
  let ramps = 0;
  for (let i = 0; i < sim.boxCount; i++) {
    if (sim.boxes[i * BOX_STRIDE + Box.kind] === BoxKind.ramp) ramps++;
  }
  expect(ramps).toBe(3);
});
