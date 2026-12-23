// @ts-expect-error the client has no Node types, the test runs in Node
import { readFile } from "node:fs/promises";
import { loadSim } from "@vektor/shell";
import { LAYOUT } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { runToWall } from "./stage";

test("the still of the wall-run really gets onto the wall", async () => {
  const file = new URL("../../../packages/tag-wasm/dist/sim.wasm", import.meta.url);
  const sim = await loadSim(await readFile(file), LAYOUT);
  const on = runToWall(sim, 5);
  if (!on) console.info(sim.floats.slice(0, 16));
  expect(on).toBe(true);
});
