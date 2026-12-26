/** The world in the shape in which the shell runs simulations. It has no controls of its own: fingers go to the world. */
import type { Sim } from "@vektor/shell";
import { World } from "./world";

export interface RailSim extends Sim {
  readonly world: World;
}

export function createSim(): RailSim {
  const world = new World();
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
