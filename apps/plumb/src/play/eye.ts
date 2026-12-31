/** The camera: from the side and a little above, wide enough for the next island, wider when much moves. */
import type { Engine } from "@vektor/engine";
import { ISLANDS, LAMP } from "../core/level";
import type { Shown } from "../core/sim";
import { ROW, type World } from "../core/world";

const FOV = 0.55;
/** Where the village is, in `Shown.matrices`. */
const VILLAGE = ROW.village * 16 + 12;
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export interface Eye {
  /** Behind the first menu: the whole mobile, a little aside for the tag. */
  home: boolean;
  cut(): void;
  shake(strength: number): void;
  update(dt: number, time: number, aspect: number): void;
}

export function createEye(
  { camera, lens }: Engine,
  world: World,
  shown: Shown,
  lean: boolean,
): Eye {
  camera.near = 0.3;
  let [cx, cy, tall, side] = [0, 0, 13, 0];
  let fresh = true;
  let shaking = 0;
  let since = 0;
  return {
    home: false,
    cut() {
      fresh = true;
    },
    shake(strength) {
      shaking = Math.max(shaking, strength);
    },
    update(dt, time, aspect) {
      since = world.cut ? since + dt : 0;
      const next = Math.max(0, Math.min(LAMP.island, world.on + (world.hopping ? 0 : world.face)));
      const [nx, ny] = world.spot(next, 0);
      // The washhouse with the village below, which one has to see to understand the knot.
      const both = world.on === ISLANDS.length - 1 && since < 5;
      const done = world.done / 60;
      // Between Pim and where Pim might go.
      let wx = shown.x + (nx - shown.x) * 0.42;
      let wy = shown.y + (ny - shown.y) * 0.4 + 1.5;
      let high = Math.max(9.4, Math.abs(ny - shown.y) * 1.3 + 7);
      if (both) {
        const [vx, vy] = [shown.matrices[VILLAGE]!, shown.matrices[VILLAGE + 1]!];
        wx = (shown.x + vx) / 2 + (world.cut ? 0 : 2);
        wy = (shown.y + vy) / 2 + 1;
        high = (shown.y - vy) * 1.2 + 7;
      }
      if (done > 0) [wx, wy, high] = done < 3.2 ? [shown.x + 0.5, shown.y + 1.4, 7] : [8, 3, 34];
      // An upright phone sees less to the sides, so it goes further away.
      const wide = done > 3.2 ? 44 : done > 0 ? 7 : 11.5;
      high = Math.max(high, wide / aspect);
      // Beside the tag of the menu, on a screen held upright above it.
      if (this.home) {
        high = aspect > 1 ? 6.6 : 9;
        wx = shown.x + 0.4 - (aspect > 1 ? 0.2 * high * aspect : 0);
        wy = shown.y + (aspect > 1 ? 1.2 : -1.1);
      }
      const rate = fresh || this.home ? 1e9 : done > 3.2 ? 0.7 : both ? 1.6 : 2.4;
      cx += (wx - cx) * ease(rate, dt);
      cy += (wy - cy) * ease(rate * 1.15, dt);
      tall += (high - tall) * ease(rate * 0.75, dt);
      side += ((world.face * 0.8 - side) * ease(fresh ? 1e9 : 0.8, dt)) as number;
      // While the game loads no time goes by, and nothing can be reached.
      fresh &&= dt === 0;
      shaking *= Math.exp(-6 * dt);
      const far = tall / 2 / Math.tan(FOV / 2);
      const [jx, jy] = [Math.sin(time * 47) * shaking * 0.12, Math.cos(time * 61) * shaking * 0.14];
      camera.fov = FOV;
      camera.position[0] = cx - side * 0.09 * far + 0.25 * Math.sin(time * 0.21) + jx;
      camera.position[1] = cy + 0.15 * far + 0.2 * Math.sin(time * 0.17) + jy;
      camera.position[2] = far;
      camera.target[0] = cx + jx;
      camera.target[1] = cy + jy;
      camera.target[2] = -0.6;
      camera.roll = 0;
      lens.focus = Math.hypot(
        camera.position[0] - shown.x,
        camera.position[1] - shown.y,
        far - 0.9,
      );
      lens.aperture = lean ? 0 : 0.16;
    },
  };
}
