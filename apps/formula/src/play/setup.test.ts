import { readFile } from "node:fs/promises";
import { LAYOUT, openDesk, Own, OWN_AT } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { fit, frontShare, MIDDLE, READY, readyOf, ROWS, turned } from "./setup";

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
  fit(desk, { ...READY[1]![2], entry: 0.5, exit: -0.5 }, 2);
  desk.trial();
  sim.step();
  sim.view(1);
  const own = (at: number): number => sim.floats[OWN_AT + at]!;
  expect([Own.wing, Own.rearWing, Own.height, Own.springs].map(own)).toEqual([-0.5, -1, -0.5, 0.5]);
  expect([Own.diffEntry, Own.diffExit].map(own)).toEqual([0.5, -0.5]);
  expect(own(Own.brakesSet)).toBeCloseTo(0.2);
  expect(frontShare(0.2)).toBe(`${(own(Own.frontBrakes) * 100).toFixed(1)} %`);
});
