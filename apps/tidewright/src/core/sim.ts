/** The island in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import type { World } from "./world";

export const Bit = { jump: 1, run: 2, dig: 4, use: 8 } as const;
export interface IslandSim extends Sim {
  /** Null until land has been grown. */
  world: World | null;
  timeScale: number;
  /** Between two steps, 0..1. */
  alpha: number;
  /** The player one step ago, for a picture between two steps: x, y, z. */
  readonly last: Float64Array;
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
}

export function createSim(): IslandSim {
  const sim: IslandSim = {
    world: null,
    alpha: 1,
    last: new Float64Array(3),
    before: null,
    exports: {},
    seats: 1,
    floats: new Float32Array(1),
    words: new Uint32Array(1),
    solids: new Float32Array(0),
    solidCount: 0,
    cues: new Float32Array(0),
    names: new Uint8Array(0),
    namesRevision: 0,
    seat: 0,
    status: 0,
    timeScale: 1,
    solo() {},
    setControls({ x, y, buttons, yaw, pitch }) {
      const input = sim.world?.input;
      if (!input || sim.before) return;
      input.x = x;
      input.y = y;
      input.yaw = yaw;
      input.pitch = pitch;
      input.jump = (buttons & Bit.jump) !== 0;
      input.run = (buttons & Bit.run) !== 0;
      input.dig = (buttons & Bit.dig) !== 0;
      input.use = (buttons & Bit.use) !== 0;
    },
    step() {
      const { world, last } = sim;
      if (!world) return;
      last[0] = world.x;
      last[1] = world.y;
      last[2] = world.z;
      sim.before?.();
      world.step();
    },
    view(alpha) {
      sim.alpha = alpha;
    },
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
  return sim;
}
