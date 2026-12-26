/** Where the camera stands: over the shoulder of whoever draws, beside the bed, at the desk, or on the train. */
import type { Camera } from "@vektor/engine";
import { BED, DESK, ROOM, SHELF } from "../core/room";
import type { World } from "../core/world";

type V = [number, number, number];
/** Units that one sees from left to right on a wide screen. */
const WIDE = 32;
const FOV = 0.72;
const TALL_FOV = 0.95;
const RIDE_FOV = 1.02;
/** Radians one can look around on the train. */
const LOOK = 1.5;

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const ease = (dt: number, rate: number): number => 1 - Math.exp(-rate * dt);

/** Where one stands to see a point `f` well, for a screen `aspect` wide. Writes the place and what is looked at. */
export function stand(f: readonly number[], aspect: number, eye: V, at: V): number {
  const [x, y, z] = f as V;
  if (x < BED.max[0] + 1.8 && y < 3 && z < BED.max[2]) {
    // Under the bed one lies on the floor.
    const back = aspect < 1 ? 10.5 : 8.2;
    eye[0] = Math.max(x, -16) + back;
    eye[1] = 3.1;
    eye[2] = clamp(z + 2.2, -9, 9);
    at[0] = Math.max(x, -16) - 0.6;
    at[1] = 0.9;
    at[2] = clamp(z, -11, 3);
    return aspect < 1 ? TALL_FOV : 0.78;
  }
  if (x > DESK.min[0] - 0.5 && y > 3 && z < DESK.max[2] + 0.5) {
    const d = aspect < 1 ? 1.35 : 1;
    eye[0] = x - 8.6 * d;
    eye[1] = y + 6.2 * d;
    eye[2] = clamp(z + 6.5 * d, ROOM.min[2] + 1, ROOM.max[2] - 1);
    at[0] = x - 0.4;
    at[1] = y + 0.4;
    at[2] = z;
    return aspect < 1 ? TALL_FOV : 0.8;
  }
  if (x > SHELF.min[0] - 0.5 && x < SHELF.max[0] + 0.5 && y > 5 && z < SHELF.max[2] + 1) {
    const d = aspect < 1 ? 1.3 : 1;
    eye[0] = x + 4.5 * d;
    eye[1] = y + 4.6 * d;
    eye[2] = z + 11 * d;
    at[0] = x;
    at[1] = y + 0.4;
    at[2] = z;
    return aspect < 1 ? TALL_FOV : 0.75;
  }
  const fov = aspect < 1 ? TALL_FOV : FOV;
  const half = Math.tan(fov / 2) * aspect;
  const d = clamp(WIDE / 2 / half, 15, 25);
  const wide = 2 * d * half;
  // The less one sees, the closer one follows.
  const follow = clamp(1.25 - (wide - 9) / 30, 0.55, 1);
  at[0] = clamp(x * follow, -13, 13);
  at[1] = 0.6 + y * 0.6;
  at[2] = clamp(z * Math.max(follow, 0.62) - 0.8, -12, 9);
  eye[0] = clamp(at[0] * 0.92, ROOM.min[0] + 1, ROOM.max[0] - 1);
  eye[1] = Math.min(at[1] + d * 0.62, ROOM.max[1] - 2);
  eye[2] = Math.min(at[2] + d * 0.8, ROOM.max[2] - 0.8);
  return fov;
}

export interface Eye {
  /** On the train. */
  riding: boolean;
  /** Somebody draws: above, nothing moves. */
  still: boolean;
  /** What one looks at from above. */
  readonly focus: V;
  /** From now on this is what matters. `now`: without a move of the camera. */
  watch(x: number, y: number, z: number, now?: boolean): void;
  /** Shows a place for a moment, then goes back. */
  glance(x: number, y: number, z: number): void;
  /** On the train: turns the head, radians. */
  look(yaw: number, pitch: number, held: boolean): void;
  /** Pixels 0..1 from the top left: the ray through them. Valid after `update`. */
  ray(u: number, v: number, o: V, d: V): void;
  /** Where a point is seen, 0..1 from the top left; false: behind one. */
  project(x: number, y: number, z: number, out: [number, number]): boolean;
  /** 0 above, 1 on the train; between them while getting in. */
  readonly aboard: number;
  update(dt: number, aspect: number): void;
}

