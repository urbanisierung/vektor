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
  Compound,
  compoundOf,
  Course,
  has,
  LINE_WATER_AT,
  Pit,
  pitOf,
  Plan,
  Prop,
  QUALIFIED,
  Session,
  Status,
  WATER_AT,
  Word,
} from "./index";
import { createTape } from "./tape";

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
  // A minute of twenty cars, twice: seconds here, longer on a busy computer.
}, 60_000);

test("the offsets are those of the crate", async () => {
  const draw = await readFile(file("../../../crates/formula/src/draw.rs"), "utf8");
  const lib = await readFile(file("../../../crates/formula/src/lib.rs"), "utf8");
  const command = await readFile(file("../../../crates/formula/src/command.rs"), "utf8");
  expect(there(draw, "at")).toEqual(Car);
  const { count, ...own } = there(draw, "own");
  expect(own).toEqual(Own);
  expect(OWN_AT + count!).toBe(WATER_AT);
  expect(there(draw, "status")).toEqual(Status);
  expect(there(draw, "course")).toEqual(Course);
  expect(there(command, "prop")).toEqual(Prop);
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
  expect(sim.floats[OWN_AT + Own.lap]).toBeGreaterThan(4);
});

test("the pit lane lies between its wall and the doors", async () => {
  const { facts, at, length } = openRoad(await load(), 0);
  const { pit, grid } = facts;
  expect(grid).toEqual({ first: 9, side: -1, step: 8, d: expect.closeTo(2.9, 3) });
  expect(Math.abs(pit.wallD)).toBeLessThan(Math.abs(pit.laneD));
  for (let i = 0; i < 10; i++) {
    const s = (pit.first + i * pit.step) % length;
    const answers = at([s, pit.boxD, s, pit.laneD]);
    expect(answers[6]).toBe(Surface.asphalt);
    expect(answers[ANSWER + 6]).toBe(Surface.asphalt);
  }
});

test("a weekend: qualifying gives the grid, the tyres are those of the setup", async () => {
  const sim = await load();
  sim.solo(0, 1, 0, 7);
  const desk = openDesk(sim);
  desk.setup(Compound.soft, 0);
  desk.sky(Plan.dry);
  desk.qualify(19, 0.5);
  desk.autopilot(true);
  for (let i = 0; i < 60 * 95 && sim.words[Word.phase] !== Phase.finished; i++) {
    sim.step();
    sim.view(1);
  }
  expect(sim.words[Word.phase]).toBe(Phase.finished);
  expect(sim.words[Word.session]).toBe(Session.qualify);
  expect(has(sim.words[Word.status + 1]!, Status.gone)).toBe(true);
  const places = Array.from(sim.words.subarray(Word.order, Word.order + 20));
  const best = places.map((car) => sim.floats[car * CAR_STRIDE + Car.best]!);
  expect(best).toEqual(best.toSorted((a, b) => a - b));
  desk.race(3, QUALIFIED, 19, 0.5);
  desk.hold(true);
  for (let i = 0; i < 600; i++) sim.step();
  desk.box(Compound.hard);
  sim.view(1);
  expect(sim.words[Word.phase]).toBe(Phase.lights);
  expect(sim.words[Word.course]).toBe(Course.hold);
  expect(Array.from(sim.words.subarray(Word.order, Word.order + 20))).toEqual(places);
  const own = sim.words[Word.status]!;
  expect([compoundOf(own), pitOf(own)]).toEqual([Compound.soft, Pit.called]);
  expect(sim.floats[LINE_WATER_AT]).toBe(0);
});

test("a tape keeps the best lap, knows the difference and survives being saved", async () => {
  const sim = await load();
  sim.solo(0, 1, 0, 7);
  const desk = openDesk(sim);
  const { length } = openRoad(sim, 0);
  desk.trial();
  desk.autopilot(true);
  const tape = createTape(sim, length);
  let kept = 0;
  for (let i = 0; i < 60 * 100 && !kept; i++) {
    sim.step();
    sim.view(1);
    kept += Number(tape.update());
  }
  expect(tape.time).toBeCloseTo(sim.floats[OWN_AT + Own.best]!, 4);
  const other = createTape(sim, length);
  expect(other.open(tape.save()!)).toBe(true);
  expect(createTape(sim, length + 9).open(tape.save()!)).toBe(false);
  for (let i = 0; i < 1200; i++) {
    sim.step();
    sim.view(1);
    tape.update();
    other.update();
  }
  const out = new Float32Array(9);
  expect(other.at(sim.floats[OWN_AT + Own.lap]! - tape.delta, out)).toBe(true);
  // The ghost of that moment is beside the car.
  expect(Math.hypot(out[0]! - sim.floats[0]!, out[2]! - sim.floats[2]!)).toBeLessThan(4);
  expect(Math.abs(tape.delta)).toBeLessThan(3);
});
