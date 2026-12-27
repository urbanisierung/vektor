/** The camera: from the side, a little above, ahead of where the kettle runs. */
import type { Engine } from "@vektor/engine";
import type { Level } from "../core/level";
import { S, type World } from "../core/world";

const FOV = 0.62;
/** Units that are seen from below to above. */
const TALL = 10.6;
const HIGH = 1.7;

export interface Eye {
  /** Middle of what it looks at. */
  readonly x: number;
  readonly y: number;
  cut(): void;
  shake(strength: number): void;
  update(dt: number, x: number, y: number, aspect: number): void;
}

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export function createEye(
  { camera, lens }: Engine,
  world: World,
  level: Level,
  lean: boolean,
): Eye {
  camera.near = 0.3;
  let [cx, cy] = [0, 0];
  let ahead = 0;
  let floor = 0;
  let near = 1;
  let shaking = 0;
  let clock = 0;
  let fresh = true;
  return {
    get x() {
      return cx;
    },
    get y() {
      return cy;
    },
    cut() {
      fresh = true;
    },
    shake(strength) {
      shaking = Math.max(shaking, strength);
    },
    update(dt, x, y, aspect) {
      const { state: s } = world;
      clock += dt;
      // On phones held upright less is seen to the sides, so it goes further away.
      const tall = TALL * Math.max(1, 1.35 / aspect);
      const lead = s[S.vx]! * 0.32 + s[S.face]! * 0.9;
      ahead += (lead - ahead) * ease(2.2, dt);
      // The height follows the ground, not every jump.
      if (s[S.on]! > 0) floor = y;
      else floor = Math.max(y - 4.2, Math.min(y + 0.4, floor));
      const [wx, wy] = [x + ahead, floor + 2.6];
      if (fresh) {
        [cx, cy, ahead, floor] = [x + lead, y + 2.6, lead, y];
        near = 1;
      } else {
        cx += (wx - cx) * ease(7, dt);
        cy += (wy - cy) * ease(s[S.on]! > 0 ? 4.5 : wy < cy ? 7 : 3, dt);
      }
      fresh = false;
      const wide = tall * aspect * 0.5;
      cx = Math.max(level.left + wide, Math.min(level.right - wide, cx));
      cy = Math.max(level.bottom + tall * 0.44, cy);
      // At the end it comes close.
      const close = s[S.done]! > 0 ? 0.55 : 1;
      near += (close - near) * ease(1.6, dt);
      const far = (tall / 2 / Math.tan(FOV / 2)) * near;
      shaking *= Math.exp(-7 * dt);
      const [jx, jy] = [
        Math.sin(clock * 47) * shaking * 0.2,
        Math.cos(clock * 61) * shaking * 0.24,
      ];
      const k = 1 - near;
      const [lx, ly] = [cx + (x - cx) * k * 2, cy + (y + 0.9 - cy) * k * 2];
      camera.fov = FOV;
      camera.position[0] = lx + jx - ahead * 0.35;
      camera.position[1] = ly + HIGH * near + jy;
      camera.position[2] = far;
      camera.target[0] = lx + jx;
      camera.target[1] = ly - 0.25 + jy;
      camera.target[2] = 0;
      camera.roll = 0;
      lens.focus = far;
      lens.aperture = lean ? 0 : 0.1;
    },
  };
}
