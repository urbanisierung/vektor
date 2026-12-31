/** The farm in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import type { State } from "./state";
import { World } from "./world";

export const ACT_BIT = 1;
export interface FarmSim extends Sim {
  world: World;
  /** Between two steps, 0..1. */
  alpha: number;
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
  /** Goes up when another farm begins, so that the picture is made anew. */
  farm: number;
  begin(from: State | number): void;
}

export function createSim(): FarmSim {
  const sim: FarmSim = {
    world: new World(1),
    alpha: 1,
    before: null,
    farm: 0,
    begin(from) {
      sim.world = new World(from);
      sim.farm++;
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
      input.z = y;
      input.act = (buttons & ACT_BIT) !== 0;
    },
    step() {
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
