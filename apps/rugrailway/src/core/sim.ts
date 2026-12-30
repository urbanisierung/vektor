/** The world in the shape in which the shell runs simulations. It has no controls of its own: fingers go to the world. */
import type { Sim } from "@vektor/shell";
import type { Physics } from "@vektor/physics";
import { Blocks } from "./blocks";
import { World } from "./world";

export interface RailSim extends Sim {
  readonly world: World;
}

/** Without `physics` there are no blocks. */
export async function createSim(physics: Physics | null = null): Promise<RailSim> {
  const world = new World();
  if (physics) world.blocks = await Blocks.create(physics, world.net);
  return {
    world,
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
    step: () => world.step(),
    view() {},
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
}
