/** The camera: from high above and a little before the clock, so that every gate can be seen. */
import { type Engine, isLean } from "@vektor/engine";
import type { NightSim } from "../core/sim";

const FOV = 0.62;
export interface Eye {
  /** Behind menus it goes slowly around. */
  home: boolean;
  shake(strength: number): void;
  update(dt: number, time: number, aspect: number): void;
}
export function createEye(engine: Engine, sim: NightSim): Eye {
  const { camera, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  let [x, y, shaking, home] = [0, 0, 0, 1];
  camera.near = 0.3;
  return {
    home: true,
    shake(strength) {
      shaking = Math.max(shaking, strength);
    },
    update(dt, time, aspect) {
      const s = sim.world.living;
      const ease = 1 - Math.exp(-3 * dt);
      // A little towards the player, less than one notices.
      x += ((s?.x ?? 0) * 0.13 - x) * ease;
      y += ((s?.y ?? 0) * 0.13 - y) * ease;
      home += ((this.home ? 1 : 0) - home) * (1 - Math.exp(-1.8 * dt));
      shaking *= Math.exp(-7 * dt);
      // Whole on every screen: an upright phone is as wide as the clock.
      const half = Math.tan(FOV / 2);
      const far = Math.max(11.1 / half, 13.2 / (half * aspect)) * (1 - 0.42 * home);
      const pitch = (aspect < 0.8 ? 1.2 : 1.02) - 0.42 * home;
      const turn = home * (0.35 + 0.12 * Math.sin(time * 0.09));
      const [jx, jy] = [Math.sin(time * 47) * shaking * 0.16, Math.cos(time * 61) * shaking * 0.16];
      const aside = aspect > 1 ? -5.4 * home : 0;
      camera.target[0] = x + aside * Math.cos(turn) + jx;
      camera.target[1] = 0;
      camera.target[2] = y + 0.35 + aside * -Math.sin(turn) + jy;
      camera.position[0] = camera.target[0]! + Math.sin(turn) * Math.cos(pitch) * far;
      camera.position[1] = Math.sin(pitch) * far;
      camera.position[2] = camera.target[2]! + Math.cos(turn) * Math.cos(pitch) * far;
      camera.fov = FOV;
      camera.roll = 0;
      lens.focus = far;
      lens.aperture = lean ? 0 : 0.05 + 0.25 * home;
    },
  };
}
