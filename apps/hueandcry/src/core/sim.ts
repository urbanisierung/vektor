/** The city in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import { type Input, noInput, World } from "./world";

export interface CitySim extends Sim {
  world: World;
  /** Between two steps, 0..1. */
  alpha: number;
  /** What the hands do; the page writes it. */
  readonly input: Input;
  /** Drives instead of the hands: a computer player, a lesson that shows something. */
  driver: ((world: World) => Input) | null;
  /** After each step. */
  after: (() => void) | null;
}
export function createSim(seed = 1): CitySim {
  const sim: CitySim = {
    world: new World(seed),
    alpha: 1,
    input: noInput(),
    driver: null,
    after: null,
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
    setControls() {},
    step() {
      sim.world.step(sim.driver ? sim.driver(sim.world) : sim.input);
      sim.after?.();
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
