/** The camera. Now one gantry over the long side; workstream `show` owns this folder: cameras, replays, scenes between play. */
import { Match } from "@vektor/football-wasm";
import type { Part, Stage } from "../part";

export function createShow({ engine, sim, seen }: Stage): Part & {
  /** Before all parts: decides what is shown, the match or a replay. */
  direct(dt: number): void;
} {
  const { camera } = engine;
  camera.fov = 0.3;
  let [x, z] = [0, 0];
  let first = true;
  return {
    direct(dt) {
      seen.dt = dt;
      seen.floats.set(sim.floats);
      seen.words.set(sim.words);
    },
    update(dt) {
      const f = seen.floats;
      const to = f[Match.pos]! + f[Match.vel]! * 0.4;
      const across = f[Match.pos + 2]!;
      const ease = first ? 1 : 1 - Math.exp(-dt * 2.2);
      first = false;
      x += (Math.max(-40, Math.min(40, to)) - x) * ease;
      z += (across * 0.45 - z) * ease;
      camera.position[0] = x * 0.72;
      camera.position[1] = 24;
      camera.position[2] = 82;
      camera.target[0] = x;
      camera.target[1] = 0.5;
      camera.target[2] = z;
    },
  };
}
