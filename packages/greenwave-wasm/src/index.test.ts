import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import {
  Button,
  Car,
  CAR_STRIDE,
  CueKind,
  gearOf,
  LAYOUT,
  lightAt,
  openDesk,
  openLate,
  Own,
  Phase,
  placeOf,
  Word,
} from "./index";

const file = (path: string) => new URL(path, import.meta.url);
const load = async () => loadSim(await readFile(file("../dist/sim.wasm")), LAYOUT);

/** The plain numbers in a module of constants. */
const there = (source: string, name: string) => {
  const from = source.indexOf(`pub mod ${name} {`);
  const body = source.slice(from, source.indexOf("\n}", from));
  const pairs = [...body.matchAll(/const (\w+): \w+ = (\d+);/g)].map(([, key, value]) => [
    key!.toLowerCase().replace(/_(.)/g, (_, c: string) => c.toUpperCase()),
    Number(value),
  ]);
  return Object.fromEntries(pairs) as Record<string, number>;
};

test("browser and server compute the same bits", async () => {
  const sim = await load();
  const soak = fileURLToPath(file("../../../target/release/examples/greenwave_soak"));
  expect(sim.soakHash(3600)).toBe(Number(execFileSync(soak, ["3600"], { encoding: "utf8" })));
});

test("the offsets are those of the crate", async () => {
  const draw = await readFile(file("../../../crates/greenwave/src/draw.rs"), "utf8");
  const lib = await readFile(file("../../../crates/greenwave/src/lib.rs"), "utf8");
  expect(there(draw, "at")).toEqual(Car);
  const { carsAt: _, ...words } = Word;
  expect(there(draw, "word")).toEqual(words);
  expect(there(lib, "button")).toEqual(Button);
  expect(there(lib, "cue")).toEqual(CueKind);
});

test("a race is started and driven, and the first light is green", async () => {
  const sim = await load();
  sim.solo(0, 1, 0, 7);
  const desk = openDesk(sim);
  desk.race(5, 0.5);
  desk.autopilot(true);
  sim.step();
  sim.view(1);
  expect(sim.words[Word.count]).toBe(6);
  expect(placeOf(sim.words[Word.carsAt]!)).toBe(5);
  for (let i = 0; i < 60 * 12; i++) sim.step();
  sim.view(1);
  expect(sim.words[Word.phase]).toBe(Phase.race);
  expect(gearOf(sim.words[Word.carsAt]!)).toBeGreaterThan(1);
  expect(sim.floats[Car.s]).toBeGreaterThan(60);
  expect(sim.floats[CAR_STRIDE + Car.s]).toBeGreaterThan(60);
  expect(sim.floats[Own.time]).toBeCloseTo(9, 0);
  desk.put(1500, 40);
  sim.step();
  sim.view(1);
  expect(sim.floats[Car.s]).toBeGreaterThan(1499);
  const lights = [...sim.words.subarray(Word.lights, Word.carsAt)];
  const late = openLate(sim, 80);
  const first = sim.words[Word.first]!;
  for (let tick = 0; tick < 1500; tick += 1) {
    sim.step();
    sim.view(1);
    if (sim.words[Word.first] !== first) break;
    lights.forEach((_, i) =>
      expect(lightAt(late[first + i]!, sim.words[Word.race]!)).toBe(sim.words[Word.lights + i]),
    );
  }
});
