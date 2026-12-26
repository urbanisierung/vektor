/**
 * Looks at a place on the ground from some way off: near and flat over a street, far and steep over the whole valley.
 * Movements glide after what the player asked for. The eye stays out of hills and houses.
 */
import { PLAY } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import {
  basis,
  clamp,
  ease,
  FARTHEST,
  FLATTEST,
  flightDistance,
  flightTime,
  NEAREST,
  steep,
  STEEPEST,
  wrap,
} from "./cameraplan";

export { FARTHEST, NEAREST };

/** Of the way to where it shall be, a second. */
const FOLLOW = 11;
/** How fast a fling dies, a second. */
const DRAG = 8;
/** The eye rises fast and sinks slowly, a second. */
const RISE = 12;
const SINK = 3;
/** Degrees. */
const LENS = 42;
/** Metres over ground and roofs. */
const OVER_GROUND = 4;
const OVER_ROOF = 3;

/** Towards a new value, fast when rising; `dt` below 0 at once. */
const towards = (from: number, to: number, dt: number): number =>
  from + (to - from) * (dt < 0 ? 1 : 1 - Math.exp(-(to > from ? RISE : SINK) * dt));

export interface Followed {
  x: number;
  z: number;
  yaw?: number;
}

export interface CityCamera extends Part {
  /** Where on the ground a place of the canvas lies, 0..1 from the top left. False: in the sky. */
  pick(u: number, v: number, out: { x: number; z: number }): boolean;
  /** Where on the canvas a place of the world is seen. False: behind the camera. */
  project(x: number, y: number, z: number, out: { u: number; v: number }): boolean;
  /** Metres over the ground. */
  pan(x: number, z: number): void;
  /** So that the point under the finger stays there. */
  drag(fromU: number, fromV: number, toU: number, toV: number): void;
  /** `factor` below 1 comes nearer, towards a place of the canvas. */
  zoom(factor: number, u: number, v: number): void;
  /** Radians around the place, and up. */
  turn(yaw: number, lift: number): void;
  /** Goes on with a gesture and dies away: metres, radians and e-folds of distance a second. */
  fling(vx: number, vz: number, yawRate: number, zoomRate: number): void;
  /** Glides to a place, rising over a long way. */
  fly(x: number, z: number, distance?: number, yaw?: number): void;
  readonly flying: boolean;
  /** Keeps looking at a moving thing until `of` says false or the player moves away. */
  follow(of: ((out: Followed) => boolean) | null): void;
  readonly following: boolean;
  /** Field of view in degrees, 12..75. Null: as usual. */
  lens(degrees: number | null): void;
  /** Reduced motion: no glides, flights are cuts. */
  calm: boolean;
  /** Height of the roof at a place, metres above sea, 0 where there is none. */
  roof?: (x: number, z: number) => number;
  readonly distance: number;
  readonly yaw: number;
}