export function createEye(camera: Camera, world: World): Eye {
  const focus: V = [0, 0, 0];
  const seen: V = [0, 0, 0];
  let glanced = 0;
  const [eye, at]: [V, V] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  const [goalEye, goalAt]: [V, V] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  let fov = FOV;
  let first = true;
  let aboard = 0;
  // On the train.
  let yaw = 0;
  let fresh = true;
  let [turn, tip, held] = [0, 0, false];
  let sway = 0;
  // The view, for rays.
  const [right, up, ahead]: [V, V, V] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, -1],
  ];
  let [tanX, tanY] = [1, 1];

  const self: Eye = {
    riding: false,
    still: false,
    focus,
    get aboard() {
      return aboard;
    },
    watch(x, y, z, now = false) {
      focus[0] = x;
      focus[1] = y;
      focus[2] = z;
      glanced = 0;
      if (now) first = true;
    },
    glance(x, y, z) {
      seen[0] = x;
      seen[1] = y;
      seen[2] = z;
      glanced = 3.2;
    },
    look(a, b, on) {
      held = on;
      turn = clamp(turn + a, -LOOK, LOOK);
      tip = clamp(tip + b, -0.5, 0.6);
    },
    ray(u, v, o, d) {
      const [a, b] = [(2 * u - 1) * tanX, (1 - 2 * v) * tanY];
      for (let k = 0; k < 3; k++) {
        o[k] = camera.position[k]!;
        d[k] = ahead[k]! + right[k]! * a + up[k]! * b;
      }
    },
    project(x, y, z, out) {
      const [a, b, c] = [x - camera.position[0]!, y - camera.position[1]!, z - camera.position[2]!];
      const deep = a * ahead[0] + b * ahead[1] + c * ahead[2];
      const w = Math.max(0.2, Math.abs(deep));
      out[0] = 0.5 + (a * right[0] + b * right[1] + c * right[2]) / w / tanX / 2;
      out[1] = 0.5 - (a * up[0] + b * up[1] + c * up[2]) / w / tanY / 2;
      return deep > 0.2;
    },
    update(dt, aspect) {
      if (glanced > 0) glanced -= dt;
      const goal = stand(glanced > 0 ? seen : focus, aspect, goalEye, goalAt);
      const k = first ? 1 : self.still ? 0 : ease(dt, 1.9);
      for (let i = 0; i < 3; i++) {
        eye[i]! += (goalEye[i]! - eye[i]!) * k;
        at[i]! += (goalAt[i]! - at[i]!) * k;
      }
      fov += (goal - fov) * k;
      first = false;

      const train = world.trains[0];
      const on = self.riding && train ? 1 : 0;
      aboard += (on - aboard) * ease(dt, 3.4);
      if (Math.abs(on - aboard) < 0.002) aboard = on;
      const { position, target } = camera;
      for (let i = 0; i < 3; i++) {
        position[i] = eye[i]!;
        target[i] = at[i]!;
      }
      camera.fov = fov;
      camera.roll = 0;
      if (aboard > 0 && train) {
        const { pos, way } = train.bodies[0]!;
        // It looks where it goes: over the wagons when it backs up.
        const wanted = Math.atan2(way[0]! * train.heading, way[2]! * train.heading);
        if (fresh) yaw = wanted;
        fresh = false;
        let d = wanted - yaw;
        d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        yaw += d * ease(dt, 3.2);
        if (!held) {
          turn -= turn * ease(dt, 1.4);
          tip -= tip * ease(dt, 1.4);
        }
        sway += dt * train.speed;
        const pitch = -0.25 + tip + way[1]! * train.heading * 0.7;
        const a = yaw + turn;
        const b = aboard * aboard * (3 - 2 * aboard);
        const seat = -0.52;
        const x = pos[0]! + way[0]! * seat;
        const y = pos[1]! + way[1]! * seat + 2.04 + 0.012 * Math.sin(sway * 5);
        const z = pos[2]! + way[2]! * seat;
        const reach = 4;
        const mix = (i: number, v: number, w: number): void => {
          position[i]! += (v - position[i]!) * b;
          target[i]! += (w - target[i]!) * b;
        };
        mix(0, x, x + Math.sin(a) * Math.cos(pitch) * reach);
        mix(1, y, y + Math.sin(pitch) * reach);
        mix(2, z, z + Math.cos(a) * Math.cos(pitch) * reach);
        camera.fov += (RIDE_FOV * (aspect < 1 ? 1.2 : 1) - camera.fov) * b;
        camera.roll = 0.01 * Math.sin(sway * 2.6) * b;
      } else fresh = true;

      // The axes of the view.
      let l = 0;
      for (let i = 0; i < 3; i++) l += (ahead[i] = target[i]! - position[i]!) ** 2;
      l = Math.sqrt(l) || 1;
      for (let i = 0; i < 3; i++) ahead[i]! /= l;
      const flat = Math.hypot(ahead[0], ahead[2]) || 1;
      right[0] = -ahead[2] / flat;
      right[1] = 0;
      right[2] = ahead[0] / flat;
      up[0] = -right[2] * ahead[1];
      up[1] = flat;
      up[2] = right[0] * ahead[1];
      tanY = Math.tan(camera.fov / 2);
      tanX = tanY * aspect;
    },
  };
  return self;
}
