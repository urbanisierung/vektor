import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { Ended, LAYOUT, openCity, Plane, toControls, World } from "./index";

const file = (path: string) => new URL(path, import.meta.url);
const load = async () => loadSim(await readFile(file("../dist/sim.wasm")), LAYOUT);
const data = async (path: string) => gunzipSync(await readFile(file(`../../newyork/data/${path}`)));

test("the city stands in the sim, and its memory stays where it is", async () => {
  const sim = await load();
  const city = openCity(sim);
  city.land(await data("land.bin"));
  for (let column = 17; column <= 21; column++)
    for (let row = 16; row <= 20; row++)
      city.tile(column, row, await data(`tiles/${column}_${row}.bin`));
  expect(sim.floats.length).toBe(LAYOUT.floats);
  // The Empire State Building.
  expect(city.top(-1321, -2048)).toBeGreaterThan(350);
  expect(city.ground(-1321, -2048)).toBeLessThan(40);
  expect(city.ground(-5500, 6500)).toBe(0);
});

test("it flies, turns and ends in the water", async () => {
  const sim = await load();
  sim.solo(0, 1, 0, 1);
  const controls = { x: 0, y: 0, yaw: 0, pitch: 0, buttons: 0 };
  toControls({ roll: 0.3, pitch: 0, rudder: 0, throttle: 0.65 }, controls);
  sim.setControls(controls);
  for (let i = 0; i < 60; i++) sim.step();
  sim.view(1);
  expect(sim.floats[Plane.bank]).toBeGreaterThan(0.1);
  expect(sim.floats[Plane.airspeed]).toBeGreaterThan(40);
  toControls({ roll: 0, pitch: -0.15, rudder: 0, throttle: 0.2 }, controls);
  sim.setControls(controls);
  let ended = 0;
  for (let i = 0; i < 1800 && !ended; i++) {
    sim.step();
    sim.view(1);
    ended = sim.words[World.ended]!;
  }
  expect(ended).toBe(Ended.water);
});

test("browser and server compute the same bits", async () => {
  const sim = await load();
  const soak = fileURLToPath(file("../../../target/release/examples/hudson_soak"));
  expect(sim.soakHash(3600)).toBe(Number(execFileSync(soak, ["3600"], { encoding: "utf8" })));
});
