// @ts-expect-error -- no node types in this package
import { readFile } from "node:fs/promises";
import type { Devices } from "@vektor/engine";
import { type Controls, loadSim, type Look } from "@vektor/shell";
import { LAYOUT, Match, Phase, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { ui } from "../ui";
import { createControls } from "./controls";
import { keyGroups, lessonSteps } from "./learn";
import { ACTIONS, defaultSettings } from "./settings";

const DT = 1 / 60;
const wasm = new URL("../../../../packages/tag-wasm/dist/sim.wasm", import.meta.url);

async function courtyard() {
  const sim = await loadSim(await readFile(wasm), LAYOUT);
  const keys = new Set<string>();
  const devices = { keys, gamepad: () => null } as unknown as Devices;
  const look = { yaw: 0, pitch: 0, buttons: 0 } as Look;
  const settings = defaultSettings();
  const controls = createControls(settings, look, devices);
  const out: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  ui.menuOpen = false;
  const steps = lessonSteps(sim, look, (bots, seed) => sim.solo(bots, 0, 0, seed));
  sim.solo(0, 0, 0, 1);
  sim.view(1);
  const at = (i: number, seat = sim.seat): number => sim.floats[seat * RUNNER_STRIDE + i]!;
  /** Looks from the player at x, z. */
  const face = (x: number, z: number): void => {
    look.yaw = Math.atan2(at(Runner.pos) - x, at(Runner.pos + 2) - z);
  };
  /** Seconds until the step is done with what `hands` holds, or `limit`. */
  const play = (title: string, hands: (t: number) => string[], limit = 30): number => {
    const it = steps.find((s) => s.title === title)!;
    it.begin?.();
    for (let t = 0; t < limit; t += DT) {
      sim.view(1);
      keys.clear();
      for (const key of hands(t)) keys.add(key);
      controls.poll(DT);
      controls.read(out, DT);
      sim.setControls(out);
      sim.step();
      sim.view(1);
      if (Number(it.done(DT)) >= 1) return t;
    }
    return limit;
  };
  return { sim, look, at, face, play, step: (t: string) => steps.find((s) => s.title === t)! };
}

/** From the start round the tower's corner to the open wall in the east. */
const EAST = [
  [17.8, 17.8],
  [23.2, 4],
] as const;

test("running, looking, jumping and sliding are done by their keys, and not without", async () => {
  const { look, play } = await courtyard();
  expect(play("Run", () => [], 3)).toBe(3);
  expect(play("Run", () => ["KeyW"])).toBeLessThan(3);
  expect(play("Look around", () => ["KeyW"], 2)).toBe(2);
  expect(play("Look around", () => ((look.yaw += 0.03), []))).toBeLessThan(3);
  expect(play("Jump", () => ["KeyW"], 0.3)).toBe(0.3);
  expect(play("Jump", () => ["Space"])).toBeLessThan(1);
});

test("a slide needs a run", async () => {
  const { face, play } = await courtyard();
  expect(play("Slide", () => ["ControlLeft"], 2)).toBe(2);
  expect(
    play("Slide", (t) => {
      face(20, 18.5);
      return t < 1 ? ["KeyW"] : ["KeyW", "ControlLeft"];
    }),
  ).toBeLessThan(2);
});

test("the wall and the block to climb are where the signs point", async () => {
  const { at, face, play, step } = await courtyard();
  const near = (x: number, z: number) => Math.hypot(at(Runner.pos) - x, at(Runner.pos + 2) - z);
  let leg = 0;
  const run = (then: (t: number) => string[]) => {
    let since = -1;
    return (t: number): string[] => {
      const to = EAST[leg];
      if (to) {
        face(to[0], to[1]);
        if (near(to[0], to[1]) < 0.5) leg++;
        return ["KeyW"];
      }
      if (since < 0) since = t;
      return then(t - since);
    };
  };
  expect(step("Wall-run").goal).toEqual({ name: "Wall", at: [24, 4.6, -1] });
  expect(
    play(
      "Wall-run",
      run((t) => {
        face(24, at(Runner.pos + 2) - 8);
        return t < 0.2 ? ["KeyW", "Space"] : ["KeyW"];
      }),
    ),
  ).toBeLessThan(12);

  leg = 1;
  expect(
    play(
      "Wall-kick",
      run((t) => {
        face(24, at(Runner.pos + 2) - 8);
        return t < 0.2 || (t > 0.6 && t < 0.8) ? ["KeyW", "Space"] : ["KeyW"];
      }),
    ),
  ).toBeLessThan(12);

  const { goal } = step("Pull yourself up");
  // It stands beside the wall.
  leg = 1;
  expect(
    play(
      "Pull yourself up",
      run(() => {
        face(goal!.at[0], goal!.at[2]);
        return near(goal!.at[0], goal!.at[2]) < 2.4 ? ["KeyW", "Space"] : ["KeyW"];
      }),
    ),
  ).toBeLessThan(15);
});

test("a lunge counts only once it is charged", async () => {
  const { play } = await courtyard();
  expect(play("Lunge", () => ["KeyF"])).toBeLessThan(0.5);
  // Held from before: nothing new.
  expect(play("Lunge", () => ["KeyF"], 6)).toBe(6);
  play("Jump", () => [], 0.1);
  expect(play("Lunge", (t) => (t > 0.5 ? ["KeyF"] : []))).toBeLessThan(6);
});

test("in the last step the player is It, waiting does not help, touching somebody does", async () => {
  const { sim, at, face, play } = await courtyard();
  expect(play("Tag somebody", () => [], 12)).toBe(12);
  expect(sim.words[Match.phase]).toBe(Phase.playing);
  expect(sim.words[Match.hunters]).toBe(1 << sim.seat);
  let stuck = 0;
  let prey = 1;
  const took = play(
    "Tag somebody",
    (t) => {
      const far = (i: number) =>
        Math.hypot(...[0, 1, 2].map((k) => at(Runner.pos + k, i) - at(Runner.pos + k)));
      if (Math.round(t / DT) % 30 === 0)
        for (let i = 1; i < SEATS; i++) if (at(Runner.active, i) && far(i) < far(prey)) prey = i;
      // Where they will be, not where they are.
      const lead = Math.min(far(prey) / 10, 0.6);
      face(
        at(Runner.pos, prey) + at(Runner.vel, prey) * lead,
        at(Runner.pos + 2, prey) + at(Runner.vel + 2, prey) * lead,
      );
      stuck = Math.hypot(at(Runner.vel), at(Runner.vel + 2)) < 2 ? stuck + 1 : 0;
      const hands = ["KeyW"];
      if (stuck > 10 && t % 0.5 < 0.25) hands.push("Space");
      if (far(prey) < 2.8) hands.push("KeyF");
      return hands;
    },
    60,
  );
  expect(took).toBeGreaterThan(5);
  expect(took).toBeLessThan(60);
});

test("every key that can be set is on the page of keys", () => {
  const rows = keyGroups(defaultSettings().bindings).flatMap((g) => g.rows);
  for (const action of ACTIONS) {
    const own = defaultSettings();
    own.bindings[action] = ["KeyQ"];
    const keys = keyGroups(own.bindings).flatMap((g) => g.rows.flatMap((r) => r.keys));
    expect(keys, action).toContain("Q");
  }
  expect(rows.length).toBeGreaterThan(ACTIONS.length);
});

test("the first step sends the others away, and going back from the last one does, too", async () => {
  const { sim } = await courtyard();
  const played: number[] = [];
  const steps = lessonSteps(sim, { yaw: 0 }, (bots) => played.push(bots));
  for (const i of [0, 1, 8, 7, 6]) steps[i]!.begin?.();
  expect(played).toEqual([0, 3, 0]);
});
