/** Stands in for the game until its rules are there: nothing moves. */
import type { Sim } from "@vektor/shell";

export const createRide = async (): Promise<Sim> => {
  const nothing = (): void => {};
  return {
    exports: {},
    seats: 1,
    floats: new Float32Array(4),
    words: new Uint32Array(4),
    solids: new Float32Array(0),
    solidCount: 0,
    cues: new Float32Array(0),
    names: new Uint8Array(0),
    namesRevision: 0,
    seat: 0,
    status: 0,
    timeScale: 1,
    solo: nothing,
    setControls: nothing,
    step: nothing,
    view: nothing,
    takeCues: () => 0,
    setName: nothing,
    receive: nothing,
    transmit: () => null,
    disconnect: nothing,
    soakHash: () => 0,
  };
};
