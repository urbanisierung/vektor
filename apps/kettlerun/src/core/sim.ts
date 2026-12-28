/** The world in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import type { Level } from "./level";
import { S, World } from "./world";

export interface KettleSim extends Sim {
  readonly world: World;
  /** Where the kettle is in the picture, between two steps. */
  readonly shown: { x: number; y: number };
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
}

export function createSim(level: Level): KettleSim {
  const world = new World(level);
  const shown = { x: level.start[0], y: level.start[1] };
  let [px, py] = level.start;
  const sim: KettleSim = {
    world,
    shown,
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
    setControls({ x, y, buttons }) {
      world.input.x = x;
      world.input.y = y;
      world.input.buttons = buttons;
    },
    step() {
      sim.before?.();
      px = world.state[S.x]!;
      py = world.state[S.y]!;
      world.step();
    },
    view(alpha) {
      const { state: s } = world;
      const [x, y] = [s[S.x]!, s[S.y]!];
      // Not across the way back to a candle.
      const far = Math.abs(x - px) + Math.abs(y - py) > 2;
      shown.x = far ? x : px + (x - px) * alpha;
      shown.y = far ? y : py + (y - py) * alpha;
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
