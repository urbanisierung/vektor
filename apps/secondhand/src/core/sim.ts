/** The night in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import { WEAPONS } from "./tuning";
import { type Night, World } from "./world";

export const DASH_BIT = 1;
export interface NightSim extends Sim {
  world: World;
  /** Between two steps, 0..1. */
  alpha: number;
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
  begin(night: Night): void;
}

export function createSim(): NightSim {
  let dash = false;
  const sim: NightSim = {
    world: new World({ seed: 1, hour: 1, keeper: "ines", weapons: WEAPONS }),
    alpha: 1,
    before: null,
    begin(night) {
      sim.world = new World(night);
    },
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
    setControls({ x, y, buttons }) {
      const { input } = sim.world;
      input.x = x;
      // The stick's forward is away from the player, up the clock.
      input.y = -y;
      dash = (buttons & DASH_BIT) !== 0;
    },
    step() {
      sim.world.input.dash = dash;
      sim.before?.();
      sim.world.step();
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
