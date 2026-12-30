// @ts-expect-error -- no node types in this package
import { readFile } from "node:fs/promises";
import type { Devices } from "@vektor/engine";
import { BOX_STRIDE, Box, BoxKind, loadSim, Match, Phase } from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import { readControls } from "./controls";
import { CATCH_SEED, keyGroups, lessonSteps } from "./learn";
import { ACTIONS, DEFAULT_BINDINGS } from "./settings";
import { ui } from "./ui";

const DT = 1 / 60;

/** From the bay, which faces a wall, out to the right into the open. */
const out = (t: number): string[] => (t < 1.2 ? ["KeyW", "KeyD"] : ["KeyW"]);

async function garage() {
  const wasm = new URL("../../../../packages/sim-wasm/dist/sim.wasm", import.meta.url);
  const sim = await loadSim(await readFile(wasm));
  const keys = new Set<string>();
  const devices = { keys, gamepad: () => null } as unknown as Devices;
  ui.menuOpen = false;
  const steps = lessonSteps(sim, devices);
  const step = (title: string) => steps.find((s) => s.title === title)!;
  /** Seconds until the step is done with what `hands` holds, or `limit`. */
  const play = (title: string, hands: (t: number) => string[], limit = 30): number => {
    const it = step(title);
    it.begin?.();
    for (let t = 0; t < limit; t += DT) {
      keys.clear();
      for (const key of hands(t)) keys.add(key);
      sim.setInput(readControls(devices));
      sim.step();
      sim.view(1);
      if (Number(it.done(DT)) >= 1) return t;
    }
    return limit;
  };
  return { sim, play };
}

test("the first steps are done by the keys that they name, and not without", async () => {
  const { sim, play } = await garage();
  expect(play("Drive", () => [], 3)).toBe(3);
  expect(play("Drive", () => ["KeyW"])).toBeLessThan(5);
  const again = (): void => sim.setOpponents(0, 0);
  again();
  expect(play("Steer", out, 3)).toBe(3);
  again();
  expect(play("Steer", (t) => (t < 2 ? out(t) : ["KeyW", "KeyA"]))).toBeLessThan(6);
  again();
  expect(play("Brake", (t) => (t < 3 ? out(t) : ["KeyS"]))).toBeLessThan(6);
  again();
  expect(
    play("Drift", (t) =>
      t < 2.6 ? out(t) : t < 3.4 ? ["KeyW", "KeyD", "Space"] : ["KeyW", "KeyD"],
    ),
  ).toBeLessThan(8);
  again();
  expect(play("Boost", (t) => [...out(t), "ShiftLeft"])).toBeLessThan(4);
  expect(play("Look behind you", () => ["KeyC"])).toBeLessThan(1);
});

test("in the last step the player is the infected one, and is not done by waiting", async () => {
  const { sim, play } = await garage();
  sim.setMode(0);
  sim.setOpponents(1, 0, CATCH_SEED);
  expect(play("Catch", () => [], 12)).toBe(12);
  expect(sim.match[Match.phase]).toBe(Phase.playing);
  expect(sim.match[Match.marked]).toBe(1);
});

test("the ramps are where the hint says", async () => {
  const { sim } = await garage();
  for (let i = 0; i < sim.boxCount; i++) {
    const at = i * BOX_STRIDE;
    if (sim.boxes[at + Box.kind] === BoxKind.ramp)
      expect(Math.abs(sim.boxes[at + Box.center]!)).toBeLessThan(1);
  }
});

test("every key that can be set is on the page of keys", () => {
  const rows = keyGroups(DEFAULT_BINDINGS).flatMap((g) => g.rows);
  expect(rows).toHaveLength(ACTIONS.length + 1);
});