export function createCamera({ engine, city, still, params }: Setup): CityCamera {
  const [x, z, far, yaw, lift] = (params.get("look") ?? "-1300,-150,700,0.5")
    .split(",")
    .map(Number);
  // What is asked for, and what is shown.
  const goal = { x: x!, z: z!, distance: far!, yaw: yaw!, lift: lift || 0 };
  const now = { ...goal };
  const { camera } = engine;
  camera.fov = (LENS * Math.PI) / 180;
  camera.near = 0.5;
  let fov = camera.fov;
  const frame = new Float64Array(9);
  // Extra pitch to look over hills, and extra height to stay over roofs.
  let raise = 0;
  let up = 0;
  // While a zoom glides: a point of the ground and the place of the canvas it has to stay at.
  const anchor = { on: false, x: 0, y: 0, z: 0, u: 0, v: 0 };
  const speed = { x: 0, z: 0, yaw: 0, zoom: 0 };
  const flight = { on: false, t: 0, time: 1, way: 0, x: 0, z: 0, distance: 1, yaw: 0 };
  const end = { x: 0, z: 0, distance: 1, yaw: 0 };
  let followed: ((out: Followed) => boolean) | null = null;
  const seen: Followed = { x: 0, z: 0, yaw: undefined };
  // What the player has turned away from the followed thing's own heading.
  let aside = 0;
  const spot = { x: 0, z: 0 };
  const to = { x: 0, z: 0 };

  const ground = (px: number, pz: number): number => Math.max(city.height(px, pz), 0);
  const lowest = (px: number, pz: number): number => {
    const roof = self.roof?.(px, pz) ?? 0;
    return Math.max(ground(px, pz) + OVER_GROUND, roof > 0 ? roof + OVER_ROOF : 0);
  };
  const pitch = (): number => Math.min(STEEPEST, steep(now.distance, now.lift) + raise);

  const place = (): void => {
    const p = pitch();
    const y = ground(now.x, now.z);
    const flat = Math.cos(p) * now.distance;
    const ex = now.x + Math.sin(now.yaw) * flat;
    const ez = now.z + Math.cos(now.yaw) * flat;
    camera.position[0] = ex;
    camera.position[1] = Math.max(y + Math.sin(p) * now.distance + up, lowest(ex, ez));
    camera.position[2] = ez;
    camera.target[0] = now.x;
    camera.target[1] = y;
    camera.target[2] = now.z;
  };

  /** Whether a hill stands between the eye and the target at this pitch. */
  const hidden = (p: number, y: number): boolean => {
    const flat = Math.cos(p) * now.distance;
    const high = Math.sin(p) * now.distance;
    for (let i = 1; i <= 8; i++) {
      // From the target, closer together near it.
      const t = (i / 9) ** 1.5;
      const over = ground(
        now.x + Math.sin(now.yaw) * flat * t,
        now.z + Math.cos(now.yaw) * flat * t,
      );
      if (over + 1.5 * t > y + high * t) return true;
    }
    return false;
  };

  /** Moves `raise` and `up` towards what hills and roofs ask for. */
  const clear = (dt: number): void => {
    const base = steep(now.distance, now.lift);
    const y = ground(now.x, now.z);
    let need = base;
    while (need < STEEPEST && hidden(need, y)) need = Math.min(STEEPEST, need + 0.04);
    raise = towards(raise, need - base, dt);
    const p = pitch();
    const flat = Math.cos(p) * now.distance;
    const ex = now.x + Math.sin(now.yaw) * flat;
    const ez = now.z + Math.cos(now.yaw) * flat;
    // A little around the eye too, so it starts to rise before it is there.
    const floor = Math.max(
      lowest(ex, ez),
      lowest(ex + 8, ez),
      lowest(ex - 8, ez),
      lowest(ex, ez + 8),
      lowest(ex, ez - 8),
    );
    up = towards(up, Math.max(0, floor - y - Math.sin(p) * now.distance), dt);
  };

  /** Direction through a place of the canvas, not of length one, into `ray`. */
  const ray = new Float64Array(3);
  const cast = (u: number, v: number, f: Float64Array): void => {
    const view = document.getElementById("view")!;
    const tall = Math.tan(camera.fov / 2);
    const a = (2 * u - 1) * tall * (view.clientWidth / view.clientHeight);
    const b = (1 - 2 * v) * tall;
    ray[0] = f[0]! + f[3]! * a + f[6]! * b;
    ray[1] = f[1]! + f[7]! * b;
    ray[2] = f[2]! + f[5]! * a + f[8]! * b;
  };

  const pick = (u: number, v: number, out: { x: number; z: number }): boolean => {
    const eye = camera.position;
    basis(eye, camera.target, frame);
    cast(u, v, frame);
    const px = eye[0]!;
    const py = eye[1]!;
    const pz = eye[2]!;
    const dx = ray[0]!;
    const dy = ray[1]!;
    const dz = ray[2]!;
    // Steps that grow with the height over the ground, then halves.
    let s = 0;
    let before = 0;
    let hit = false;
    for (let i = 0; i < 300 && s <= 20_000; i++) {
      const over = py + dy * s - ground(px + dx * s, pz + dz * s);
      if (over < 0.02) {
        hit = true;
        break;
      }
      before = s;
      s += Math.max(0.5, over * (dy < -0.05 ? 0.6 / -dy : 1) * 0.8);
    }
    if (!hit) return false;
    for (let i = 0; i < 16; i++) {
      const mid = (before + s) / 2;
      if (py + dy * mid - ground(px + dx * mid, pz + dz * mid) < 0) s = mid;
      else before = mid;
    }
    out.x = px + dx * s;
    out.z = pz + dz * s;
    return true;
  };

  // The view's direction for a target at the origin, to solve for where the target has to be.
  const origin = new Float32Array(3);
  const behind = new Float32Array(3);
  const aim = new Float64Array(9);
  let solvedX = 0;
  let solvedZ = 0;
  /** How far the ground under the target is from height `h`, for the target that shows the anchor. */
  const miss = (h: number): number => {
    const p = pitch();
    const s = (h + Math.sin(p) * now.distance + up - anchor.y) / -ray[1]!;
    const flat = Math.cos(p) * now.distance;
    solvedX = anchor.x - ray[0]! * s - Math.sin(now.yaw) * flat;
    solvedZ = anchor.z - ray[2]! * s - Math.cos(now.yaw) * flat;
    return s > 0 ? ground(solvedX, solvedZ) - h : Number.NaN;
  };
  /** Puts the target so that the anchor is seen at its place of the canvas. False: it can't be. */
  const hold = (): boolean => {
    const p = pitch();
    const flat = Math.cos(p) * now.distance;
    behind[0] = Math.sin(now.yaw) * flat;
    behind[1] = Math.sin(p) * now.distance + up;
    behind[2] = Math.cos(now.yaw) * flat;
    basis(behind, origin, aim);
    cast(anchor.u, anchor.v, aim);
    if (ray[1]! > -0.02) return false;
    // Secant steps: the height of the ground under the target depends on where the target is.
    let h0 = ground(now.x, now.z);
    let f0 = miss(h0);
    let h1 = h0 + f0;
    for (let i = 0; i < 16; i++) {
      const f1 = miss(h1);
      if (!(Math.abs(f1) > 0.005)) break;
      const next = Math.abs(f1 - f0) < 1e-6 ? h1 + f1 : h1 - (f1 * (h1 - h0)) / (f1 - f0);
      h0 = h1;
      f0 = f1;
      h1 = next;
    }
    if (!(Math.abs(miss(h1)) < 2)) return false;
    now.x = goal.x = clamp(solvedX, -PLAY, PLAY);
    now.z = goal.z = clamp(solvedZ, -PLAY, PLAY);
    return true;
  };

  const keep = (): void => {
    goal.x = clamp(goal.x, -PLAY, PLAY);
    goal.z = clamp(goal.z, -PLAY, PLAY);
  };
  /** A new input: what moved by itself stops. */
  const halt = (): void => {
    flight.on = false;
    speed.x = speed.z = speed.yaw = speed.zoom = 0;
  };

  /** The flight at `t` of 0..1. */
  const fliesAt = (t: number): void => {
    const e = ease(t);
    goal.x = now.x = flight.x + (end.x - flight.x) * e;
    goal.z = now.z = flight.z + (end.z - flight.z) * e;
    goal.yaw = now.yaw = flight.yaw + (end.yaw - flight.yaw) * e;
    goal.distance = now.distance = flightDistance(flight.way, flight.distance, end.distance, e);
    if (t >= 1) flight.on = false;
  };

  const follows = (): void => {
    seen.yaw = undefined;
    if (!followed!(seen)) {
      followed = null;
      return;
    }
    goal.x = seen.x;
    goal.z = seen.z;
    keep();
    if (seen.yaw !== undefined) goal.yaw += wrap(seen.yaw + aside - goal.yaw);
  };

  const self: CityCamera = {
    calm: false,
    pick,
    project(px, py, pz, out) {
      const eye = camera.position;
      basis(eye, camera.target, frame);
      const dx = px - eye[0]!;
      const dy = py - eye[1]!;
      const dz = pz - eye[2]!;
      const depth = dx * frame[0]! + dy * frame[1]! + dz * frame[2]!;
      if (depth <= camera.near) return false;
      const view = document.getElementById("view")!;
      const tall = Math.tan(camera.fov / 2) * depth;
      const a = dx * frame[3]! + dz * frame[5]!;
      const b = dx * frame[6]! + dy * frame[7]! + dz * frame[8]!;
      out.u = (a / (tall * (view.clientWidth / view.clientHeight)) + 1) / 2;
      out.v = (1 - b / tall) / 2;
      return true;
    },
    get distance() {
      return now.distance;
    },
    get yaw() {
      return now.yaw;
    },
    get flying() {
      return flight.on;
    },
    get following() {
      return followed !== null;
    },
    pan(dx, dz) {
      // Held keys ask for nothing every frame; that is no input.
      if (dx === 0 && dz === 0) return;
      halt();
      followed = null;
      anchor.on = false;
      goal.x += dx;
      goal.z += dz;
      keep();
    },
    drag(u0, v0, u1, v1) {
      halt();
      if (u0 === u1 && v0 === v1) return;
      if (!pick(u0, v0, spot)) return;
      followed = null;
      const zooming = anchor.on;
      anchor.x = spot.x;
      anchor.y = ground(spot.x, spot.z);
      anchor.z = spot.z;
      anchor.u = u1;
      anchor.v = v1;
      if (hold()) {
        // A zoom that still glides goes on around the finger.
        anchor.on = zooming;
      } else if (pick(u1, v1, to)) {
        // Near the horizon the point cannot be held: go by the way between the two.
        anchor.on = false;
        goal.x += spot.x - to.x;
        goal.z += spot.z - to.z;
        keep();
        now.x = goal.x;
        now.z = goal.z;
      }
      place();
    },
    zoom(factor, u, v) {
      halt();
      goal.distance = clamp(goal.distance * factor, NEAREST, FARTHEST);
      anchor.on = followed === null && pick(u, v, spot);
      if (!anchor.on) return;
      anchor.x = spot.x;
      anchor.y = ground(spot.x, spot.z);
      anchor.z = spot.z;
      anchor.u = u;
      anchor.v = v;
    },
    turn(yawBy, liftBy) {
      if (yawBy === 0 && liftBy === 0) return;
      halt();
      goal.yaw += yawBy;
      aside += yawBy;
      if (liftBy !== 0) {
        // From what is seen, so that there is no dead way back from either end.
        const base = steep(goal.distance, 0);
        goal.lift = clamp(base + goal.lift + liftBy, FLATTEST, STEEPEST) - base;
      }
    },
    fling(vx, vz, yawRate, zoomRate) {
      halt();
      if (self.calm) return;
      if (vx !== 0 || vz !== 0) followed = null;
      // Only a fling of the zoom alone stays at the fingers.
      if (vx !== 0 || vz !== 0 || zoomRate === 0) anchor.on = false;
      speed.x = vx;
      speed.z = vz;
      speed.yaw = yawRate;
      speed.zoom = zoomRate;
    },
    fly(px, pz, distance = goal.distance, heading = goal.yaw) {
      halt();
      followed = null;
      anchor.on = false;
      end.x = clamp(px, -PLAY, PLAY);
      end.z = clamp(pz, -PLAY, PLAY);
      end.distance = clamp(distance, NEAREST, FARTHEST);
      end.yaw = now.yaw + wrap(heading - now.yaw);
      flight.x = now.x;
      flight.z = now.z;
      flight.yaw = now.yaw;
      flight.distance = now.distance;
      flight.way = Math.hypot(end.x - now.x, end.z - now.z);
      flight.time = flightTime(flight.way, now.distance, end.distance, end.yaw - now.yaw);
      flight.t = 0;
      flight.on = true;
      goal.lift = now.lift;
      if (self.calm) {
        fliesAt(1);
        clear(-1);
        place();
      }
    },
    follow(of) {
      if (of) {
        halt();
        anchor.on = false;
      }
      followed = of;
      aside = 0;
    },
    lens(degrees) {
      fov = (clamp(degrees ?? LENS, 12, 75) * Math.PI) / 180;
    },
    update(dt) {
      if (still && !params.has("look")) return;
      const at = still || self.calm;
      const share = at ? 1 : 1 - Math.exp(-FOLLOW * dt);
      if (followed) follows();
      if (flight.on) {
        flight.t += dt;
        fliesAt(Math.min(1, flight.t / flight.time));
      }
      if (speed.x !== 0 || speed.z !== 0 || speed.yaw !== 0 || speed.zoom !== 0) {
        const left = Math.exp(-DRAG * dt);
        const gone = (1 - left) / DRAG;
        now.x = clamp(now.x + speed.x * gone, -PLAY, PLAY);
        now.z = clamp(now.z + speed.z * gone, -PLAY, PLAY);
        goal.x += speed.x * gone;
        goal.z += speed.z * gone;
        keep();
        now.yaw += speed.yaw * gone;
        goal.yaw += speed.yaw * gone;
        const wider = Math.exp(speed.zoom * gone);
        goal.distance = clamp(goal.distance * wider, NEAREST, FARTHEST);
        now.distance = clamp(now.distance * wider, NEAREST, FARTHEST);
        speed.x *= left;
        speed.z *= left;
        speed.yaw *= left;
        speed.zoom *= left;
        if (Math.hypot(speed.x, speed.z) < 0.5) speed.x = speed.z = 0;
        if (Math.abs(speed.yaw) < 0.002) speed.yaw = 0;
        if (Math.abs(speed.zoom) < 0.002) speed.zoom = 0;
      }
      if (!anchor.on) {
        now.x += (goal.x - now.x) * share;
        now.z += (goal.z - now.z) * share;
      }
      now.distance *= (goal.distance / now.distance) ** share;
      now.yaw += (goal.yaw - now.yaw) * share;
      now.lift += (goal.lift - now.lift) * share;
      camera.fov += (fov - camera.fov) * share;
      const arrived =
        anchor.on &&
        speed.zoom === 0 &&
        Math.abs(Math.log(goal.distance / now.distance)) < 1e-4 &&
        Math.abs(goal.yaw - now.yaw) < 1e-4 &&
        Math.abs(goal.lift - now.lift) < 1e-4;
      if (arrived) {
        now.distance = goal.distance;
        now.yaw = goal.yaw;
        now.lift = goal.lift;
      }
      clear(at ? -1 : dt);
      if (anchor.on) anchor.on = hold() && !arrived;
      place();
    },
  };
  clear(-1);
  place();
  return self;
}
