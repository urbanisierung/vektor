/** The camera: high above and at an angle, so that all of the garden can be read; at the end it rises to look straight down. */
import { type Engine, isLean } from "@vektor/engine";
import type { NightSim } from "../core/sim";
import type { Scene } from "../scene";

const FOV = 0.5;
export type View = "play" | "home" | "above" | "near";
export interface Eye {
  view: View;
  /** Leans and shakes less. */
  calm: boolean;
  shake(strength: number): void;
  /** Without a way between. */
  jump(): void;
  update(dt: number, time: number, aspect: number): void;
}
export function createEye(engine: Engine, sim: NightSim, scene: Scene): Eye {
  const { camera, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  camera.near = 0.3;
  const at = { x: 0, y: 0, z: 0, yaw: 0 };
  const now = { x: 0, y: 0, z: 0, far: 40, pitch: 1, turn: 0, side: 0 };
  let [shaking, tilt, yaw, cut] = [0, 0, 0, true];
  const eye: Eye = {
    view: "play",
    calm: false,
    shake(strength) {
      shaking = Math.max(shaking, strength * (eye.calm ? 0.25 : 1));
    },
    jump() {
      cut = true;
    },
    update(dt, time, aspect) {
      const garden = scene.garden;
      if (!garden) return;
      const [hx, hz] = garden.half;
      scene.where(0, at);
      if (sim.world.mowers[1]) {
        const x = at.x;
        const z = at.z;
        scene.where(1, at);
        at.x = (at.x + x) / 2;
        at.z = (at.z + z) / 2;
      }
      const half = Math.tan(FOV / 2);
      const { view } = eye;
      const want = { x: 0, y: 0, z: 0, far: 30, pitch: 1, turn: 0, side: 0 };
      if (view === "above") {
        want.pitch = 1.5;
        // The results lie on the left: the garden has the rest, or on an upright phone what is above them.
        const wide = aspect > 1.2 ? Math.min(0.55, 520 / innerWidth + 0.04) : 0;
        want.side = wide;
        want.far = Math.max((hz + 1.6) / half, (hx + 1.6) / (half * aspect * (1 - wide)));
        want.z = aspect < 1 ? want.far * half * 0.34 : 0;
      } else if (view === "home") {
        want.pitch = 0.5;
        want.far = aspect < 1 ? 27 : 21;
        want.turn = 0.42 + Math.sin(time * 0.07) * 0.18;
        want.z = hz * 0.12;
        want.y = 0.6;
        want.side = aspect > 1.2 ? 0.27 : 0;
        if (aspect < 1) want.z += 5;
      } else if (view === "near") {
        want.pitch = 0.62;
        want.far = 9;
        want.x = at.x;
        want.z = at.z;
        want.y = at.y + 0.4;
        want.turn = 0.5;
      } else {
        want.pitch = aspect < 0.8 ? 1.16 : 1.02;
        const s = Math.sin(want.pitch);
        // Whole, if that is near enough to see something; else it goes along.
        const all = Math.max((hz * s + 1.2) / half, (hx + 1.5) / (half * aspect) + hz * Math.cos(want.pitch)); // prettier-ignore
        const most = aspect < 0.8 ? 46 : lean ? 38 : 50;
        want.far = Math.min(all, most);
        const vx = want.far * half * aspect;
        const vz = (want.far * half) / s;
        const slackX = Math.max(0, hx + 1.4 - vx);
        const slackZ = Math.max(0, hz + 1.4 - vz);
        want.x = slackX > 0 ? Math.max(-slackX, Math.min(slackX, at.x)) : at.x * 0.07;
        want.z = (slackZ > 0 ? Math.max(-slackZ, Math.min(slackZ, at.z)) : at.z * 0.07) + 0.4;
        want.y = at.y * 0.4;
      }
      const k = cut ? 1 : 1 - Math.exp(-(view === "play" ? 3.4 : 1.7) * dt);
      for (const f of ["x", "y", "z", "far", "pitch", "turn", "side"] as const) now[f] += (want[f] - now[f]) * k; // prettier-ignore
      cut = false;
      shaking *= Math.exp(-6 * dt);
      const swing = Math.atan2(Math.sin(at.yaw - yaw), Math.cos(at.yaw - yaw));
      yaw += swing * (1 - Math.exp(-6 * dt));
      const leaned = view === "play" && !eye.calm && !sim.world.mowers[1] ? Math.max(-1, Math.min(1, swing)) * 0.014 : 0; // prettier-ignore
      tilt += (leaned - tilt) * (1 - Math.exp(-7 * dt));
      const jx = Math.sin(time * 47) * shaking * 0.2;
      const jy = Math.cos(time * 61) * shaking * 0.2;
      const c = Math.cos(now.turn);
      const s = Math.sin(now.turn);
      const shift = -now.side * now.far * half * aspect;
      const tx = now.x + c * shift + jx;
      const tz = now.z - s * shift + jy;
      camera.target[0] = tx;
      camera.target[1] = now.y;
      camera.target[2] = tz;
      const flat = Math.cos(now.pitch) * now.far;
      camera.position[0] = tx + s * flat;
      camera.position[1] = now.y + Math.sin(now.pitch) * now.far;
      camera.position[2] = tz + c * flat;
      camera.fov = FOV;
      camera.roll = tilt;
      lens.focus = view === "near" ? 9 : now.far;
      lens.aperture = lean
        ? 0
        : view === "above"
          ? 0
          : view === "home"
            ? 0.35
            : view === "near"
              ? 0.12
              : 0.18;
    },
  };
  return eye;
}
