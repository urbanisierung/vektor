/**
 * The player's own forearms and hands, placed in front of the camera. Wrists are given in view
 * space (right, up, ahead) for a vertical field of view of 1.2 and scaled to the real one.
 */
import type { Camera } from "@vektor/engine";
import { Move, Runner, RUNNER_STRIDE } from "@vektor/tag-wasm";
import { Size } from "./mesh-parts";
import { Bone, BONES } from "./pose";

export type View = Pick<Camera, "position" | "target" | "roll" | "fov">;

/** Per hand, for the right one: wrist, forearm direction, finger direction, palm normal. */
const HAND = 12;
const REFERENCE = Math.tan(0.6);
const TAU = Math.PI * 2;

const clamp = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number): number => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};

function normalize(v: Float64Array): void {
  const l = Math.hypot(v[0]!, v[1]!, v[2]!) || 1;
  for (let k = 0; k < 3; k++) v[k]! /= l;
}

export interface Hands {
  /**
   * Writes the arm and hand bones of `seat` into `matrices` (see `createPoses`). True while the
   * right hand is open.
   */
  update(
    matrices: Float32Array,
    floats: Float32Array,
    seat: number,
    camera: View,
    phase: number,
    dt: number,
    time: number,
  ): boolean;
}

export function createHands(): Hands {
  const shown = new Float64Array(HAND * 2);
  const goal = new Float64Array(HAND);
  const now = new Float64Array(HAND);
  /** Camera right, up, ahead. */
  const view = new Float64Array(9);
  const x = new Float64Array(3);
  const y = new Float64Array(3);
  const z = new Float64Array(3);
  let last = -1;

  const put = (
    wx: number,
    wy: number,
    wz: number,
    ax: number,
    ay: number,
    az: number,
    fx: number,
    fy: number,
    fz: number,
    px: number,
    py: number,
    pz: number,
  ): void => {
    goal[0] = wx;
    goal[1] = wy;
    goal[2] = wz;
    goal[3] = ax;
    goal[4] = ay;
    goal[5] = az;
    goal[6] = fx;
    goal[7] = fy;
    goal[8] = fz;
    goal[9] = px;
    goal[10] = py;
    goal[11] = pz;
  };

  function pose(floats: Float32Array, at: number, side: number, phase: number, time: number): void {
    const state = floats[at + Runner.move]!;
    const speed = Math.hypot(floats[at + Runner.vel]!, floats[at + Runner.vel + 2]!);
    const wall = state === Move.wallLeft ? -1 : state === Move.wallRight ? 1 : 0;
    if (state === Move.slide) {
      if (side > 0) put(0.34, -0.33, 0.44, 0.2, 0.15, 1, 0.3, -0.1, 1, 0, -1, -0.1);
      else put(0.25, -0.2, 0.46, -0.35, 0.35, 0.85, -0.3, 0.45, 0.85, -1, -0.4, 0.2);
    } else if (state === Move.mantle) {
      const press = ease((floats[at + Runner.since]! - 0.06) / 0.14);
      put(
        0.2,
        -0.04 - 0.27 * press,
        0.46,
        -0.1,
        0.55 - 0.5 * press,
        0.85,
        -0.1,
        0.5 - 0.5 * press,
        0.9,
        -0.1,
        -1,
        0.3,
      );
    } else if (state === Move.air) {
      put(0.36, -0.2, 0.44, 0.12, 0.45, 0.85, 0.15, 0.6, 0.8, -0.5, -0.85, 0.1);
    } else if (wall === side) {
      put(0.42, -0.06, 0.45, 0.45, 0.4, 0.75, 0.35, 0.8, 0.45, 0.95, -0.1, -0.3);
    } else {
      const run = ease((speed - 0.3) / 5);
      // Right hand forward when the left foot strikes.
      const swing = Math.cos(phase * TAU) * side * run;
      const breath = Math.sin(time * 1.7) * 0.004 * (1 - run);
      put(
        0.25 - 0.035 * swing,
        -0.34 + 0.07 * run + 0.075 * swing + breath,
        0.45 + 0.055 * swing,
        -0.2,
        0.55 + 0.2 * swing,
        0.8,
        -0.3,
        0.5 + 0.2 * swing,
        0.8,
        -0.55,
        -0.83,
        0.1,
      );
    }
  }

  function toWorld(o: Float64Array, a: number, b: number, c: number): void {
    for (let k = 0; k < 3; k++) o[k] = view[k]! * a + view[3 + k]! * b + view[6 + k]! * c;
  }

  /** `x` from a hint, square to `y`, and `z` from both. */
  function square(): void {
    const d = x[0]! * y[0]! + x[1]! * y[1]! + x[2]! * y[2]!;
    for (let k = 0; k < 3; k++) x[k]! -= y[k]! * d;
    normalize(x);
    z[0] = x[1]! * y[2]! - x[2]! * y[1]!;
    z[1] = x[2]! * y[0]! - x[0]! * y[2]!;
    z[2] = x[0]! * y[1]! - x[1]! * y[0]!;
  }

  function emit(matrices: Float32Array, o: number, px: number, py: number, pz: number): void {
    for (let k = 0; k < 3; k++) {
      matrices[o + k] = x[k]!;
      matrices[o + 4 + k] = y[k]!;
      matrices[o + 8 + k] = z[k]!;
    }
    matrices[o + 3] = matrices[o + 7] = matrices[o + 11] = 0;
    matrices[o + 12] = px;
    matrices[o + 13] = py;
    matrices[o + 14] = pz;
    matrices[o + 15] = 1;
  }

  function basis(camera: View): void {
    const { position, target, roll } = camera;
    for (let k = 0; k < 3; k++) z[k] = target[k]! - position[k]!;
    normalize(z);
    x[0] = -z[2]!;
    x[1] = 0;
    x[2] = z[0]!;
    normalize(x);
    y[0] = x[1]! * z[2]! - x[2]! * z[1]!;
    y[1] = x[2]! * z[0]! - x[0]! * z[2]!;
    y[2] = x[0]! * z[1]! - x[1]! * z[0]!;
    const c = Math.cos(roll);
    const s = Math.sin(roll);
    for (let k = 0; k < 3; k++) {
      view[k] = c * x[k]! + s * y[k]!;
      view[3 + k] = c * y[k]! - s * x[k]!;
      view[6 + k] = z[k]!;
    }
  }

  return {
    update(matrices, floats, seat, camera, phase, dt, time) {
      const at = seat * RUNNER_STRIDE;
      const fit = Math.tan(camera.fov / 2) / REFERENCE;
      basis(camera);
      const snap = last !== seat;
      last = seat;
      const blend = snap ? 1 : 1 - Math.exp(-16 * dt);
      const elapsed = floats[at + Runner.lunge]! * 4;
      const thrust =
        elapsed < 0.25 ? ease(elapsed / 0.08) * (1 - ease((elapsed - 0.16) / 0.09)) : 0;
      for (let h = 0; h < 2; h++) {
        const side = h ? 1 : -1;
        pose(floats, at, side, phase, time);
        for (let k = 0; k < HAND; k++) {
          const i = h * HAND + k;
          shown[i]! += (goal[k]! - shown[i]!) * blend;
          now[k] = shown[i]!;
        }
        if (h === 1 && thrust > 0) {
          // An open palm towards the middle.
          put(0.085, -0.13, 0.62, -0.35, 0.5, 0.8, -0.15, 0.92, 0.36, -0.1, -0.35, 0.93);
          for (let k = 0; k < HAND; k++) now[k]! += (goal[k]! - now[k]!) * thrust;
        }
        toWorld(y, now[3]! * side, now[4]!, now[5]!);
        normalize(y);
        const wx = now[0]! * side * fit;
        const wy = now[1]! * fit;
        const wz = now[2]!;
        toWorld(x, wx, wy, wz);
        const px = camera.position[0]! + x[0]!;
        const py = camera.position[1]! + x[1]!;
        const pz = camera.position[2]! + x[2]!;
        const ex = px - y[0]! * Size.forearm;
        const ey = py - y[1]! * Size.forearm;
        const ez = pz - y[2]! * Size.forearm;
        // The hand: fingers down -Y, the palm is -X on the right and +X on the left.
        toWorld(x, now[9]! * side * -side, now[10]! * -side, now[11]! * -side);
        toWorld(y, -now[6]! * side, -now[7]!, -now[8]!);
        normalize(y);
        square();
        emit(matrices, (seat * BONES + Bone.handL + h) * 16, px, py, pz);
        // The forearm keeps the hand's turn.
        toWorld(y, -now[3]! * side, -now[4]!, -now[5]!);
        normalize(y);
        square();
        emit(matrices, (seat * BONES + Bone.forearmL + h) * 16, ex, ey, ez);
        // The upper arm runs from the elbow down and out of the picture.
        toWorld(y, side * 0.45, -0.89, 0.05);
        normalize(y);
        const sx = ex + y[0]! * Size.upperArm;
        const sy = ey + y[1]! * Size.upperArm;
        const sz = ez + y[2]! * Size.upperArm;
        square();
        emit(matrices, (seat * BONES + Bone.upperArmL + h) * 16, sx, sy, sz);
      }
      return thrust > 0.15;
    },
  };
}
