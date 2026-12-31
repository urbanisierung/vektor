/** The camera: over the shoulder of a farmer, or far enough to see whom they live on. One wheel goes all the way. */
import type { Engine } from "@vektor/engine";
import { type Gait, STAND, type Tortoise } from "../look/tortoise";
import { smooth } from "../look/noise";

export interface Eye {
  /** 0 close by, 1 all of her and the country. */
  zoom: number;
  /** Around the farmer, 0: towards her head. */
  turn: number;
  /** A little up or down, -1..1. */
  tip: number;
  /** For the title and for tales: goes slowly around by itself. */
  idle: boolean;
  /** Looks at this place on the shell instead, or null. */
  watch: { x: number; z: number; zoom: number; turn: number } | null;
  /** Looks into this eye: that of the hill. */
  hob: { x: number; y: number; z: number; yaw: number } | null;
  /** World yaw in which "up" on the stick goes, against the shell's own. */
  readonly yaw: number;
  update(dt: number, time: number, at: { x: number; y: number; z: number }, cut: boolean): void;
}
const NEAR = 10.5;
const FAR = 178;

export function createEye(engine: Engine, tortoise: Tortoise, gait: () => Gait): Eye {
  const { camera, lens } = engine;
  const now = { zoom: 0.42, turn: 0, x: 0, y: 0, z: 0, tip: 0 };
  const eye: Eye = {
    zoom: 0.36,
    turn: 0,
    tip: 0,
    idle: false,
    watch: null,
    hob: null,
    get yaw() {
      return now.turn;
    },
    update(dt, time, at, cut) {
      const { middle } = tortoise;
      const to = eye.watch;
      const zoom = to?.zoom ?? eye.zoom;
      const k = cut ? 1 : 1 - Math.exp(-dt * 5);
      const slow = cut ? 1 : 1 - Math.exp(-dt * 2.2);
      now.zoom += (zoom - now.zoom) * (to ? slow : k);
      now.tip += (eye.tip - now.tip) * k;
      const turn = (to?.turn ?? eye.turn) + (eye.idle ? time * 0.035 : 0);
      now.turn += (turn - now.turn) * (to ? slow : k);
      // Far out one looks at her, not at the farmer.
      const all = smooth(0.55, 0.95, now.zoom);
      const [wx, wy, wz] = [(to?.x ?? at.x) * (1 - all), at.y * (1 - all) + 1 * all, (to?.z ?? at.z) * (1 - all) + 7 * all]; // prettier-ignore
      now.x += (wx - now.x) * Math.min(1, slow * 1.4);
      now.y += (wy - now.y) * slow;
      now.z += (wz - now.z) * Math.min(1, slow * 1.4);
      const [s, c] = [Math.sin(middle.yaw), Math.cos(middle.yaw)];
      const x = middle.x + c * now.x + s * now.z;
      const z = middle.z - s * now.x + c * now.z;
      const y = middle.y + STAND + now.y + 1.2;
      const far = NEAR * (FAR / NEAR) ** now.zoom;
      const pitch = Math.min(1.35, Math.max(0.05, 0.62 - 0.36 * smooth(0.25, 1, now.zoom) + now.tip * 0.5)); // prettier-ignore
      const way = middle.yaw + now.turn;
      const [ex, high, ez] = [x - Math.sin(way) * Math.cos(pitch) * far, y + Math.sin(pitch) * far, z - Math.cos(way) * Math.cos(pitch) * far]; // prettier-ignore
      // Never into a hill.
      const ey = Math.max(high, gait().ground(ex, ez) + 2.5);
      camera.position[0] = ex;
      camera.position[1] = ey;
      camera.position[2] = ez;
      camera.target[0] = x;
      camera.target[1] = y;
      camera.target[2] = z;
      lens.focus = far;
      if (eye.hob) {
        const h = eye.hob;
        const [hs, hc] = [Math.sin(h.yaw + 0.9), Math.cos(h.yaw + 0.9)];
        const back = 17 + 1.5 * Math.sin(time * 0.1);
        camera.position[0] = h.x + hs * back;
        camera.position[1] = h.y + 1.5;
        camera.position[2] = h.z + hc * back;
        camera.target[0] = h.x - hs * 4;
        // The words stand below: the eye goes above them.
        camera.target[1] = h.y - 2.2;
        camera.target[2] = h.z - hc * 4;
        lens.focus = back;
      }
      lens.aperture = 0.012 * smooth(0.4, 0, now.zoom);
      lens.cut = cut;
    },
  };
  return eye;
}
