import type { Controls } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { boxes } from "../build/solids";
import type { Block as SolidBox } from "../build/things";
import { Button, createWalk, Walk } from "./walk";

const floor: SolidBox = { min: [-20, -0.2, -20], max: [20, 0, 20] };
const start = { at: [0, 0, 0], yaw: 0 } as const;

function walker(...solids: SolidBox[]) {
  const sim = createWalk(boxes([floor, ...solids]), start);
  const go = (seconds: number, controls: Partial<Controls> = {}): number[] => {
    sim.setControls({ x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0, ...controls });
    for (let i = 0; i < Math.round(seconds * 60); i++) sim.step();
    sim.view(1);
    return [...sim.floats];
  };
  return { sim, go };
}

test("stands still", () => {
  const { go } = walker({ min: [0.3, 0, -1], max: [1, 3, 1] });
  const at = go(10);
  expect(at.slice(0, 3)).toEqual([0, 0, 0]);
  expect(at[Walk.eye]).toBeCloseTo(1.65);
  expect(at[Walk.grounded]).toBe(1);
});

test("walks, runs and crouches at its speeds", () => {
  const { go } = walker();
  expect(go(1, { y: 1 })[Walk.speed]).toBeCloseTo(3.2);
  expect(go(1, { y: 1, x: 1, buttons: Button.run })[Walk.speed]).toBeCloseTo(5.5);
  const low = go(1, { y: 1, buttons: Button.crouch });
  expect(low[Walk.speed]).toBeCloseTo(1.6);
  expect(low[Walk.eye]).toBeCloseTo(1.05, 3);
});

test("yaw 0 walks along -Z, a quarter turn left along -X", () => {
  expect(walker().go(1, { y: 1 })[2]).toBeLessThan(-2.5);
  expect(walker().go(1, { y: 1, yaw: Math.PI / 2 })[0]).toBeLessThan(-2.5);
  expect(walker().go(1, { x: 1 })[0]).toBeGreaterThan(2.5);
});

test("does not go through a wall but slides along it", () => {
  const { go } = walker({ min: [-20, 0, -3.1], max: [20, 3, -3] });
  const at = go(3, { y: 1, buttons: Button.run, yaw: -Math.PI / 4 });
  expect(at[2]).toBeCloseTo(-2.7, 3);
  expect(at[0]).toBeGreaterThan(8);
});

test("stays in a corner and in a sharp angle of turned walls", () => {
  const corner = walker(
    { min: [-5, 0, -3.1], max: [5, 3, -3] },
    { min: [3, 0, -5], max: [3.1, 3, 5] },
  ).go(4, { y: 1, buttons: Button.run, yaw: -Math.PI / 4 });
  expect(corner[0]).toBeCloseTo(2.7, 2);
  expect(corner[2]).toBeCloseTo(-2.7, 2);

  // Two walls that meet ahead of the player like a V.
  const wedge = walker(
    { min: [-3.8, 0, -3.1], max: [1.8, 3, -2.9], yaw: -1 },
    { min: [-1.8, 0, -3.1], max: [3.8, 3, -2.9], yaw: 1 },
  );
  for (let i = 0; i < 8; i++) {
    const at = wedge.go(1, { y: 1, buttons: Button.run, yaw: (i % 3) * 0.2 - 0.2 });
    expect(at[2]).toBeGreaterThan(-5.5);
  }
});

test("a turned box is solid where it is turned to", () => {
  const plank: SolidBox = { min: [-2, 0, -3.05], max: [2, 2, -2.95], yaw: Math.PI / 2 };
  // Now it lies along Z at x = 0: the way beside it is free.
  expect(walker(plank).go(2, { y: 1 })[2]).toBeCloseTo(-0.7, 2);
  const { sim, go } = walker(plank);
  sim.place({ at: [1, 0, 0], yaw: 0 });
  expect(go(2, { y: 1 })[2]).toBeLessThan(-5);
});

test("climbs a stair and comes down again", () => {
  const steps = Array.from({ length: 10 }, (_, i): SolidBox => {
    const z = -1 - i * 0.35;
    return { min: [-1, 0, z - 0.35], max: [1, (i + 1) * 0.2, z] };
  });
  const { go } = walker(...steps, { min: [-1, 0, -9], max: [1, 2, -4.5] });
  const up = go(2.2, { y: 1 });
  expect(up[1]).toBeCloseTo(2, 5);
  expect(up[Walk.grounded]).toBe(1);
  const down = go(2.5, { y: -1 });
  expect(down[1]).toBeCloseTo(0, 5);
  expect(down[2]).toBeGreaterThan(-0.7);
});

test("does not climb what is too high, or where the head would hit", () => {
  expect(walker({ min: [-1, 0, -3], max: [1, 0.4, -1] }).go(2, { y: 1 })[2]).toBeCloseTo(-0.7, 3);
  const low = walker(
    { min: [-1, 0, -3], max: [1, 0.3, -1] },
    { min: [-1, 1.9, -3], max: [1, 2.2, -1] },
  );
  expect(low.go(2, { y: 1 })[2]).toBeCloseTo(-0.7, 3);
});

test("jumps half a metre, and not into the ceiling", () => {
  const { sim, go } = walker();
  let peak = 0;
  go(0, { buttons: Button.jump });
  for (let i = 0; i < 60; i++) {
    sim.step();
    sim.view(1);
    peak = Math.max(peak, sim.floats[1]!);
  }
  expect(peak).toBeGreaterThan(0.4);
  expect(peak).toBeLessThan(0.6);
  expect(sim.floats[1]).toBe(0);
  const under = walker({ min: [-2, 2, -2], max: [2, 2.2, 2] });
  expect(under.go(0.2, { buttons: Button.jump })[1]).toBeLessThan(0.21);
});

test("under a low ceiling the player stays crouched", () => {
  const { go } = walker({ min: [-2, 1.4, -8], max: [2, 1.6, -1] });
  go(2, { y: 1, buttons: Button.crouch });
  expect(go(0.5)[Walk.crouched]).toBe(1);
  expect(go(5, { y: 1 })[Walk.crouched]).toBe(0);
});

test("obstacles that come later push the player out, but not into a wall", () => {
  const { sim, go } = walker({ min: [-20, 0, -3.1], max: [20, 3, -3] });
  sim.obstacles = {
    push: (at) => {
      if (at[2]! < -1) at[2] = -1;
    },
  };
  expect(go(2, { y: 1 })[2]).toBeCloseTo(-1);
  sim.obstacles = { push: (at) => void (at[2]! -= 0.05) };
  expect(go(2)[2]).toBeCloseTo(-2.7, 2);
});

test("a door is solid once it is locked", () => {
  const { sim, go } = walker({ min: [-2, 0, -3.1], max: [2, 3, -3] });
  sim.passable[1] = 1;
  expect(go(2, { y: 1 })[2]).toBeLessThan(-4);
  sim.passable[1] = 0;
  expect(go(3, { y: -1 })[2]).toBeCloseTo(-3.4, 2);
});
