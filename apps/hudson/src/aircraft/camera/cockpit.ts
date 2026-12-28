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
  /** Where the head is on its way from one glance to the next: eye, turn, nod, and the tangents of both half angles. */
  const pose = new Float64Array(7);
  const wanted = new Float64Array(7);

  /** A direction of the aircraft's axes into the world's. */
  const turned = (out: Float64Array, x: number, y: number, z: number): void => {
    for (let c = 0; c < 3; c++) out[c] = axes[c]! * x + axes[3 + c]! * y + axes[6 + c]! * z;
  };

  return {
    update(dt, cut) {
      const to = placesOf(craft.kind).glances[seeing.glance];
      wanted.set(to.eye);
      wanted[3] = to.turn;
      wanted[4] = to.nod;
      wanted[5] = Math.tan(to.fov / 2);
      wanted[6] = Math.tan(to.wide / 2);
      const move = cut || seeing.reducedMotion ? 1 : ease(7, dt);
      for (let i = 0; i < 7; i++) pose[i]! += (wanted[i]! - pose[i]!) * move;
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
      const yaw = seeing.yaw + pose[3]!;
      const pitch = seeing.pitch - pose[4]!;
      // Looking back, the head goes to that side and a little forward, past the seat.
      const behind = clamp((Math.abs(yaw) - 60 * DEG) / (90 * DEG), 0, 1);
      eye[0] = pose[0]! + lean + Math.sign(yaw) * 0.14 * behind + shake * Math.sin(clock * 83);
      eye[1] =
        pose[1]! -
        (still ? 0 : clamp(sink * 0.02, -0.02, 0.03)) +
        shake * (Math.sin(clock * 97) + Math.sin(clock * 61)) * 0.7;
      eye[2] = pose[2]! + (still ? 0 : clamp(surge * 0.006, -0.04, 0.04)) - 0.05 * behind;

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
      const { view } = craft;
      view.forward[0] = fx;
      view.forward[1] = fy;
      view.forward[2] = fz;
      view.up[0] = ux * c + Math.cos(yaw) * s;
      view.up[1] = uy * c;
      view.up[2] = uz * c + Math.sin(yaw) * s;
      turned(up, view.up[0], view.up[1], view.up[2]);

      view.inside = true;
      view.eye.set(eye);
      toWorld(eye, craft, eye[0], eye[1], eye[2]);
      // On a narrow screen everything still has to fit across.
      const half = Math.atan(Math.max(pose[5]!, pose[6]! / seeing.aspect));
      camera.fov = clamp((2 * half) / seeing.zoom, 30 * DEG, 105 * DEG);
      camera.near = 0.05;
      aimUp(camera, eye, forward, up);
    },
  };
}
