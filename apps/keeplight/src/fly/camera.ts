/** Follows the bird; while it rests at a lamp, both are in the picture. */
import type { Engine } from "@vektor/engine";
import { Fly, turnTo } from "./flight";

export interface Chase {
  /** The lamp's flame while the bird rests at it, null in flight. */
  look: { x: number; y: number; z: number } | null;
  /** The middle of the three rings behind the lamp, null when there are none. */
  rings: { x: number; y: number; z: number } | null;
  /** Share of the picture's height that the card covers from below, 0..0.6: what matters stays above it. */
  covered: number;
  /** The same from the right. */
  aside: number;
  /** Width through height of the picture. */
  aspect: number;
  /** Jumps behind the bird. */
  cut(): void;
  update(floats: Float32Array, dt: number): void;
}

/** At a lamp. */
const FOV = 0.9;

export function createChase(engine: Engine, height: (x: number, z: number) => number): Chase {
  const { camera } = engine;
  camera.near = 0.2;
  let yaw = 0;
  let pitch = 0;
  let near = 0;
  let hung = 0;
  let fresh = true;
  const last = { x: 0, y: 0, z: 0 };
  const far = { x: 0, y: 0, z: 0 };
  const eye = new Float64Array(3);
  const at = new Float64Array(3);
  const chase: Chase = {
    look: null,
    rings: null,
    covered: 0,
    aside: 0,
    aspect: 16 / 9,
    cut() {
      fresh = true;
    },
    update(floats, dt) {
      const ease = (rate: number): number => (fresh ? 1 : 1 - Math.exp(-rate * dt));
      yaw += turnTo(yaw, floats[Fly.yaw]!) * ease(3.4);
      pitch += (floats[Fly.pitch]! - pitch) * ease(2.6);
      const { look } = chase;
      if (look) Object.assign(last, look);
      const { rings } = chase;
      if (rings) Object.assign(far, rings);
      hung += ((rings ? 1 : 0) - hung) * (near < 0.05 ? 1 : ease(3));
      near += ((look ? 1 : 0) - near) * ease(2.4);
      const k = near * near * (3 - 2 * near);
      const [x, y, z] = [floats[0]!, floats[1]!, floats[2]!];
      const fast = Math.min(1, Math.max(0, (floats[Fly.speed]! - 14) / 16));
      const back = 7.4 - 1.2 * fast;
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      // In flight: behind and a little above, looking past the bird.
      eye[0] = x + s * back * Math.cos(pitch * 0.6);
      eye[1] = y + 2.1 - Math.sin(pitch * 0.6) * back;
      eye[2] = z + c * back * Math.cos(pitch * 0.6);
      at[0] = x - s * 9;
      at[1] = y + 0.4 + Math.sin(pitch) * 9;
      at[2] = z - c * 9;
      if (k > 0.001) {
        // At a lamp: from the side, so that bird and flame stand beside each other.
        const [dx, dz] = [last.x - x, last.z - z];
        const l = Math.hypot(dx, dz) || 1;
        const [ux, uz] = [dx / l, dz / l];
        const wide = Math.max(1, 1.25 / Math.max(0.45, chase.aspect));
        const [px, pz] = [
          x - ux * 5.2 * wide + uz * 3.4 * wide,
          z - uz * 5.2 * wide - ux * 3.4 * wide,
        ];
        const py = Math.max(y, last.y) + 1.5;
        const shift = chase.aside * 9;
        const fx = x + dx * 0.55;
        const fz = z + dz * 0.55;
        const reach = Math.hypot(fx - px, fz - pz) || 1;
        const beyond = Math.hypot(far.x - px, far.z - pz) || 1;
        // Towards bird and lamp, or rather to the rings if there are any.
        const h = 0.75 * hung;
        const tx =
          px + (((fx - px) / reach) * (1 - h) + ((far.x - px) / beyond) * h) * 8 - uz * shift;
        const tz =
          pz + (((fz - pz) / reach) * (1 - h) + ((far.z - pz) / beyond) * h) * 8 + ux * shift;
        // What matters stands in the middle of what the card leaves free.
        const lamp = (y + (last.y - y) * 0.5 - py) / reach;
        const rise = lamp + ((far.y - py) / beyond - lamp) * 0.5 * hung;
        const ty = py + (rise - chase.covered * Math.tan(FOV / 2)) * 8;
        eye[0]! += (px - eye[0]!) * k;
        eye[1]! += (py - eye[1]!) * k;
        eye[2]! += (pz - eye[2]!) * k;
        at[0]! += (tx - at[0]!) * k;
        at[1]! += (ty - at[1]!) * k;
        at[2]! += (tz - at[2]!) * k;
      }
      const low = Math.max(0, height(eye[0]!, eye[2]!)) + 0.9;
      if (eye[1]! < low) eye[1] = low;
      camera.position.set(eye);
      camera.target.set(at);
      camera.fov = 1.02 + 0.2 * fast * (1 - k) + (FOV - 1.02) * k;
      camera.roll = -floats[Fly.bank]! * 0.22 * (1 - k);
      fresh = false;
    },
  };
  return chase;
}
