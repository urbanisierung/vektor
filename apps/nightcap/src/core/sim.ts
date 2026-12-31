/** The night in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import type { Level } from "./level";
import { LEVELS } from "./levels";
import { Night } from "./night";
import type { Happening } from "./world";

export interface NightSim extends Sim {
  night: Night;
  /** Number of the level in the town, -1 for all others. */
  number: number;
  /** Between two steps, 0..1. */
  alpha: number;
  /** Nights begun so far: the scene builds anew when it changes. */
  round: number;
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
  /** 1: as the clock on the wall. */
  timeScale: number;
  /** What has happened since the picture last asked, a few hundred at most. */
  readonly events: Happening[];
  happened: number;
  begin(level: Level, number: number): void;
}

const MOST_EVENTS = 256;

export function createSim(): NightSim {
  const gather = (): void => {
    const { world } = sim.night;
    for (let i = 0; i < world.eventCount && sim.happened < MOST_EVENTS; i++)
      Object.assign(sim.events[sim.happened++]!, world.events[i]);
    world.eventCount = 0;
  };
  const sim: NightSim = {
    night: new Night(LEVELS[0]!),
    number: 0,
    alpha: 1,
    round: 0,
    events: Array.from({ length: MOST_EVENTS }, (): Happening => ({ what: "turn", who: 0, x: 0, y: 0, n: 0 })), // prettier-ignore
    happened: 0,
    before: null,
    begin(level, number) {
      sim.night = new Night(level);
      sim.number = number;
      sim.round++;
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
    setControls() {},
    step() {
      sim.before?.();
      const { night } = sim;
      if (!night.world.over) night.step();
      gather();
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
