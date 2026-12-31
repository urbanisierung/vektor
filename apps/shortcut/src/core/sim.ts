/** The night in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import type { Input } from "./beast";
import { type Night, World } from "./world";

export const UP_BIT = 1;
export interface NightSim extends Sim {
  world: World;
  /** Between two steps, 0..1. */
  alpha: number;
  /** Of the second player, written by the hands. */
  readonly second: Input;
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
  begin(night: Night): void;
}
const FIRST: Night = { maze: "#####\n#@ .#\n#   #\n#. .#\n#####", goal: { kind: "mow" }, seed: 1 };

export function createSim(): NightSim {
  let up = false;
  const sim: NightSim = {
    world: new World(FIRST),
    alpha: 1,
    second: { x: 0, y: 0, button: false },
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
      const { input } = sim.world.mowers[0]!;
      input.x = x;
      // The stick's forward is away from the player, up the garden.
      input.y = -y;
      up = (buttons & UP_BIT) !== 0;
    },
    step() {
      const { world, second } = sim;
      world.mowers[0]!.input.button = up;
      const other = world.mowers[1]?.input ?? (world.beasts[0]?.led ? world.beasts[0].input : null);
      if (other) Object.assign(other, second);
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
