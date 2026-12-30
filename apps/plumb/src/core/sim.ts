/** The world in the shape in which the shell runs simulations. */
import type { Physics } from "@vektor/physics";
import type { Sim } from "@vektor/shell";
import { Button, ROWS, World } from "./world";

/** What is seen: between two steps. */
export interface Shown {
  x: number;
  y: number;
  lean: number;
  /** A row for each body, as `World.bodies` has them. */
  readonly matrices: Float32Array<ArrayBuffer>;
}
export interface PlumbSim extends Sim {
  readonly world: World;
  readonly shown: Shown;
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
  /** After the world was put somewhere else: nothing glides there. */
  cut(): void;
}

export async function createSim(physics: Physics): Promise<PlumbSim> {
  const world = await World.create(physics);
  const size = ROWS * 16;
  const last = new Float32Array(size);
  const now = new Float32Array(size);
  const shown: Shown = { x: 0, y: 0, lean: 0, matrices: new Float32Array(size) };
  let [px, py, pl] = [world.x, world.y, world.lean];
  const sim: PlumbSim = {
    world,
    shown,
    before: null,
    cut() {
      world.bodies.tick();
      now.set(world.bodies.matrices);
      last.set(now);
      [px, py, pl] = [world.x, world.y, world.lean];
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
    setControls({ x, buttons }) {
      world.input.x = x;
      world.input.act = (buttons & Button.act) !== 0;
    },
    step() {
      sim.before?.();
      px = world.x;
      py = world.y;
      pl = world.lean;
      last.set(now);
      world.step();
      now.set(world.bodies.matrices);
    },
    view(alpha) {
      shown.x = px + (world.x - px) * alpha;
      shown.y = py + (world.y - py) * alpha;
      shown.lean = pl + (world.lean - pl) * alpha;
      const { matrices: m } = shown;
      for (let row = 0; row < size; row += 16) {
        // What was not there a step ago comes at once.
        const a = last[row + 15] === 1 ? alpha : 1;
        for (let k = row; k < row + 16; k++) m[k] = last[k]! + (now[k]! - last[k]!) * a;
      }
    },
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
  now.set(world.bodies.matrices);
  last.set(now);
  sim.view(1);
  return sim;
}
