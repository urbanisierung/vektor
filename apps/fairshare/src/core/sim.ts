/** A room in the shape in which the shell runs simulations, and where everything is between two steps. */
import type { Sim } from "@vektor/shell";
import { ROOMS } from "./rooms";
import type { RoomData } from "./room";
import { World } from "./world";

export interface RoomSim extends Sim {
  world: World;
  timeScale: number;
  /** Counts up with every room that is entered. */
  visits: number;
  /** Before each step: for a player that is a program. */
  before: (() => void) | null;
  enter(room: RoomData): void;
  /** The same room in another state. */
  replace(world: World): void;
  /** x, y, z of oneself, then of all things, then of the least corners of all decks; between two steps. */
  shown: Float32Array;
}

export function createSim(): RoomSim {
  let last = new Float32Array(3);
  let now = new Float32Array(3);
  /** Pressed in a frame without a step: kept for the next one. */
  let kept = 0;
  const read = (out: Float32Array): void => {
    const { me, things, decks, solids } = sim.world;
    out[0] = me.x;
    out[1] = me.y;
    out[2] = me.z;
    let k = 3;
    for (const t of things) {
      out[k++] = t.x;
      out[k++] = t.y;
      out[k++] = t.z;
    }
    for (const d of decks)
      for (const n of d.solids) {
        const s = solids[n]!;
        out[k++] = s.x0;
        out[k++] = s.y0;
        out[k++] = s.z0;
      }
  };
  const sim: RoomSim = {
    world: new World(ROOMS[0]!),
    visits: 0,
    before: null,
    shown: new Float32Array(3),
    enter(room) {
      sim.visits++;
      sim.replace(new World(room));
    },
    replace(world) {
      sim.world = world;
      const { things, decks } = sim.world;
      const size = 3 + things.length * 3 + decks.reduce((n, d) => n + d.solids.length * 3, 0);
      last = new Float32Array(size);
      now = new Float32Array(size);
      sim.shown = new Float32Array(size);
      read(now);
      last.set(now);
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
    setControls({ x, y, buttons, yaw, pitch }) {
      if (sim.before) return;
      const { input } = sim.world;
      input.x = x;
      input.y = y;
      kept |= buttons;
      input.buttons = kept;
      input.yaw = yaw;
      input.pitch = pitch;
    },
    step() {
      sim.before?.();
      last.set(now);
      sim.world.step();
      kept = 0;
      read(now);
    },
    view(alpha) {
      const { shown } = sim;
      for (let i = 0; i < shown.length; i++) {
        const by = now[i]! - last[i]!;
        // What jumps is there at once: the scene lets it glide.
        shown[i] = Math.abs(by) > 0.9 ? now[i]! : last[i]! + by * alpha;
      }
    },
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
  sim.enter(ROOMS[0]!);
  sim.visits = 0;
  return sim;
}
