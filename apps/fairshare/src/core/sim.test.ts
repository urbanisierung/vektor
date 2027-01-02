import { expect, test } from "vite-plus/test";
import { createSim } from "./sim";
import { Button } from "./world";

const press = (sim: ReturnType<typeof createSim>, buttons: number): void =>
  sim.setControls({ x: 0, y: 0, buttons, yaw: 0, pitch: 0 });
test("a press between two steps is not lost, and counts once", () => {
  const sim = createSim();
  let jumps = 0;
  const step = (): void => {
    sim.step();
    for (let i = 0; i < sim.world.eventCount; i++)
      if (sim.world.events[i]!.what === "jump") jumps++;
    sim.world.eventCount = 0;
  };
  step();
  // Three frames on a fast screen, no step in between.
  press(sim, 0);
  press(sim, Button.jump);
  press(sim, 0);
  step();
  expect(jumps).toBe(1);
  for (let i = 0; i < 90; i++) {
    press(sim, 0);
    step();
  }
  expect(jumps).toBe(1);
});
