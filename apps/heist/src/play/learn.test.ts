// @ts-expect-error -- no node types in this package
import { readFile } from "node:fs/promises";
import {
  Button,
  GUNS_AT,
  GUN_STRIDE,
  LAYOUT,
  Match,
  Role,
  Seat,
  SEAT_STRIDE,
  SEATS,
  Side,
  terminals,
  TURRETS,
} from "@vektor/heist-wasm";
import { type Controls, loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { targetAngles } from "./aim";
import { mix } from "./controls";
import { type Kind, keyGroups, lessonSteps } from "./learn";
import { ACTIONS, defaultSettings } from "./settings";
import { createRay } from "../ray";
import { touchState } from "./touch";
import { ui } from "./ui";

const DT = 1 / 60;
const wasm = new URL("../../../../packages/heist-wasm/dist/sim.wasm", import.meta.url);

async function museum(side: Kind) {
  const sim = await loadSim(await readFile(wasm), LAYOUT);
  const { bindings } = defaultSettings();
  const keys = new Set<string>();
  const input = { keys, mouse: 0, pad: null, muted: 0, touch: touchState() };
  const out: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const matches: number[] = [];
  const steps = lessonSteps(side, sim, (bots, options, seed) => {
    matches.push(bots);
    sim.solo(bots, 0, options, seed);
  });
  Object.assign(ui, { menuOpen: false, yaw: 0, pitch: 0, node: 0, map: false, onboard: false });
  const at = (i: number, seat = 0): number => sim.floats[seat * SEAT_STRIDE + i]!;
  /** Seconds until the step is done with what `hands` holds, or `limit`. */
  const play = (title: string, hands: (t: number) => string[], limit = 30): number => {
    const it = steps.find((s) => s.title === title)!;
    it.begin?.();
    for (let t = 0; t < limit; t += DT) {
      sim.view(1);
      keys.clear();
      for (const key of hands(t)) keys.add(key);
      mix(at(Seat.role), input, bindings, out);
      if (ui.node) out.buttons |= ui.node << Button.nodeShift;
      out.yaw = ui.yaw;
      out.pitch = ui.pitch;
      sim.setControls(out);
      sim.step();
      sim.view(1);
      if (Number(it.done(DT)) >= 1) return t;
    }
    return limit;
  };
  return { sim, at, play, steps, matches };
}

test("a drone learns with the keys that the steps name, and not without", async () => {
  const { at, play, steps } = await museum("drone");
  steps[0]!.begin!();
  expect(play("Fly", () => [], 3)).toBe(3);
  expect(play("Fly", () => ["KeyW"])).toBeLessThan(3);
  expect(play("Look around", () => ["KeyW"], 1)).toBe(1);
  expect(play("Look around", () => ((ui.yaw += 0.03), []))).toBeLessThan(3);
  expect(play("Climb and sink", () => ["Space"], 3)).toBe(3);
  expect(play("Climb and sink", (t) => [t < 0.8 ? "KeyC" : "Space"])).toBeLessThan(3);
  expect(play("Your own camera", () => ((ui.onboard = true), []), 1)).toBe(1);
  expect(play("Your own camera", () => ((ui.onboard = false), []), 1)).toBe(1);
  expect(play("Your own camera", (t) => ((ui.onboard = t < 0.5), []))).toBeLessThan(1);
  expect(play("Floor plan", (t) => ((ui.map = t < 0.5), []))).toBeLessThan(1);
  expect(play("Cloak", () => [], 1)).toBe(1);
  expect(play("Cloak", () => ["KeyE"])).toBeLessThan(1);
  expect(at(Seat.role)).toBe(Role.drone);
});

test("one terminal is left to do, then the vent is the way out", async () => {
  const { sim, at, play, steps, matches } = await museum("drone");
  steps[0]!.begin!();
  /** Flies to the next of these places, slower the closer. */
  const along = (way: readonly (readonly number[])[]) => {
    let leg = 0;
    return (): string[] => {
      const to = way[Math.min(leg, way.length - 1)]!;
      const [dx, dy, dz] = [0, 1, 2].map((k) => to[k]! - at(Seat.pos + k)) as [
        number,
        number,
        number,
      ];
      const far = Math.hypot(dx, dz);
      if (Math.hypot(far, dy) < 0.6 && leg < way.length - 1) leg++;
      ui.yaw = Math.atan2(-dx, -dz);
      const hands: string[] = [];
      if (Math.abs(dy) > 0.25) hands.push(dy > 0 ? "Space" : "KeyC");
      if (far > 0.4 && Math.hypot(at(Seat.vel), at(Seat.vel + 2)) < far * 2) hands.push("KeyW");
      return hands;
    };
  };
  const [x, y, z] = terminals[0]!;
  const server = [
    [1.5, 1.6, 0],
    [-5, 1.4, -5.7],
    [-10, 1.4, -5.7],
    [x + 1.4, y + 0.2, z + 0.3],
  ];
  expect(play("Decrypt", () => [], 10)).toBe(10);
  const took = play("Decrypt", along(server), 60);
  expect(took).toBeGreaterThan(8);
  expect(took).toBeLessThan(40);
  const out = [
    [-10, 1.4, -5.7],
    [-5, 1.6, -5.7],
    [0, 3, -7.6],
    [0, 9.5, -7.6],
  ];
  expect(play("Escape", along(out), 60)).toBeLessThan(40);
  expect(sim.words[Match.escaped]).toBe(1);
  // Going back after that needs a new drone.
  expect(matches).toEqual([0]);
  steps[4]!.begin!();
  expect(matches).toEqual([0, 0]);
});

test("a guard learns with the keys that the steps name, and not without", async () => {
  const { at, play, steps } = await museum("security");
  steps[0]!.begin!();
  expect(play("Change cameras", () => [], 1)).toBe(1);
  expect(play("Change cameras", () => ((ui.node = 3), []))).toBeLessThan(1);
  expect(play("Aim", () => ((ui.yaw += 0.02), []))).toBeLessThan(3);
  expect(play("Zoom", () => ((ui.zoom = false), []), 1)).toBe(1);
  expect(play("Zoom", () => ((ui.zoom = true), []))).toBeLessThan(1);
  expect(play("Laser", () => [], 2)).toBe(2);
  // One click, one shot.
  expect(play("Laser", (t) => (t < 0.1 ? ["KeyF"] : []), 2)).toBe(2);
  expect(play("Laser", () => ["KeyF"])).toBeLessThan(3);
  expect(play("EMP", () => [], 1)).toBe(1);
  expect(play("EMP", () => ["KeyE"])).toBeLessThan(1);
  expect(play("Drive a rover", () => ["KeyW"], 2)).toBe(2);
  ui.node = 9;
  expect(play("Drive a rover", () => ["KeyW"])).toBeLessThan(4);
  expect(at(Seat.role)).toBe(Role.security);
});

test("in the last step a guard has to hit a drone", async () => {
  const { sim, at, play } = await museum("security");
  expect(play("Hit a drone", () => ["KeyF"], 9)).toBe(9);
  const ray = createRay(sim, true);
  const aim = { yaw: 0, pitch: 0 };
  let hold = 0;
  const took = play(
    "Hit a drone",
    () => {
      if (--hold > 0) return ["KeyF"];
      hold = 12;
      // The camera and the drone with nothing between them.
      let best = 25;
      for (let n = 0; n < TURRETS; n++) {
        const g = GUNS_AT + n * GUN_STRIDE;
        const [x, y, z] = [sim.floats[g]!, sim.floats[g + 1]!, sim.floats[g + 2]!];
        for (let s = 1; s < SEATS; s++) {
          if (at(Seat.role, s) !== Role.drone || !at(Seat.alive, s)) continue;
          const to = [0, 1, 2].map((k) => at(Seat.pos + k, s) + at(Seat.vel + k, s) * 0.15);
          const [dx, dy, dz] = [to[0]! - x, to[1]! - y, to[2]! - z];
          const far = Math.hypot(dx, dy, dz);
          if (far > best || ray(x, y, z, dx / far, dy / far, dz / far, far) < far - 0.5) continue;
          best = far;
          targetAngles(x, y, z, to[0]!, to[1]!, to[2]!, aim);
          ui.node = n + 1;
          ui.yaw = aim.yaw;
          ui.pitch = aim.pitch;
        }
      }
      return ["KeyF"];
    },
    120,
  );
  expect(took).toBeGreaterThan(5);
  expect(took).toBeLessThan(120);
});

test("every key that can be set is on the page of keys", () => {
  for (const action of ACTIONS) {
    const { bindings } = defaultSettings();
    bindings[action] = ["KeyQ"];
    const keys = keyGroups(bindings).flatMap((g) => g.rows.flatMap((r) => r.keys));
    expect(keys, action).toContain("Q");
  }
  expect(Side.lesson).toBe(3);
});
