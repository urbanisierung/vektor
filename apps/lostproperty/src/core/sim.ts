/** The game has no clock of its own; this is only the shape in which the shell runs things. */
import type { Sim } from "@vektor/shell";

export interface QuietSim extends Sim {
  /** What the stick, the keys and the buttons say. */
  x: number;
  y: number;
}
export function createSim(): QuietSim {
  const sim: QuietSim = {
    x: 0,
    y: 0,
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
    setControls({ x, y }) {
      sim.x = x;
      sim.y = y;
    },
    step() {},
    view() {},
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
  return sim;
}
