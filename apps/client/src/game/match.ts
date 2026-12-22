/** What the server's match state does not say outright: who joined, who fell, who won. */
import { MAX_CARS, Phase } from "@vektor/sim-wasm";

export type Note = "join" | "left" | "infected";

/** The highest scoring slot in `mask`, -1 for an empty one. */
const best = (mask: number, state: Uint32Array, at: number): number => {
  let slot = -1;
  for (let i = 0; i < MAX_CARS; i++) {
    if (mask & (1 << i) && (slot < 0 || state[at + i]! > state[at + slot]!)) slot = i;
  }
  return slot;
};

export function createMatchLog(note: (kind: Note, slot: number) => void) {
  let phase = -1;
  let present = 0;
  let infected = 0;
  let lastVictim = -1;

  const log = {
    /** Valid in the results phase; -1 when this client did not see the match end. */
    winner: -1,
    /** `state[at..]` are the scores per slot. */
    update(next: number, here: number, sick: number, state: Uint32Array, me: number, at = 4): void {
      const known = phase >= 0;
      const joined = here & ~present;
      const left = present & ~here;
      // Joiners start infected: that is not a catch.
      const caught = sick & ~infected & here & ~joined;
      const live = phase === Phase.playing && (next === Phase.playing || next === Phase.results);
      if (known) {
        for (let i = 0; i < MAX_CARS; i++) {
          const bit = 1 << i;
          if (joined & bit && i !== me) note("join", i);
          if (left & bit) note("left", i);
          if (live && caught & bit) note("infected", i);
        }
      }
      if (live && caught) lastVictim = best(caught, state, at);
      if (next !== phase) {
        if (next === Phase.results) {
          const clean = here & ~sick;
          log.winner = phase !== Phase.playing ? -1 : clean ? best(clean, state, at) : lastVictim;
        } else if (next === Phase.playing) lastVictim = -1;
      }
      phase = next;
      present = here;
      infected = sick;
    },
    reset(): void {
      phase = -1;
      present = infected = 0;
      lastVictim = log.winner = -1;
    },
  };
  return log;
}
