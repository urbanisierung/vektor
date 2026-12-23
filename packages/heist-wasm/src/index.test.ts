import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadSim, SOLID_STRIDE } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { LAYOUT, SEATS } from "./index";

const squash = (text: string) => text.replace(/[\s,;]|\/\/.*/g, "");

const load = async () =>
  loadSim(await readFile(new URL("../dist/sim.wasm", import.meta.url)), LAYOUT);

// The test script builds these first: compiling can take minutes and must not count as test time.
const example = (name: string, ...args: string[]) =>
  execFileSync(
    fileURLToPath(new URL(`../../../target/release/examples/${name}`, import.meta.url)),
    args,
    {
      encoding: "utf8",
    },
  );

test("the module matches the layout and runs a match of bots", async () => {
  const sim = await load();
  expect(sim.seats).toBe(SEATS);
  expect(sim.solids.length).toBe(sim.solidCount * SOLID_STRIDE);
  sim.solo(SEATS - 1, 1, 0, 1);
  for (let i = 0; i < 600; i++) sim.step();
  sim.view(0.5);
  expect(sim.floats.length).toBe(LAYOUT.floats); // memory did not grow
  expect(sim.floats.every(Number.isFinite)).toBe(true);
});

test("the browser computes the server's bits", async () => {
  const native = example("heist_soak", "3600");
  expect((await load()).soakHash(3600)).toBe(Number(native));
}, 30_000);

test("museum.ts is what the crate prints", async () => {
  const native = example("museum");
  const checkedIn = await readFile(new URL("museum.ts", import.meta.url), "utf8");
  expect(squash(checkedIn)).toBe(squash(native));
}, 30_000);
