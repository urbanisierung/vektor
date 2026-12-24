/**
 * Looks at a place on the ground from some way off: near and flat over a street, far and steep over the whole valley.
 * Movements glide after what the player asked for.
 */
import { PLAY } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";

export const NEAREST = 28;
export const FARTHEST = 3200;
/** Of the way to where it shall be, a second. */
const FOLLOW = 11;

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** Radians down from the horizon: steeper from farther away. */
const steep = (distance: number, lift: number) =>
  clamp(
    0.42 + 0.5 * (Math.log(distance / NEAREST) / Math.log(FARTHEST / NEAREST)) + lift,
    0.16,
    1.5,
  );

export interface CityCamera extends Part {
  /** Where on the ground a place of the canvas lies, 0..1 from the top left. False: in the sky. */
  pick(u: number, v: number, out: { x: number; z: number }): boolean;
  /** Metres over the ground. */
  pan(x: number, z: number): void;
  /** So that the point under the finger stays there. */
  drag(fromU: number, fromV: number, toU: number, toV: number): void;
  /** `factor` below 1 comes nearer, towards a place of the canvas. */
  zoom(factor: number, u: number, v: number): void;
  /** Radians around the place, and up. */
  turn(yaw: number, lift: number): void;
  readonly distance: number;
}

export function createCamera({ engine, city, still, params }: Setup): CityCamera {
  const [x, z, far, yaw] = (params.get("look") ?? "-1300,-150,700,0.5").split(",").map(Number);
  // What is asked for, and what is shown.
  const goal = { x: x!, z: z!, distance: far!, yaw: yaw!, lift: 0 };
  const now = { ...goal };
  const { camera } = engine;
  camera.fov = (42 * Math.PI) / 180;
  camera.near = 0.5;
  const ray = new Float32Array(3);
  const [from, to] = [
    { x: 0, z: 0 },
    { x: 0, z: 0 },
  ];
  const place = (): void => {
    const pitch = steep(now.distance, now.lift);
    const ground = Math.max(city.height(now.x, now.z), 0);
    const flat = Math.cos(pitch) * now.distance;
    const ex = now.x + Math.sin(now.yaw) * flat;
    const ez = now.z + Math.cos(now.yaw) * flat;
    const ey = ground + Math.sin(pitch) * now.distance;
    camera.position[0] = ex;
    camera.position[1] = Math.max(ey, city.height(ex, ez) + 4);
    camera.position[2] = ez;
    camera.target[0] = now.x;
    camera.target[1] = ground;
    camera.target[2] = now.z;
  };
  place();

  const pick = (u: number, v: number, out: { x: number; z: number }): boolean => {
    const [px, py, pz] = camera.position as unknown as [number, number, number];
    const [tx, ty, tz] = camera.target as unknown as [number, number, number];
    const length = Math.hypot(tx - px, ty - py, tz - pz);
    const [fx, fy, fz] = [(tx - px) / length, (ty - py) / length, (tz - pz) / length];
    const side = Math.hypot(fx, fz) || 1;
    const [rx, rz] = [-fz / side, fx / side];
    const [ux, uy, uz] = [-rz * fy, side, rx * fy];
    const view = document.getElementById("view")!;
    const tall = Math.tan(camera.fov / 2);
    const a = (2 * u - 1) * tall * (view.clientWidth / view.clientHeight);
    const b = (1 - 2 * v) * tall;
    ray[0] = fx + rx * a + ux * b;
    ray[1] = fy + uy * b;
    ray[2] = fz + rz * a + uz * b;
    // Steps that grow with the height over the ground, then halves.
    let s = 0;
    let before = 0;
    for (let i = 0; i < 200; i++) {
      const over = py + ray[1]! * s - Math.max(city.height(px + ray[0]! * s, pz + ray[2]! * s), 0);
      if (over < 0.02) break;
      before = s;
      s += Math.max(0.5, over * (ray[1]! < -0.05 ? 0.6 / -ray[1]! : 1) * 0.8);
      if (s > 12_000) return false;
    }
    for (let i = 0; i < 12; i++) {
      const mid = (before + s) / 2;
      const over =
        py + ray[1]! * mid - Math.max(city.height(px + ray[0]! * mid, pz + ray[2]! * mid), 0);
      if (over < 0) s = mid;
      else before = mid;
    }
    out.x = px + ray[0]! * s;
    out.z = pz + ray[2]! * s;
    return true;
  };
  const keep = (): void => {
    goal.x = clamp(goal.x, -PLAY, PLAY);
    goal.z = clamp(goal.z, -PLAY, PLAY);
  };
  return {
    pick,
    get distance() {
      return now.distance;
    },
    pan(dx, dz) {
      goal.x += dx;
      goal.z += dz;
      keep();
    },
    drag(u0, v0, u1, v1) {
      if (!pick(u0, v0, from) || !pick(u1, v1, to)) return;
      goal.x += from.x - to.x;
      goal.z += from.z - to.z;
      keep();
      now.x = goal.x;
      now.z = goal.z;
      place();
    },
    zoom(factor, u, v) {
      const distance = clamp(goal.distance * factor, NEAREST, FARTHEST);
      const share = 1 - distance / goal.distance;
      goal.distance = distance;
      if (pick(u, v, to)) {
        goal.x += (to.x - goal.x) * share;
        goal.z += (to.z - goal.z) * share;
        keep();
      }
    },
    turn(yawBy, liftBy) {
      goal.yaw += yawBy;
      goal.lift = clamp(goal.lift + liftBy, -0.5, 1);
    },
    update(dt) {
      if (still && !params.has("look")) return;
      const share = still ? 1 : 1 - Math.exp(-FOLLOW * dt);
      now.x += (goal.x - now.x) * share;
      now.z += (goal.z - now.z) * share;
      now.distance *= (goal.distance / now.distance) ** share;
      now.yaw += (goal.yaw - now.yaw) * share;
      now.lift += (goal.lift - now.lift) * share;
      place();
    },
  };
}
