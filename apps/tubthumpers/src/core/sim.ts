/** The match in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import type { Mind } from "./bot";
import { Tape } from "./tape";
import { type Input, type Setup, World } from "./world";

export const BIT = { hop: 1, thump: 2, boost: 4, skid: 8 } as const;
export interface TubSim extends Sim {
  world: World;
  readonly tape: Tape;
  /** Between two steps, 0..1. */
  alpha: number;
  minds: Mind[];
  /** Boat of the first and of the second player, -1: nobody. */
  first: number;
  second: number;
  /** What the second player holds; the page writes it. */
  readonly other: { x: number; y: number; buttons: number };
  /** After each step: a drill, a lesson. */
  after: (() => void) | null;
  /** Time stands still for the rules while a goal is shown again. */
  halted: boolean;
  begin(setup: Setup): void;
  /** Another world, with nobody at the helm but the first player. */
  enter(world: World): void;
}
const obey = (input: Input, x: number, y: number, buttons: number): void => {
  input.x = x;
  input.y = y;
  input.hop = (buttons & BIT.hop) !== 0;
  input.thump = (buttons & BIT.thump) !== 0;
  input.boost = (buttons & BIT.boost) !== 0;
  input.skid = (buttons & BIT.skid) !== 0;
};

export function createSim(): TubSim {
  const held = { x: 0, y: 0, buttons: 0 };
  const crew = { name: "", boat: "tug" } as const;
  const setup: Setup = { tub: "rolltop", seed: 1, teams: [[crew], [crew]], twist: "none", seconds: 180 }; // prettier-ignore
  const sim: TubSim = {
    world: new World(setup),
    tape: new Tape(),
    alpha: 1,
    minds: [],
    first: 0,
    second: -1,
    other: { x: 0, y: 0, buttons: 0 },
    after: null,
    halted: false,
    begin: (next) => sim.enter(new World(next)),
    enter(world) {
      sim.world = world;
      sim.minds = [];
      sim.first = 0;
      sim.second = -1;
      sim.after = null;
      sim.halted = false;
      sim.tape.start(sim.world);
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
    setControls({ x, y, buttons }) {
      held.x = x;
      held.y = y;
      held.buttons = buttons;
    },
    step() {
      if (sim.halted) return;
      const { world, first, second, other } = sim;
      const [a, b] = [world.boats[first], world.boats[second]];
      if (a) obey(a.input, held.x, held.y, held.buttons);
      if (b) obey(b.input, other.x, other.y, other.buttons);
      for (const mind of sim.minds) mind.think(world);
      world.step();
      sim.after?.();
      sim.tape.write(world);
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
  sim.tape.start(sim.world);
  return sim;
}
