/** The camera: from the side, a little above, ahead of whoever runs, closer in a duel. */
import { type Engine, isLean } from "@vektor/engine";
import type { ThawSim } from "../core/sim";

const FOV = 0.5;
const { max, min, tan, exp, sin, cos, abs } = Math;
export interface Eye {
  /** Behind menus: a slow look around. */
  home: boolean;
  /** 0..1: comes close, for a scene. */
  close: number;
  shake(strength: number): void;
  cut(): void;
  update(dt: number, time: number, aspect: number): void;
}
export function createEye(engine: Engine, sim: ThawSim): Eye {
  const { camera, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  let [x, y, far, ahead, shaking, quick] = [0, 0, 14, 0, 0, 0];
  let fresh = true;
  let [wasX, wasY] = [0, 0];
  camera.near = 0.4;
  const eye: Eye = {
    home: false,
    close: 0,
    shake(strength) {
      shaking = max(shaking, strength);
    },
    cut() {
      fresh = true;
    },
    update(dt, time, aspect) {
      const { world, at } = sim;
      const { hero, hall } = world;
      // Set back to a fire, or to where a step of the lesson begins: the picture is there at once.
      if (abs(at.x - wasX) > 3 || abs(at.y - wasY) > 5) fresh = true;
      wasX = at.x;
      wasY = at.y;
      if (fresh) lens.cut = true;
      const foe = world.against >= 0 ? world.foes[world.against] : undefined;
      const duel = foe !== undefined && hero.state !== "lost";
      const want = duel ? (foe.x - at.x) * 0.5 : hero.dir * (abs(hero.vx) > 2 ? 2.1 : 1.1);
      const ease = (rate: number): number => (fresh ? 1 : 1 - exp(-rate * dt));
      ahead += (want - ahead) * ease(1.6);
      const half = tan(FOV / 2);
      // As high as four of her, a little more in a run, and at least so wide that a leap ends in the picture.
      quick += ((abs(hero.vx) > 2 || hero.vy < -3 ? 1 : 0) - quick) * ease(1.1);
      const base =
        max((6.7 + 0.8 * quick) / 2 / half, (8.4 + quick) / 2 / (half * aspect)) *
        (duel ? 0.86 : 1) *
        (1 - 0.3 * eye.close);
      far += ((eye.home ? base * 0.95 : base) - far) * ease(2);
      const [hx, hy] = [far * half * aspect, far * half];
      let tx = at.x + ahead;
      // Whoever crouches or hangs looks down, whoever climbs looks up.
      const look = hero.state === "climb" ? 0.8 : hero.state === "crouch" ? -1.2 : 0; // prettier-ignore
      let ty = at.y + 1.95 + look;
      if (eye.home) tx += sin(time * 0.05) * 1.5 + (aspect > 1 ? -hx * 0.42 : 0);
      // Nobody sees past the ends of a hall, nor far below it.
      const wide = min(hx - 2.4, hall.w / 2 - 0.1);
      tx = max(wide, min(hall.w - wide, tx));
      ty = max(hy + 0.5, ty);
      x += (tx - x) * ease(3.4);
      y += (ty - y) * ease(hero.vy < -6 ? 9 : 3.2);
      fresh = false;
      shaking *= exp(-6 * dt);
      const [jx, jy] = [sin(time * 47) * shaking * 0.12, cos(time * 61) * shaking * 0.12];
      const tilt = 0.075 + 0.012 * sin(time * 0.21);
      const side = 0.022 * sin(time * 0.13) + (eye.home ? 0.12 : 0);
      camera.target[0] = x + jx;
      camera.target[1] = y + jy;
      camera.target[2] = 0;
      camera.position[0] = x + jx + sin(side) * far;
      camera.position[1] = y + jy + sin(tilt) * far;
      camera.position[2] = cos(tilt) * cos(side) * far;
      camera.fov = FOV;
      camera.roll = 0;
      lens.focus = far;
      lens.aperture = lean ? 0 : 0.045;
    },
  };
  return eye;
}
