/** The city in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import { freshProgress } from "./progress";
import { type Setup, World } from "./world";

export interface KnellSim extends Sim {
  world: World;
  /** Between two steps, 0..1. */
  alpha: number;
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
  /** After each step: whoever has to see everything that happened. */
  after: (() => void) | null;
  /** What a still asks for, `shot=<view>@<this>`. */
  says: string;
  begin(setup: Setup): World;
}
export function createSim(): KnellSim {
  const sim: KnellSim = {
    world: new World({ mode: "story", seed: 1, progress: freshProgress() }),
    alpha: 1,
    before: null,
    after: null,
    says: "",
    begin(setup) {
      return (sim.world = new World(setup));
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
    setControls({ x, y, buttons, yaw }) {
      // `yaw` 0 looks to -z and grows to the left; the stick is meant as one sees it.
      const { input } = sim.world;
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      input.x = x * c - y * s;
      input.z = -x * s - y * c;
      input.view = Math.atan2(-s, -c);
      input.buttons = buttons;
    },
    step() {
      sim.before?.();
      sim.world.step();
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
