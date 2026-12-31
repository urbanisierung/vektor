/** The camera: over the city, north always up. It rises with speed, comes down to whoever walks, and looks to where one is going. */
import type { Engine } from "@vektor/engine";
import type { CitySim } from "../core/sim";

export interface Eye {
  /** What it looks at. */
  x: number;
  z: number;
  high: number;
  /** Over the title: it wanders over the city by itself. */
  roam: boolean;
  /** Calmer pictures: no shaking, less rising and falling. */
  calm: boolean;
  cut(): void;
  shake(force: number): void;
  update(dt: number, time: number, aspect: number): void;
}
/** How far the camera leans back from straight down. */
const LEAN = 0.3;
export function createEye(engine: Engine, sim: CitySim): Eye {
  const { camera, lens } = engine;
  let fresh = true;
  let trauma = 0;
  let [ax, az] = [0, 0];
  let y = 0;
  const eye: Eye = {
    x: 0,
    z: 0,
    high: 40,
    roam: false,
    calm: false,
    cut() {
      fresh = true;
    },
    shake(force) {
      trauma = Math.min(1, Math.max(trauma, force));
    },
    update(dt, time, aspect) {
      const { world, alpha: a } = sim;
      const { me } = world;
      const ease = (rate: number): number => (fresh ? 1 : 1 - Math.exp(-rate * dt));
      const v = me.car;
      const x = v ? v.px + (v.x - v.px) * a : me.px + (me.x - me.px) * a;
      const z = v ? v.pz + (v.z - v.pz) * a : me.pz + (me.z - me.pz) * a;
      const quick = Math.hypot(me.vx, me.vz);
      let want = v ? 34 + Math.min(34, quick * 1.5) : 25 + quick * 0.9;
      if (world.ferry.t > 0) want = 46;
      if (world.air.on && v) want += 6;
      // Inside of a hall it looks in from close by.
      if (world.city.coverAt(x, z) > 0) want = Math.min(want, 27);
      if (eye.calm && v) want = 46;
      if (eye.roam) want = 62;
      eye.high += (want - eye.high) * ease(want > eye.high ? 1.1 : 0.7);
      // Ahead, slowly, so that no turn of the wheel swings the city about.
      const k = v ? 0.78 : 0.5;
      const [wx, wz] = eye.roam ? [0, 0] : [me.vx * k, me.vz * k];
      const l = Math.hypot(wx, wz);
      const most = 17;
      const cap = l > most ? most / l : 1;
      ax += (wx * cap - ax) * ease(1.7);
      az += (wz * cap - az) * ease(1.7);
      if (eye.roam) {
        const t = time * 0.021 + 2.2;
        eye.x = 10 + Math.cos(t) * 130;
        eye.z = 40 + Math.sin(t * 2) * 90;
        y = 4;
      } else {
        const [tx, tz] = [x + ax, z + az];
        const near = ease(12);
        eye.x += (tx - eye.x) * near;
        eye.z += (tz - eye.z) * near;
        y += ((v && v.flying ? v.y * 0.4 : world.city.land(x, z)) - y) * ease(3);
      }
      if (fresh) lens.cut = true;
      fresh = false;
      trauma = Math.max(0, trauma - dt * 1.9);
      const q = eye.calm ? 0 : trauma * trauma * 0.9;
      const [jx, jz] = [Math.sin(time * 61) * q, Math.sin(time * 47 + 1) * q];
      // An upright phone shows as much to both sides.
      const h = eye.high * (aspect < 1 ? 1.45 : aspect > 1.9 ? 0.94 : 1);
      camera.position.set([eye.x + jx, y + h, eye.z + h * LEAN + jz]);
      camera.target.set([eye.x + jx * 0.6, y, eye.z + jz * 0.6]);
      camera.fov = 0.86;
      camera.near = 1;
      lens.aperture = 0;
      lens.focus = h;
      lens.rush = 0;
    },
  };
  return eye;
}
