import type { Camera } from "@vektor/engine";
import { rotate } from "./rotate";

/** The car that a camera follows, as it lies in the sim's floats. The game keeps one and writes it each frame. */
export interface Followed {
  readonly pos: Float32Array<ArrayBuffer>;
  /** xyzw, from its own axes (x right, y up, -z ahead). */
  readonly rot: Float32Array<ArrayBuffer>;
  readonly vel: Float32Array<ArrayBuffer>;
  /** -1..1: how far the wheel is turned. */
  steer: number;
}

export interface ChaseShape {
  /** Metres behind the middle of the car and over it. */
  back: number;
  up: number;
  /** Vertical field of view in degrees, standing and at `fast` m/s. */
  fov: number;
  fovFast: number;
  fast: number;
}
export interface CockpitShape {
  /** The eye, metres from the centre of mass: right, up, ahead. */
  eye: readonly [number, number, number];
  fov: number;
}
export interface Watch {
  /** Standing still at the car's side of things: snaps when the car was put somewhere else. */
  update(camera: Camera, car: Followed, dt: number, back?: boolean, calm?: boolean): void;
}

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const JUMP = 12;

/** From behind, swinging a little towards where the car goes, not where it points: a slide is seen. */
export function chaseCamera(shape: ChaseShape): Watch {
  const last = new Float64Array(3);
  const ahead = new Float64Array(3);
  let yaw = 0;
  let height = 0;
  let pull = 0;
  let speedBefore = 0;
  let begun = false;
  return {
    update(camera, car, dt, back = false, calm = false) {
      const [x, y, z] = [car.pos[0]!, car.pos[1]!, car.pos[2]!];
      const snap = !begun || Math.hypot(x - last[0]!, y - last[1]!, z - last[2]!) > JUMP;
      begun = true;
      last[0] = x;
      last[1] = y;
      last[2] = z;
      rotate(car.rot, 0, 0, 0, -1, ahead);
      const speed = Math.hypot(car.vel[0]!, car.vel[2]!);
      const nose = Math.atan2(ahead[0]!, ahead[2]!);
      let aim = nose;
      if (speed > 3) {
        const way = Math.atan2(car.vel[0]!, car.vel[2]!) - nose;
        const slide = Math.atan2(Math.sin(way), Math.cos(way));
        if (Math.abs(slide) < 1.2) aim += 0.6 * slide * Math.min(1, (speed - 3) / 10);
      }
      const turn = Math.atan2(Math.sin(aim - yaw), Math.cos(aim - yaw));
      yaw = snap ? aim : yaw + turn * ease(9, dt);
      // Kerbs shake the car, not the picture.
      height = snap ? y : height + (y - height) * ease(14, dt);
      const gain = dt > 0 && !snap ? (speed - speedBefore) / dt : 0;
      speedBefore = speed;
      const want = calm ? 0 : Math.max(-0.45, Math.min(0.35, gain * 0.011));
      pull = snap ? 0 : pull + (want - pull) * ease(4, dt);
      const side = back ? -1 : 1;
      const [dx, dz] = [Math.sin(yaw) * side, Math.cos(yaw) * side];
      const arm = shape.back + pull;
      // Uphill the camera sinks behind the car, downhill it rises.
      const slope = Math.max(-0.3, Math.min(0.3, ahead[1]!)) * side;
      camera.position[0] = x - dx * arm;
      camera.position[1] = height + shape.up - slope * arm * 0.8;
      camera.position[2] = z - dz * arm;
      camera.target[0] = x + dx * 6;
      camera.target[1] = height + 0.55 + slope * 6;
      camera.target[2] = z + dz * 6;
      const share = calm ? 0 : Math.min(1, speed / shape.fast) ** 2;
      camera.fov = ((shape.fov + (shape.fovFast - shape.fov) * share) * Math.PI) / 180;
      camera.roll = 0;
    },
  };
}

/** From the driver's eyes. The head leans against the bend and keeps some of the horizon. */
export function cockpitCamera(shape: CockpitShape): Watch {
  const eye = new Float64Array(3);
  const ahead = new Float64Array(3);
  const right = new Float64Array(3);
  let look = 0;
  return {
    update(camera, car, dt, back = false, calm = false) {
      const [ex, ey, ez] = shape.eye;
      rotate(car.rot, 0, ex, ey, -ez, eye);
      // Into the bend, where a driver looks.
      const want = calm || back ? 0 : car.steer * 0.13;
      look += (want - look) * ease(6, dt);
      const side = back ? -1 : 1;
      rotate(car.rot, 0, Math.sin(look), 0, -Math.cos(look) * side, ahead);
      rotate(car.rot, 0, side, 0, 0, right);
      for (let k = 0; k < 3; k++) {
        camera.position[k] = car.pos[k]! + eye[k]!;
        camera.target[k] = camera.position[k]! + ahead[k]! * 10;
      }
      camera.target[1] = camera.target[1]! - 0.35;
      camera.roll = -Math.asin(Math.max(-1, Math.min(1, right[1]!))) * 0.75;
      camera.fov = (shape.fov * Math.PI) / 180;
    },
  };
}
