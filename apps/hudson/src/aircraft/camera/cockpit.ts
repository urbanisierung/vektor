/** From the pilot's seat: the head leans and trembles a little, and can turn. */
import { Plane } from "@vektor/hudson-wasm";
import { toWorld } from "../craft";
import { aimUp, clamp, DEG, ease } from "./aim";
import { placesOf } from "./places";
import type { Seeing, Viewpoint } from "./seeing";

export function createCockpit(seeing: Seeing): Viewpoint {
  const { camera, craft } = seeing;
  const { axes } = craft;
  const eye = new Float64Array(3);
  const forward = new Float64Array(3);
  const up = new Float64Array(3);
  let speed = 0;
  let surge = 0;
  let sway = 0;
  let sink = 0;
  let clock = 0;

  /** A direction of the aircraft's axes into the world's. */
  const turned = (out: Float64Array, x: number, y: number, z: number): void => {
    for (let c = 0; c < 3; c++) out[c] = axes[c]! * x + axes[3 + c]! * y + axes[6 + c]! * z;
  };

  return {
    update(dt, cut) {
      const { seat, nod } = placesOf(craft.kind);
      const { velocity, floats } = craft;
      const still = seeing.reducedMotion;
      const whole = Math.hypot(velocity[0]!, velocity[1]!, velocity[2]!);
      if (cut) {
        speed = whole;
        surge = sway = sink = 0;
      } else if (dt > 0) {
        clock += dt;
        const follow = ease(2.5, dt);
        surge += ((whole - speed) / dt - surge) * follow;
        sway += (floats[Plane.turnRate]! - sway) * follow;
        sink += (floats[Plane.load]! - 1 - sink) * follow;
        speed = whole;
      }
      const lean = still ? 0 : clamp(sway * 0.2, -0.05, 0.05);
      const shake = still ? 0 : floats[Plane.shake]! * 0.008 + craft.power * 0.0008;
      const { yaw } = seeing;
      const pitch = seeing.pitch - nod;
      // Looking back, the head goes to that side and a little forward, past the seat.
      const behind = clamp((Math.abs(yaw) - 60 * DEG) / (90 * DEG), 0, 1);
      eye[0] = seat[0] + lean + Math.sign(yaw) * 0.14 * behind + shake * Math.sin(clock * 83);
      eye[1] =
        seat[1] -
        (still ? 0 : clamp(sink * 0.02, -0.02, 0.03)) +
        shake * (Math.sin(clock * 97) + Math.sin(clock * 61)) * 0.7;
      eye[2] = seat[2] + (still ? 0 : clamp(surge * 0.006, -0.04, 0.04)) - 0.05 * behind;

      const roll = still ? 0 : clamp(sway * 0.25, -0.07, 0.07);
      const level = Math.cos(pitch);
      const fx = Math.sin(yaw) * level;
      const fy = Math.sin(pitch);
      const fz = -Math.cos(yaw) * level;
      turned(forward, fx, fy, fz);
      // Up of the turned head, then leaned about the line of sight.
      const ux = -Math.sin(yaw) * Math.sin(pitch);
      const uy = level;
      const uz = Math.cos(yaw) * Math.sin(pitch);
      const c = Math.cos(roll);
      const s = Math.sin(roll);
      turned(up, ux * c + Math.cos(yaw) * s, uy * c, uz * c + Math.sin(yaw) * s);

      craft.view.inside = true;
      craft.view.eye.set(eye);
      toWorld(eye, craft, eye[0], eye[1], eye[2]);
      camera.fov = clamp((62 * DEG) / seeing.zoom, 30 * DEG, 80 * DEG);
      camera.near = 0.05;
      aimUp(camera, eye, forward, up);
    },
  };
}
