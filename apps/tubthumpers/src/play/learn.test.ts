import { expect, test } from "vite-plus/test";
import { sail } from "../core/pilot";
import { createSim } from "../core/sim";
import type { World } from "../core/world";
import { keyGroups, lessonSteps, lessonWorld } from "./learn";

/** What somebody does who does what the step says. */
const doing: Readonly<Record<string, (world: World, i: number) => void>> = {
  Sail: (w) => void sail(w.boats[0]!, w.boats[0]!.x > 5 ? -20 : 20, 0, 5),
  Skid(w) {
    Object.assign(w.boats[0]!.input, { x: 1, y: 1, skid: true });
  },
  Foam(w) {
    const b = w.boats[0]!;
    const c = w.clumps.find((o) => o.size > 0.4);
    if (b.foam < 40 && c) sail(b, c.x, 0, c.z, 10);
    else sail(b, b.x > 5 ? -20 : 20, 0, 0);
    b.input.boost = b.foam >= 40;
  },
  "Up the wall"(w) {
    const b = w.boats[0]!;
    if (b.wall > 0.5) Object.assign(b.input, { x: 0, y: 1 });
    else sail(b, b.x, 0, b.fz > 0 ? 30 : -30);
  },
  "The ball": (w) => void sail(w.boats[0]!, w.balls[0]!.x, 0, w.balls[0]!.z),
  Thump(w, i) {
    const [b, ball] = [w.boats[0]!, w.balls[0]!];
    const far = sail(b, ball.x, 0, ball.z, 6);
    const on = ((ball.x - b.x) * b.fx + (ball.z - b.z) * b.fz) / far;
    if (far < 4) Object.assign(b.input, { x: 0, y: -1, boost: false });
    b.input.thump = on > 0.97 && far < 7.5 && i % 20 === 0;
  },
  "Belly flop"(w, i) {
    const b = w.boats[0]!;
    b.input.hop = b.held ? i % 60 < 5 : b.air < 12;
    b.input.thump = b.air > 20;
  },
  "Down the pipe"(w) {
    const [b, ball] = [w.boats[0]!, w.balls[0]!];
    const way = b.x < ball.x ? 1 : -1;
    // From behind, on the line to the pipe.
    const z = ball.z + Math.sign(ball.z) * Math.min(1, Math.abs(ball.z) * 0.15);
    sail(b, ball.x - way * 0.5, 0, z);
  },
};

test("the lesson can be done by doing what it says", () => {
  const sim = createSim();
  sim.enter(lessonWorld());
  const long: Record<string, number> = {};
  for (const step of lessonSteps({ sim })) {
    step.begin?.();
    let i = 0;
    for (; i < 60 * 90; i++) {
      const { world } = sim;
      const { input } = world.boats[0]!;
      Object.assign(input, { x: 0, y: 0, hop: false, thump: false, boost: false, skid: false });
      doing[step.title]!(world, i);
      world.step();
      world.eventCount = 0;
      const done = step.done(1 / 60);
      if (done === true || done === 1 || (typeof done === "number" && done >= 1)) break;
    }
    long[step.title] = i / 60;
    expect(i, step.title).toBeLessThan(60 * 90);
  }
  // Nobody has to wait for anything.
  expect(Object.values(long).reduce((a, b) => a + b)).toBeLessThan(150);
}, 60_000);
test("every step has its words for thumbs, too", () => {
  const steps = lessonSteps({ sim: createSim() });
  expect(steps.length).toBeGreaterThanOrEqual(5);
  for (const s of steps.filter((o) => !o.not?.includes("touch")))
    expect(typeof s.say === "string" ? s.say : (s.say.touch ?? "")).not.toMatch(/\{(skid|back)\}/);
  expect(keyGroups().every((g) => g.rows.every((r) => r.what.length > 0))).toBe(true);
});
