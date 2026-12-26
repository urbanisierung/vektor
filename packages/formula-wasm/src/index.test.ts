import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import {
  ANSWER,
  Button,
  Car,
  CAR_STRIDE,
  CueKind,
  gearOf,
  Help,
  lapOf,
  LAYOUT,
  openDesk,
  openRoad,
  Own,
  OWN_AT,
  Phase,
  placeOf,
  Surface,
  surfaceOf,
  Word,
} from "./index";

const file = (path: string) => new URL(path, import.meta.url);
const load = async () => loadSim(await readFile(file("../dist/sim.wasm")), LAYOUT);

/** The numbers in a module of constants. */
const there = (source: string, name: string) => {
  const body = source.match(new RegExp(`pub mod ${name} \\{([^}]*)\\}`))![1]!;
  const pairs = [...body.matchAll(/const (\w+): \w+ = (\d+);/g)].map(([, key, value]) => [
    key!.toLowerCase().replace(/_(.)/g, (_, c: string) => c.toUpperCase()),
    Number(value),
  ]);
  return Object.fromEntries(pairs) as Record<string, number>;
};

test("browser and server compute the same bits", async () => {
  const sim = await load();
  const soak = fileURLToPath(file("../../../target/release/examples/formula_soak"));
  expect(sim.soakHash(3600)).toBe(Number(execFileSync(soak, ["3600"], { encoding: "utf8" })));
});

test("the offsets are those of the crate", async () => {
  const draw = await readFile(file("../../../crates/formula/src/draw.rs"), "utf8");
  const lib = await readFile(file("../../../crates/formula/src/lib.rs"), "utf8");
  const command = await readFile(file("../../../crates/formula/src/command.rs"), "utf8");
  expect(there(draw, "at")).toEqual(Car);
  const { count, ...own } = there(draw, "own");
  expect(own).toEqual(Own);
  expect(OWN_AT + count!).toBe(LAYOUT.floats);
  expect(there(draw, "word")).toEqual(Word);
  expect(there(lib, "button")).toEqual(Button);
  expect(there(lib, "cue")).toEqual(CueKind);
  expect(there(command, "help")).toEqual(Help);
});

test("the road is the one of the car", async () => {
  const sim = await load();
  const road = openRoad(sim, 0);
  expect(road.length).toBeGreaterThan(4200);
  const [node] = road.nodes;
  const [x, y, z, , up, , surface] = road.at([0, 0, 0, node!.right.width + 0.3]);
  expect([x, y, z]).toEqual([...node!.pos]);
  expect(up).toBeGreaterThan(0.98);
  expect(surface).toBe(Surface.asphalt);
  expect(road.at([0, 0, 0, 30]).length).toBe(2 * ANSWER);
  const [d, speed] = road.ideal([100]);
  expect(Math.abs(d!)).toBeLessThan(node!.right.width);
  expect(speed).toBeGreaterThan(40);
});

test("a race is started and driven", async () => {
  const sim = await load();
  sim.solo(0, 1, 0, 7);
  const desk = openDesk(sim);
  desk.race(3, 4, 9, 0.5);
  desk.autopilot(true);
  sim.step();
  sim.view(1);
  expect(sim.words[Word.count]).toBe(10);
  expect(placeOf(sim.words[Word.cars]!)).toBe(4);
  for (let i = 0; i < 60 * 15; i++) sim.step();
  sim.view(1);
  expect(sim.words[Word.phase]).toBe(Phase.race);
  const own = sim.words[Word.cars]!;
  expect(lapOf(own)).toBe(1);
  expect(gearOf(own)).toBeGreaterThan(1);
  expect(surfaceOf(own, 0)).toBe(Surface.asphalt);
  expect(sim.floats[Car.speed]).toBeGreaterThan(20);
  expect(sim.floats[CAR_STRIDE + Car.speed]).toBeGreaterThan(20);
  expect(sim.floats[OWN_AT + Own.lap]).toBeGreaterThan(5);
});
