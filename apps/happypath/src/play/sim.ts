/** The game in the shape in which the shell runs simulations: the rules have no clock of their own, so this only hands on the controls. */
import type { Sim } from "@vektor/shell";

export interface Hands {
  /** Right and forward, as the hands say it. */
  x: number;
  y: number;
  buttons: number;
}
export interface PathSim extends Sim {
  readonly hands: Hands;
}

export function createSim(): PathSim {
  const hands: Hands = { x: 0, y: 0, buttons: 0 };
  return {
    hands,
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
      hands.x = x;
      hands.y = y;
      hands.buttons = buttons;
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
}
