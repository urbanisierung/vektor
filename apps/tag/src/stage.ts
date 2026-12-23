import type { Controls, Sim } from "@vektor/shell";
import { Button, Match, Move, Phase, Runner, RUNNER_STRIDE } from "@vektor/tag-wasm";

/** x, z and whether to jump there: from the first spawn over the stone and the island to the free wall. */
const WAY = [
  [0, 17.3, 1],
  [0, 13.4, 1],
  [0, 9.5, 0],
  [-2, 7.6, 0],
  [-3.4, 7.6, 1],
] as const;

/** Starts matches until the local player begins above the stone, past the countdown. */
function begin(sim: Sim, bots: number): void {
  const at = sim.seat * RUNNER_STRIDE + Runner.pos;
  for (let seed = 1; seed < 100; seed++) {
    sim.solo(bots, 1, 0, seed);
    for (let i = 0; i < 400; i++) {
      sim.step();
      sim.view(1);
      if (sim.words[Match.phase] === Phase.playing) break;
    }
    if (Math.hypot(sim.floats[at]!, sim.floats[at + 2]! - 18.5) < 1) return;
  }
}

/** For stills: runs the local player onto the free-standing wall in the sun. True when it got there. */
export function runToWall(sim: Sim, bots: number, on = 14): boolean {
  begin(sim, bots);
  const { floats, seat } = sim;
  const own = seat * RUNNER_STRIDE;
  const controls: Controls = { x: 0, y: 1, buttons: 0, yaw: 0, pitch: 0 };
  let leg = 0;
  let held = 0;
  for (let i = 0; i < 600; i++) {
    sim.view(1);
    const move = floats[own + Runner.move];
    if (leg >= WAY.length && move === Move.wallRight && floats[own + Runner.since]! * 60 >= on)
      return true;
    const [x, z, jump] = WAY[leg] ?? [-30, 7.45, 0];
    const dx = x - floats[own + Runner.pos]!;
    const dz = z - floats[own + Runner.pos + 2]!;
    controls.yaw = Math.atan2(-dx, -dz);
    if (Math.hypot(dx, dz) < 0.35) {
      leg++;
      if (jump) held = 20;
    }
    controls.buttons = held-- > 0 ? Button.jump : 0;
    sim.setControls(controls);
    sim.step();
  }
  return false;
}
