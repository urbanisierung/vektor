import { CUE_STRIDE, MAX_CUES, MAX_SEATS, NAME_BYTES, type Sim } from "@vektor/shell";
import type { City } from "@vektor/wayleave-wasm";

/** The city as the shell's `Sim`: only its steps matter, the rest belongs to games with a body and a server. */
export function createClock(city: City): Sim {
  return {
    exports: {},
    seats: 1,
    floats: new Float32Array(0),
    words: new Uint32Array(0),
    solids: new Float32Array(0),
    solidCount: 0,
    cues: new Float32Array(MAX_CUES * CUE_STRIDE),
    names: new Uint8Array(MAX_SEATS * NAME_BYTES),
    namesRevision: 0,
    seat: 0,
    status: 0,
    timeScale: 1,
    solo() {},
    setControls() {},
    step: city.step,
    view: () => city.refresh(),
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => city.hash(),
  };
}
