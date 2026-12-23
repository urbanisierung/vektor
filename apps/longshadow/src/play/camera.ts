import type { Camera } from "@vektor/engine";
import { Hero, type Valley } from "@vektor/longshadow-wasm";

/** Metres behind her, and how close the camera comes to walls. */
const AWAY = 4.6;
const ROOM = 0.35;

/** Looks over Tam's shoulder and stays in front of walls and ground. */
export function createCamera(camera: Camera, valley: Pick<Valley, "ray">) {
  let away = AWAY;
  return {
    update(floats: Float32Array, yaw: number, pitch: number, dt: number): void {
      const x = floats[Hero.pos]!;
      const y = floats[Hero.pos + 1]! + 1.55;
      const z = floats[Hero.pos + 2]!;
      const flat = Math.cos(pitch);
      const dx = Math.sin(yaw) * flat;
      const dy = -Math.sin(pitch) + 0.12;
      const dz = Math.cos(yaw) * flat;
      const length = Math.hypot(dx, dy, dz);
      const free = valley.ray(x, y, z, dx / length, dy / length, dz / length, AWAY + ROOM) - ROOM;
      // In at once, out slowly.
      away = Math.max(0.5, Math.min(free, away + (AWAY - away) * Math.min(1, 4 * dt)));
      camera.position[0] = x + (dx / length) * away;
      camera.position[1] = y + (dy / length) * away;
      camera.position[2] = z + (dz / length) * away;
      camera.target[0] = x;
      camera.target[1] = y;
      camera.target[2] = z;
      camera.fov = 0.95;
    },
  };
}
