/** The palace in the shape in which the shell runs simulations. */
import type { Sim } from "@vektor/shell";
import { hallOf } from "./halls";
import { setOut, World } from "./world";

export const BUTTON = { leap: 1, careful: 2, ember: 4, thrust: 8, parry: 16 } as const;
export interface ThawSim extends Sim {
  world: World;
  /** Between two steps, 0..1. */
  alpha: number;
  /** Before each step: for a player that is a program. */
  before: ((world: World) => void) | null;
  /** Counts worlds, so that the picture sees a new one. */
  round: number;
  enter(world: World): void;
  /** Where the figure and its foes are between two steps. */
  readonly at: { x: number; y: number; foes: Float64Array };
}

export function createSim(): ThawSim {
  let buttons = 0;
  let [x, y] = [0, 0];
  const foes = new Float64Array(16);
  const keep = (world: World): void => {
    ({ x, y } = world.hero);
    for (let i = 0; i < world.foes.length; i++) foes[i] = world.foes[i]!.x;
  };
  const sim: ThawSim = {
    world: new World(hallOf("gate"), setOut()),
    alpha: 1,
    before: null,
    round: 0,
    at: { x: 0, y: 0, foes: new Float64Array(16) },
    enter(world) {
      sim.world = world;
      sim.round++;
      buttons = 0;
      keep(world);
      sim.view(1);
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
    setControls(c) {
      const { input } = sim.world;
      input.x = c.x;
      input.y = c.y;
      ({ buttons } = c);
    },
    step() {
      const { world } = sim;
      const { input } = world;
      input.leap = (buttons & BUTTON.leap) !== 0;
      input.careful = (buttons & BUTTON.careful) !== 0;
      input.ember = (buttons & BUTTON.ember) !== 0;
      input.thrust = (buttons & BUTTON.thrust) !== 0;
      input.parry = (buttons & BUTTON.parry) !== 0;
      sim.before?.(world);
      keep(world);
      world.step();
    },
    view(alpha) {
      sim.alpha = alpha;
      const { hero } = sim.world;
      const { at } = sim;
      // Whoever comes back is there at once.
      const near = Math.abs(hero.x - x) < 0.7 && Math.abs(hero.y - y) < 0.7;
      at.x = near ? x + (hero.x - x) * alpha : hero.x;
      at.y = near ? y + (hero.y - y) * alpha : hero.y;
      for (let i = 0; i < sim.world.foes.length; i++) {
        const f = sim.world.foes[i]!;
        at.foes[i] = Math.abs(f.x - foes[i]!) < 0.7 ? foes[i]! + (f.x - foes[i]!) * alpha : f.x;
      }
    },
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
  sim.enter(sim.world);
  return sim;
}
