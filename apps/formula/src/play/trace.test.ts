import { readFile } from "node:fs/promises";
import { LAYOUT, lapOf, openDesk, openRoad, Own, OWN_AT, Word } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { behind, createTrace, EVERY, most } from "./trace";

const wasm = new URL("../../../../packages/formula-wasm/dist/sim.wasm", import.meta.url);

test("whole laps of the computer: times as the sim has them, and the loss adds up to their difference", async () => {
  const sim = await loadSim(await readFile(wasm), LAYOUT);
  sim.solo(0, 1, 0, 1);
  const desk = openDesk(sim);
  const { length } = openRoad(sim, 0);
  const trace = createTrace(length);
  const run = (laps: number): void => {
    desk.trial();
    desk.autopilot(true);
    for (let done = 0, i = 0; done < laps && i < 60 * 400; i++) {
      sim.step();
      sim.view(1);
      if (!trace.update(sim.floats, sim.words)) continue;
      done++;
      expect(trace.last!.lap.time).toBe(sim.floats[OWN_AT + Own.last]);
      expect(lapOf(sim.words[Word.cars]!)).toBeGreaterThan(1);
    }
  };
  run(1);
  const first = trace.last!;
  expect(first.best).toBeNull();
  const { lap } = first;
  const end = lap.clock.length - 1;
  expect(Math.abs(lap.clock[end]! - lap.time)).toBeLessThan(0.3);
  expect(end * EVERY).toBeLessThan(length);
  for (let i = 1; i <= end; i++) expect(lap.clock[i]).toBeGreaterThanOrEqual(lap.clock[i - 1]!);
  expect(Math.max(...lap.speed)).toBeGreaterThan(75);
  expect(Math.min(...lap.speed)).toBeGreaterThan(10);
  expect(Math.min(...lap.feet)).toBeLessThan(-0.5);
  // Another session begins anew; its second lap is held against its first.
  run(2);
  const both = trace.last!;
  expect(both.best).not.toBeNull();
  expect(both.best).not.toBe(both.lap);
  expect(Math.abs(behind(both, end) - (both.lap.time - both.best!.time))).toBeLessThan(0.1);
  const worst = most(both, 1);
  expect(worst.seconds).toBeGreaterThanOrEqual(0);
});
