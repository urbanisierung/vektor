import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import * as contract from "./index";
import { Ended, LAYOUT, openCity, openPilot, options, Plane, toControls, World } from "./index";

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
  sim.solo(0, 1, options(0, contract.Aircraft.light, true), 1);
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

test("the offsets are those of draw.rs", async () => {
  const source = await readFile(file("../../../crates/hudson/src/draw.rs"), "utf8");
  const modules = { at: contract.Plane, word: contract.World, flag: contract.Flag };
  for (const [name, here] of Object.entries(modules)) {
    const body = source.match(new RegExp(`pub mod ${name} \\{([^}]*)\\}`))![1]!;
    const there = [...body.matchAll(/const (\w+): \w+ = (\d+);/g)].map(([, key, value]) => [
      key!.toLowerCase().replace(/_(.)/g, (_, c: string) => c.toUpperCase()),
      Number(value),
    ]);
    expect(Object.fromEntries(there)).toEqual(here);
  }
});

test("the tasks are those of tasks.rs", async () => {
  const source = await readFile(file("../../../crates/hudson/src/tasks.rs"), "utf8");
  const machines = { K: 1, H: 2, W: 4 } as Record<string, number>;
  const places = [
    "NEW_YORK",
    "KARLSRUHE",
    "ALLGAEU",
    "DOLOMITES",
    "VENICE",
    "MONT_BLANC",
    "COSTA_BRAVA",
    "BARCELONA",
    "COMO",
    "CINQUE_TERRE",
    "LATIUM",
    "JUNGFRAU",
    "MATTERHORN",
    "RIVIERA",
    "LORELEY",
    "COLOGNE",
    "AMSTERDAM",
    "ILE_DE_FRANCE",
    "ETRETAT",
    "MONT_SAINT_MICHEL",
  ];
  const tasks = source.matchAll(
    /[ .]task\(\s*([A-Z_]+),\s*"([\w-]+)",\s*Kind::(\w+),\s*([KHW| ]+),/g,
  );
  const there = [...tasks].map(([, place, id, kind, who]) => ({
    id,
    kind: kind!.toLowerCase(),
    machines: who!.split(" | ").reduce((sum, w) => sum + machines[w]!, 0),
    place: places.indexOf(place!),
  }));
  expect(there).toEqual(contract.TASKS);
});

test("the page chooses the aircraft and moves it", async () => {
  const sim = await load();
  sim.solo(0, 1, options(2, contract.Aircraft.heli, true));
  const pilot = openPilot(sim);
  pilot.wind(5, 0, 0, 0);
  pilot.put(10, 300, 20, 1);
  sim.view(1);
  expect(Array.from(sim.floats.subarray(Plane.pos, Plane.pos + 3))).toEqual([10, 300, 20]);
  expect(sim.floats[Plane.heading]).toBeCloseTo(1);
  expect(sim.floats[Plane.wind]).toBeCloseTo(5);
  expect(sim.words[World.aircraft]).toBe(contract.Aircraft.heli);
  expect(sim.words[World.flags]! & contract.Flag.real).toBe(1);
  pilot.aircraft(contract.Aircraft.sea);
  sim.view(1);
  expect(sim.words[World.aircraft]).toBe(contract.Aircraft.sea);
});

test("every landing says where it is, also that of a place that is not loaded", async () => {
  const sim = await load();
  for (const [index, { id, kind }] of contract.TASKS.entries()) {
    const site = contract.siteOf(sim, index);
    if (kind === "landing") expect(site, id).not.toBeNull();
    if (site) expect(site.radius, id).toBeGreaterThan(20);
  }
  const jfk = contract.siteOf(sim, 1)!;
  expect([jfk.x, jfk.z, jfk.heading, jfk.from.y]).toEqual([16_464, 11_174, 301, 170]);
  expect(contract.siteOf(sim, 0)).toBeNull();
  expect(contract.siteOf(sim, 9999)).toBeNull();
});
