import type { Camera } from "@vektor/engine";
import { rotate } from "./rotate";
import { createShake } from "./shake";

/** The car that a camera follows, as it lies in the sim's floats. The game keeps one and writes it each frame. */
export interface Followed {
  readonly pos: Float32Array<ArrayBuffer>;
  /** xyzw, from its own axes (x right, y up, -z ahead). */
  readonly rot: Float32Array<ArrayBuffer>;
  readonly vel: Float32Array<ArrayBuffer>;
  /** -1..1: how far the wheel is turned. */
  steer: number;
  /** What the wheels run over, 0 smooth .. 1 gravel; a blow in this frame, 0..1. */
  rough?: number;
  hit?: number;
  /** Radians to the right of its way: where the road goes, which a driver looks at. */
  gaze?: number;
  /** The player's wish for shaking, 0..1; 1 without it. */
  shake?: number;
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
/** A camera screwed to the car: over the nose, over the driver's head. */
export interface MountShape extends CockpitShape {
  fovFast: number;
  /** m/s. */
  fast: number;
  /** Radians that it looks down. */
  down: number;
}
export interface Watch {
  /** Standing still at the car's side of things: snaps when the car was put somewhere else. */
  update(camera: Camera, car: Followed, dt: number, back?: boolean, calm?: boolean): void;
}

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const JUMP = 12;
/** m/s at which the air shakes most. */
const STORM = 90;

const shaken = (shake: ReturnType<typeof createShake>, car: Followed, dt: number, calm: boolean) =>
  shake.update(
    dt,
    Math.min(1, Math.hypot(car.vel[0]!, car.vel[2]!) / STORM),
    car.rough ?? 0,
    car.hit ?? 0,
    calm ? 0 : (car.shake ?? 1),
  );

/** From behind, swinging a little towards where the car goes, not where it points: a slide is seen. */
export function chaseCamera(shape: ChaseShape): Watch {
  const last = new Float64Array(3);
  const ahead = new Float64Array(3);
  const shake = createShake();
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
      shaken(shake, car, dt, calm);
      const tremble = shake.pitch * 6;
      camera.position[0] = camera.position[0]! - dz * shake.x;
      camera.position[1] = camera.position[1]! + shake.y;
      camera.position[2] = camera.position[2]! + dx * shake.x;
      camera.target[1] = camera.target[1]! - tremble;
      camera.roll = shake.roll;
    },
  };
}

/**
 * From the driver's eyes. The head is heavy: it leans out of the bend and nods under braking; it looks where the
 * road goes, and keeps some of the horizon.
 */
export function cockpitCamera(shape: CockpitShape): Watch {
  const eye = new Float64Array(3);
  const ahead = new Float64Array(3);
  const right = new Float64Array(3);
  const before = new Float64Array(3);
  const pull = new Float64Array(3);
  const shake = createShake();
  let look = 0;
  /** m/s^2 that the head feels, smoothed: to its right, ahead, up. */
  let [across, along, lift] = [0, 0, 0];
  return {
    update(camera, car, dt, back = false, calm = false) {
      for (let k = 0; k < 3; k++) {
        const gain = dt > 0 ? (car.vel[k]! - before[k]!) / dt : 0;
        // More than 8 g is a blow or another place, not driving.
        pull[k] = Math.abs(gain) < 80 ? gain : 0;
        before[k] = car.vel[k]!;
      }
      rotate(car.rot, 0, 1, 0, 0, right);
      rotate(car.rot, 0, 0, 0, -1, ahead);
      const still = calm ? 0 : 1;
      const g = (axis: Float64Array): number =>
        still * (pull[0]! * axis[0]! + pull[1]! * axis[1]! + pull[2]! * axis[2]!);
      across += (g(right) - across) * ease(7, dt);
      along += (g(ahead) - along) * ease(6, dt);
      lift += (still * pull[1]! - lift) * ease(16, dt);

      shaken(shake, car, dt, calm);
      const [ex, ey, ez] = shape.eye;
      // A belt and a neck leave a few centimetres.
      rotate(
        car.rot,
        0,
        ex - across * 0.0011 + shake.x,
        ey - Math.min(0.02, Math.max(-0.02, lift * 0.0008)) + shake.y - Math.abs(along) * 0.0003,
        -ez + along * 0.0013,
        eye,
      );
      const want = back ? 0 : car.steer * 0.06 + (car.gaze ?? 0) * 0.45;
      look += (Math.max(-0.4, Math.min(0.4, still * want)) - look) * ease(5, dt);
      const side = back ? -1 : 1;
      const down = 0.035 - along * 0.0006 + shake.pitch;
      rotate(car.rot, 0, Math.sin(look), -down, -Math.cos(look) * side, ahead);
      rotate(car.rot, 0, side, 0, 0, right);
      for (let k = 0; k < 3; k++) {
        camera.position[k] = car.pos[k]! + eye[k]!;
        camera.target[k] = camera.position[k]! + ahead[k]! * 10;
      }
      // `roll` 0 is a level horizon: with the car, less what the neck holds against it.
      const tilt = Math.asin(Math.max(-1, Math.min(1, right[1]!)));
      camera.roll = -tilt * 0.75 + across * 0.0011 * side + shake.roll;
      camera.fov = (shape.fov * Math.PI) / 180;
    },
  };
}

/** From a place on the car, stiff as a bracket: every kerb is in the picture. */
export function mountCamera(shape: MountShape): Watch {
  const eye = new Float64Array(3);
  const ahead = new Float64Array(3);
  const right = new Float64Array(3);
  const shake = createShake();
  return {
    update(camera, car, dt, back = false, calm = false) {
      shaken(shake, car, dt, calm);
      const side = back ? -1 : 1;
      const [ex, ey, ez] = shape.eye;
      rotate(car.rot, 0, ex + shake.x, ey + shake.y, -ez, eye);
      rotate(car.rot, 0, 0, -Math.sin(shape.down + shake.pitch), -side, ahead);
      rotate(car.rot, 0, side, 0, 0, right);
      for (let k = 0; k < 3; k++) {
        camera.position[k] = car.pos[k]! + eye[k]!;
        camera.target[k] = camera.position[k]! + ahead[k]! * 10;
      }
      camera.roll = -Math.asin(Math.max(-1, Math.min(1, right[1]!))) + shake.roll;
      const speed = Math.hypot(car.vel[0]!, car.vel[2]!);
      const share = calm ? 0 : Math.min(1, speed / shape.fast) ** 2;
      camera.fov = ((shape.fov + (shape.fovFast - shape.fov) * share) * Math.PI) / 180;
    },
  };
}
