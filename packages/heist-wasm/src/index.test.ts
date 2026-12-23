import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { loadSim, SOLID_STRIDE } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { LAYOUT, SEATS } from "./index";

const load = async () =>
  loadSim(await readFile(new URL("../dist/sim.wasm", import.meta.url)), LAYOUT);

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
  const native = execFileSync(
    "cargo",
    ["run", "--quiet", "--release", "--locked", "-p", "heist", "--example", "soak", "3600"],
    { encoding: "utf8" },
  );
  expect((await load()).soakHash(3600)).toBe(Number(native));
}, 120_000);

test("museum.ts is what the crate prints", async () => {
  const squash = (text: string) => text.replace(/[\s,;]|\/\/.*/g, "");
  const native = execFileSync(
    "cargo",
    ["run", "--quiet", "--release", "--locked", "-p", "heist", "--example", "museum"],
    { encoding: "utf8" },
  );
  const checkedIn = await readFile(new URL("museum.ts", import.meta.url), "utf8");
  expect(squash(checkedIn)).toBe(squash(native));
}, 120_000);
