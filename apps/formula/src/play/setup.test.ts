import { readFile } from "node:fs/promises";
import { Car, Help, LAYOUT, openDesk, Own, OWN_AT } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { fit, frontShare, MIDDLE, READY, readyOf, ROWS, type Setup, turned } from "./setup";

const wasm = new URL("../../../../packages/formula-wasm/dist/sim.wasm", import.meta.url);

test("steps stay on whole steps and within the ends, and every one has a word", () => {
  for (const { step, says } of ROWS) {
    let v = -1;
    const said = new Set<string>();
    for (let i = 0; i < 50; i++, v = turned(v, 1, step)) said.add(says(v));
    expect(v).toBe(1);
    expect(said.has("undefined")).toBe(false);
    expect(said.size).toBe(2 / step + 1);
  }
});

test("three ready ones, each of them found again", () => {
  expect(READY.map(([, , setup]) => readyOf(setup))).toEqual([0, 1, 2]);
  expect(readyOf({ ...MIDDLE, exit: 1 })).toBe(-1);
});

test("the car has what was set, and the share on the screen is the sim's", async () => {
  const sim = await loadSim(await readFile(wasm), LAYOUT);
  sim.solo(0, 1, 0, 1);
  const desk = openDesk(sim);
  fit(
    desk,
    {
      ...MIDDLE,
      front: -0.5,
      rear: -1,
      height: -0.5,
      springs: 0.5,
      brakes: 0.2,
      entry: 0.5,
      exit: -0.5,
    },
    2,
  );
  desk.trial();
  sim.step();
  sim.view(1);
  const own = (at: number): number => sim.floats[OWN_AT + at]!;
  expect([Own.wing, Own.rearWing, Own.height, Own.springs].map(own)).toEqual([-0.5, -1, -0.5, 0.5]);
  expect([Own.diffEntry, Own.diffExit].map(own)).toEqual([0.5, -0.5]);
  expect(own(Own.brakesSet)).toBeCloseTo(0.2);
  expect(frontShare(0.2)).toBe(`${(own(Own.frontBrakes) * 100).toFixed(1)} %`);
});

/** A sim with this setup, alone, strict, the computer's best driver at the wheel: who leaves little on the road. */
async function alone(track: number, sky: number, setup: Setup, fuel = 0) {
  const sim = await loadSim(await readFile(wasm), LAYOUT);
  sim.solo(0, 1, track, 3);
  const desk = openDesk(sim);
  desk.sky(sky);
  desk.strict(1);
  fit(desk, setup, sky ? 4 : 1, fuel);
  desk.driver(0, 1, 1);
  desk.race(4, 0, 0, 1);
  desk.autopilot(true);
  return { sim, desk, floats: sim.floats };
}
/** Seconds of a flying lap, the mean of three. */
async function lap(track: number, sky: number, setup: Setup): Promise<number> {
  const { sim, floats } = await alone(track, sky, setup);
  const times: number[] = [];
  for (let i = 0; i < 60 * 600 && times.length < 4; i++) {
    sim.step();
    sim.view(1);
    const last = floats[OWN_AT + Own.last]!;
    if (last > 0 && last !== times.at(-1)) times.push(last);
  }
  expect(times).toHaveLength(4);
  return (times[1]! + times[2]! + times[3]!) / 3;
}

test.each([
  // By the order in crates/formula/src/track.rs: a fast one, one of many bends, one between walls; then the same in the rain.
  ["Mojave, dry", 11, 0, 1],
  ["North Sea, dry", 7, 0, 0],
  ["Riviera, dry", 10, 0, 2],
  ["Mojave, rain", 11, 2, 2],
  ["North Sea, rain", 7, 2, 2],
  ["Riviera, rain", 10, 2, 2],
])("the ready setup that says so is the fastest: %s", async (_, track, sky, best) => {
  const times: number[] = [];
  for (const [, , setup] of READY) times.push(await lap(track, sky, setup));
  expect(times.indexOf(Math.min(...times)), times.map((t) => t.toFixed(2)).join(", ")).toBe(best);
});

/** On a straight at `from` m/s the computer lets go: what these hands do within a second. */
async function second(setup: Partial<Setup>, from: number, x: number, y: number) {
  const { sim, desk, floats } = await alone(2, 0, { ...MIDDLE, ...setup });
  desk.help(Help.rack);
  // Warm tyres, little fuel.
  desk.trial();
  desk.autopilot(true);
  for (let i = 0; i < 6000; i++) {
    sim.step();
    sim.view(1);
    const [v, across] = [floats[Car.speed]!, Math.abs(floats[Car.across]!)];
    if (v > from && v < from + 1 && across < 0.02 && floats[OWN_AT + Own.throttle]! > 0.9) break;
  }
  desk.autopilot(false);
  const nose = () => {
    const [a, b, c, d] = floats.subarray(Car.rot, Car.rot + 4) as unknown as number[];
    return Math.atan2(2 * (a! * c! + d! * b!), 1 - 2 * (a! * a! + b! * b!));
  };
  const before = nose();
  /** Ticks until a rear wheel stands. */
  let holds = 60;
  let apart = 0;
  for (let i = 0; i < 60; i++) {
    sim.setControls({ x, y, buttons: 0, yaw: 0, pitch: 0 });
    sim.step();
    sim.view(1);
    if (floats[Car.along + 2]! < -4) holds = Math.min(holds, i);
    apart = Math.max(apart, Math.abs(floats[Car.spin + 2]! - floats[Car.spin + 3]!));
  }
  return { holds, apart, turned: Math.abs(Math.sin(nose() - before)) };
}

/** kg at the start of a race. */
const tank = async (fuel: number) => {
  const { sim, floats } = await alone(0, 0, MIDDLE, fuel);
  sim.step();
  sim.view(1);
  return floats[Car.fuel]!;
};

test("brakes, differential and fuel do what their rows say", async () => {
  // More at the front: the rear wheels lock later.
  const back = await second({ brakes: -1 }, 70, 0, -0.8);
  const front = await second({ brakes: 1 }, 70, 0, -0.8);
  expect(front.holds).toBeGreaterThan(back.holds + 5);
  // Tight: the rear wheels turn as one, and the car turns less.
  for (const [key, y] of [
    ["entry", -0.3],
    ["exit", 0.6],
  ] as const) {
    const [open, locked] = [
      await second({ [key]: -1 }, 50, 0.08, y),
      await second({ [key]: 1 }, 50, 0.08, y),
    ];
    expect(locked.apart, key).toBeLessThan(open.apart * 0.5);
    expect(locked.turned, key).toBeLessThan(open.turned);
  }
  expect((await tank(1)) / (await tank(-1))).toBeCloseTo(1.1 / 0.9, 2);
});
