/** Where the player looks from: chase, onboard, turret, rover, spectator and title flight. */
import type { Engine } from "@vektor/engine";
import {
  doors,
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  HATCH,
  Match,
  NODES,
  Phase,
  Role,
  Seat,
  SEAT_STRIDE,
  SEATS,
  TURRETS,
  turrets,
  CueKind,
} from "@vektor/heist-wasm";
import { Cue, CUE_STRIDE, type GameFrame, type Sim } from "@vektor/shell";
import type { Ray } from "../ray";
import { isVent, roomAt } from "./rooms";
import { DroneState, droneState } from "./state";
import { ui } from "./ui";

export interface CameraRig {
  /** The seat whose body the camera sits in, -1 for none. */
  readonly inside: number;
  update(frame: GameFrame): void;
}

/** Clearance the camera keeps from walls. */
export const MARGIN = 0.12;
const DEG = Math.PI / 180;
const CHASE_DISTANCE = 1.5;
const CHASE_HEIGHT = 0.35;
const VENT_DISTANCE = 0.75;
const VENT_HEIGHT = 0.12;
const FOV = 65 * DEG;
const FOV_SPEED = 8 * DEG;
const FOV_VENT = 85 * DEG;
const FOV_GUN = 60 * DEG;
const FOV_ZOOM = 28 * DEG;
/** Below this arm length the own drone would fill the picture. */
const HIDE_ARM = 0.3;
/** The drone's camera, in its body; a little ahead of the lens. */
const GIMBAL = [0, -0.028, -0.17] as const;
/** Ahead of a turret's head and above it, past the laser, which else fills the picture. */
const LENS = 0.3;
const LENS_UP = 0.07;
const ROVER_BACK = 1.6;
const ROVER_UP = 0.7;
/** How far a turret turns to each side. */
export const TURRET_TURN = 160 * DEG;
export const CUT_SECONDS = 0.15;
/** Seconds at the wreck or the vent before watching a team-mate. */
const LINGER = 4;
const TELEPORT = 3;

/** Yaw 0 looks along -z and grows to the left. */
export function aimDir(yaw: number, pitch: number, out: Float64Array): void {
  const c = Math.cos(pitch);
  out[0] = -Math.sin(yaw) * c;
  out[1] = Math.sin(pitch);
  out[2] = -Math.cos(yaw) * c;
}

/** `yaw`, held within a turret's reach of its mount. */
export function clampTurretYaw(yaw: number, mount: number): number {
  const off = Math.atan2(Math.sin(yaw - mount), Math.cos(yaw - mount));
  return yaw - off + Math.max(-TURRET_TURN, Math.min(TURRET_TURN, off));
}

/**
 * How far one may go from a free point along the unit vector (dx, dy, dz), at most `length`, keeping
 * `margin` from walls. A ray in the middle and four around it.
 */
export function freeDistance(
  ray: Ray,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  length: number,
  margin = MARGIN,
): number {
  // Two directions across the ray.
  let rx = -dz;
  let rz = dx;
  const flat = Math.hypot(rx, rz);
  if (flat < 1e-4) {
    rx = 1;
    rz = 0;
  } else {
    rx /= flat;
    rz /= flat;
  }
  const ux = -rz * dy;
  const uy = rz * dx - rx * dz;
  const uz = rx * dy;
  const max = length + margin;
  let best = ray(x, y, z, dx, dy, dz, max);
  for (let i = 0; i < 4; i++) {
    const a = i < 2 ? (i === 0 ? margin : -margin) : 0;
    const b = i < 2 ? 0 : i === 2 ? margin : -margin;
    best = Math.min(
      best,
      ray(x + rx * a + ux * b, y + uy * b, z + rz * a + uz * b, dx, dy, dz, max),
    );
  }
  return Math.max(0, Math.min(length, best - margin));
}

/** One step of a critically damped spring towards zero: `s` is value, speed. */
export function settle(s: Float64Array, at: number, omega: number, dt: number): void {
  const x = s[at]!;
  const v = s[at + 1]!;
  const k = (v + omega * x) * dt;
  const e = Math.exp(-omega * dt);
  s[at] = (x + k) * e;
  s[at + 1] = (v - omega * k) * e;
}

/** Points of the title flight through the atrium: eye, then what it looks at. */
export const FLIGHT: readonly (readonly number[])[] = [
  [4.2, 2.4, 13.5, -2, 2.5, 0],
  [-3.6, 3.4, 9.5, 1, 1.8, -2],
  [-4.4, 5.6, 1, 2, 2.5, -8],
  [-1.5, 5.8, -7.5, 1, 1.5, 4],
  [4.2, 3.6, -6, -3, 2.5, 3],
  [3.8, 6, 5, -2, 1.5, -5],
];
/** Seconds from one point to the next. */
const LEG = 11;

/** Where the title flight is at `time`: a closed Catmull-Rom curve. `out`: eye, target. */
export function flightPose(time: number, out: Float64Array): void {
  const n = FLIGHT.length;
  const s = (((time / LEG) % n) + n) % n;
  const i = Math.floor(s);
  const t = s - i;
  const a = FLIGHT[(i + n - 1) % n]!;
  const b = FLIGHT[i]!;
  const c = FLIGHT[(i + 1) % n]!;
  const d = FLIGHT[(i + 2) % n]!;
  for (let k = 0; k < 6; k++) {
    const p0 = a[k]!;
    const p1 = b[k]!;
    const p2 = c[k]!;
    const p3 = d[k]!;
    out[k] =
      0.5 *
      (2 * p1 +
        (p2 - p0) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
        (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  }
}

const hatch = doors[HATCH]!;
const HATCH_X = (hatch.min[0] + hatch.max[0]) / 2;
const HATCH_Y = hatch.min[1];
const HATCH_Z = (hatch.min[2] + hatch.max[2]) / 2;

const approach = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export function createCamera(engine: Engine, sim: Sim, ray: Ray): CameraRig {
  const { camera } = engine;
  const dir = new Float64Array(3);
  const eye = new Float64Array(3);
  const target = new Float64Array(3);
  const flight = new Float64Array(6);
  /** Offset of the followed point from the body, and its speed, per axis. */
  const lag = new Float64Array(6);
  const lastPos = new Float64Array(3);
  const lastVel = new Float64Array(3);
  let followed = -1;
  let arm = CHASE_DISTANCE;
  const reach = new Float64Array(2);
  let vent = 0;
  let speedFov = 0;
  let zoom = 0;
  let roll = 0;
  let trauma = 0;
  let time = 0;
  let gone = 0;
  let node = -1;
  let inside = -1;

  const bodyRight = new Float64Array(3);
  const bodyBack = new Float64Array(3);
  const bodyUp = new Float64Array(3);
  /** The axes of a drone's body from its quaternion. */
  const axes = (floats: Float32Array, at: number): void => {
    const x = floats[at]!;
    const y = floats[at + 1]!;
    const z = floats[at + 2]!;
    const w = floats[at + 3]!;
    bodyRight[0] = 1 - 2 * (y * y + z * z);
    bodyRight[1] = 2 * (x * y + z * w);
    bodyRight[2] = 2 * (x * z - y * w);
    bodyUp[0] = 2 * (x * y - z * w);
    bodyUp[1] = 1 - 2 * (x * x + z * z);
    bodyUp[2] = 2 * (y * z + x * w);
    bodyBack[0] = 2 * (x * z + y * w);
    bodyBack[1] = 2 * (y * z - x * w);
    bodyBack[2] = 1 - 2 * (x * x + y * y);
  };

  const hurtBy = (cues: number): void => {
    const data = sim.cues;
    for (let i = 0; i < cues; i++) {
      const at = i * CUE_STRIDE;
      if (data[at + Cue.seat] !== sim.seat) continue;
      const kind = data[at + Cue.kind];
      const strength = data[at + Cue.strength]!;
      if (kind === CueKind.hit) trauma = Math.min(1, trauma + 0.4 + strength);
      else if (kind === CueKind.crash) trauma = 1;
      else if (kind === CueKind.stun) trauma = Math.min(1, trauma + 0.6);
      else if (kind === CueKind.bump) trauma = Math.min(1, trauma + strength / 12);
    }
  };

  const place = (fov: number, near: number, bank: number): void => {
    camera.position[0] = eye[0]!;
    camera.position[1] = eye[1]!;
    camera.position[2] = eye[2]!;
    camera.target[0] = target[0]!;
    camera.target[1] = target[1]!;
    camera.target[2] = target[2]!;
    camera.fov = fov;
    camera.near = near;
    camera.roll = bank;
  };
  const lookAlong = (): void => {
    target[0] = eye[0]! + dir[0]! * 4;
    target[1] = eye[1]! + dir[1]! * 4;
    target[2] = eye[2]! + dir[2]! * 4;
  };
  /** Puts the eye at `length` from a point along a unit vector, as far as walls allow. */
  const out = (
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    len: number,
  ) => {
    const d = freeDistance(ray, x, y, z, dx, dy, dz, len);
    eye[0] = x + dx * d;
    eye[1] = y + dy * d;
    eye[2] = z + dz * d;
  };

  const chase = (seat: number, yaw: number, pitch: number, dt: number): void => {
    const { floats } = sim;
    const at = seat * SEAT_STRIDE;
    const px = floats[at + Seat.pos]!;
    const py = floats[at + Seat.pos + 1]!;
    const pz = floats[at + Seat.pos + 2]!;
    const jumped =
      followed !== seat ||
      Math.hypot(px - lastPos[0]!, py - lastPos[1]!, pz - lastPos[2]!) > TELEPORT;
    // The followed point has the body's speed, and springs over sudden changes of it.
    for (let k = 0; k < 3; k++) {
      const v = floats[at + Seat.vel + k]!;
      if (jumped) lag[2 * k] = lag[2 * k + 1] = 0;
      else lag[2 * k + 1] = lag[2 * k + 1]! - (v - lastVel[k]!) * 0.5;
      lastVel[k] = v;
      settle(lag, 2 * k, 18, dt);
    }
    lastPos[0] = px;
    lastPos[1] = py;
    lastPos[2] = pz;
    let x = px;
    let y = py;
    let z = pz;
    const off = Math.hypot(lag[0]!, lag[2]!, lag[4]!);
    if (off > 1e-4) {
      const free = freeDistance(
        ray,
        px,
        py,
        pz,
        lag[0]! / off,
        lag[2]! / off,
        lag[4]! / off,
        Math.min(off, 0.25),
      );
      x += (lag[0]! / off) * free;
      y += (lag[2]! / off) * free;
      z += (lag[4]! / off) * free;
    }

    const inVent = isVent(roomAt(px, py, pz)) ? 1 : 0;
    vent = jumped ? inVent : vent + (inVent - vent) * approach(5, dt);
    const back = CHASE_DISTANCE + (VENT_DISTANCE - CHASE_DISTANCE) * vent;
    const up = CHASE_HEIGHT + (VENT_HEIGHT - CHASE_HEIGHT) * vent;
    aimDir(yaw, pitch, dir);
    let dx = -dir[0]! * back;
    let dy = -dir[1]! * back + up;
    let dz = -dir[2]! * back;
    const length = Math.hypot(dx, dy, dz);
    dx /= length;
    dy /= length;
    dz /= length;
    // In at once, out on a spring.
    const free = freeDistance(ray, x, y, z, dx, dy, dz, length);
    if (jumped) {
      arm = free;
      reach[1] = 0;
    } else {
      reach[0] = arm - free;
      settle(reach, 0, 6, dt);
      arm = free + reach[0]!;
      if (arm >= free) {
        arm = free;
        reach[1] = 0;
      }
    }
    followed = seat;
    eye[0] = x + dx * arm;
    eye[1] = y + dy * arm;
    eye[2] = z + dz * arm;
    lookAlong();
  };

  /** Small offsets on top, within the margin from walls. */
  const shake = (stunned: boolean): number => {
    if (ui.calm) return 0;
    const s = Math.max(trauma * trauma, stunned ? 0.35 : 0);
    if (s < 1e-3) return 0;
    const sx = Math.sin(time * 83) * s * 0.05;
    const sy = Math.sin(time * 101 + 1) * s * 0.04;
    eye[0] = eye[0]! + sx;
    eye[1] = eye[1]! + sy;
    target[0] = target[0]! + sx + Math.sin(time * 47) * s * 0.12;
    target[1] = target[1]! + sy + Math.sin(time * 59) * s * 0.1;
    return s * 0.03 * Math.sin(time * 67);
  };

  const title = (): void => {
    flightPose(time, flight);
    for (let k = 0; k < 3; k++) {
      eye[k] = flight[k]!;
      target[k] = flight[k + 3]!;
    }
    place(55 * DEG, 0.1, 0);
  };

  /** A living team-mate to watch, -1 for none. */
  const mate = (): number => {
    for (let i = 0; i < SEATS; i++)
      if (i !== sim.seat && droneState(sim.floats, sim.words, i) === DroneState.alive) return i;
    return -1;
  };

  const drone = (dt: number): void => {
    const { floats, words } = sim;
    const own = sim.seat * SEAT_STRIDE;
    const state = droneState(floats, words, sim.seat);
    const alive = state === DroneState.alive;
    gone = alive ? 0 : gone + dt;
    const stunned = alive && floats[own + Seat.stunned]! > 0;
    if (alive) {
      // Without controls (stills) the sim's own aim.
      const yaw = ui.aimed ? ui.yaw : floats[own + Seat.yaw]!;
      const pitch = ui.aimed ? ui.pitch : floats[own + Seat.pitch]!;
      const speed = Math.hypot(
        floats[own + Seat.vel]!,
        floats[own + Seat.vel + 1]!,
        floats[own + Seat.vel + 2]!,
      );
      speedFov += (Math.min(1, speed / 12) - speedFov) * approach(4, dt);
      axes(floats, own + Seat.rot);
      const bank = Math.asin(Math.max(-1, Math.min(1, bodyRight[1]!)));
      roll += (bank - roll) * approach(10, dt);
      if (ui.onboard) {
        for (let k = 0; k < 3; k++)
          eye[k] =
            floats[own + Seat.pos + k]! +
            bodyRight[k]! * GIMBAL[0] +
            bodyUp[k]! * GIMBAL[1] +
            bodyBack[k]! * GIMBAL[2];
        // The gimbal takes out most of the nose-down of flying forward.
        const tilt = ui.calm ? 0 : Math.asin(Math.max(-1, Math.min(1, -bodyBack[1]!)));
        aimDir(yaw, Math.max(-1.45, Math.min(1.45, pitch + tilt * 0.3)), dir);
        lookAlong();
        inside = sim.seat;
        followed = -1;
        const wobble = shake(stunned);
        place(
          FOV + 10 * DEG + (ui.calm ? 0 : FOV_SPEED * speedFov),
          0.03,
          ui.calm ? 0 : roll * 0.5 + wobble,
        );
        return;
      }
      chase(sim.seat, yaw, pitch, dt);
      if (arm < HIDE_ARM) inside = sim.seat;
      const wobble = shake(stunned);
      const base = FOV + (FOV_VENT - FOV) * vent;
      place(base + (ui.calm ? 0 : FOV_SPEED * speedFov), 0.05, ui.calm ? 0 : roll * 0.25 + wobble);
      return;
    }
    const watch = gone > LINGER ? mate() : -1;
    if (watch >= 0) {
      const at = watch * SEAT_STRIDE;
      chase(watch, floats[at + Seat.yaw]!, floats[at + Seat.pitch]!, dt);
      place(FOV + (FOV_VENT - FOV) * vent, 0.05, 0);
      return;
    }
    followed = -1;
    if (state === DroneState.escaped) {
      eye[0] = HATCH_X + 1.8;
      eye[1] = HATCH_Y - 2.6;
      eye[2] = HATCH_Z + 4;
      target[0] = HATCH_X;
      target[1] = HATCH_Y;
      target[2] = HATCH_Z;
      place(FOV, 0.1, 0);
      return;
    }
    // Round the wreck.
    const x = floats[own + Seat.pos]!;
    const y = floats[own + Seat.pos + 1]!;
    const z = floats[own + Seat.pos + 2]!;
    const a = time * 0.35;
    const k = 1 / Math.hypot(1, 0.5);
    out(x, y, z, Math.sin(a) * k, 0.5 * k, Math.cos(a) * k, 1.8);
    target[0] = x;
    target[1] = y;
    target[2] = z;
    shake(false);
    place(FOV, 0.05, 0);
  };

  const security = (dt: number): void => {
    const { floats } = sim;
    const own = sim.seat * SEAT_STRIDE;
    const now = Math.max(0, Math.min(NODES - 1, floats[own + Seat.node]!));
    if (now !== node) {
      if (node >= 0) ui.cut = CUT_SECONDS;
      node = now;
    }
    const at = GUNS_AT + node * GUN_STRIDE;
    const turret = node < TURRETS;
    let yaw = ui.aimed ? ui.yaw : floats[at + Gun.yaw]!;
    const pitch = ui.aimed ? ui.pitch : floats[at + Gun.pitch]!;
    if (turret) yaw = clampTurretYaw(yaw, turrets[node]!.yaw);
    zoom += ((ui.zoom ? 1 : 0) - zoom) * approach(14, dt);
    aimDir(yaw, pitch, dir);
    const x = floats[at + Gun.pos]!;
    const y = floats[at + Gun.pos + 1]!;
    const z = floats[at + Gun.pos + 2]!;
    if (turret) {
      const up = Math.sin(pitch) * LENS_UP;
      eye[0] = x + dir[0]! * LENS + Math.sin(yaw) * up;
      eye[1] = y + dir[1]! * LENS + Math.cos(pitch) * LENS_UP;
      eye[2] = z + dir[2]! * LENS + Math.cos(yaw) * up;
    } else {
      const length = Math.hypot(ROVER_BACK, ROVER_UP);
      out(
        x,
        y,
        z,
        (Math.sin(yaw) * ROVER_BACK) / length,
        ROVER_UP / length,
        (Math.cos(yaw) * ROVER_BACK) / length,
        length,
      );
    }
    lookAlong();
    place(FOV_GUN + (FOV_ZOOM - FOV_GUN) * zoom, 0.05, 0);
  };

  return {
    get inside() {
      return inside;
    },
    update({ dt, cues }) {
      time += dt;
      inside = -1;
      trauma *= Math.exp(-4 * dt);
      ui.cut = Math.max(0, ui.cut - dt);
      hurtBy(cues);
      const role = sim.floats[sim.seat * SEAT_STRIDE + Seat.role]!;
      const phase = sim.words[Match.phase]!;
      if ((ui.menuOpen && ui.title) || role === Role.none) {
        followed = node = -1;
        ui.cut = 0;
        title();
        return;
      }
      if (phase === Phase.countdown) trauma = gone = 0;
      if (role === Role.security) {
        followed = -1;
        security(dt);
      } else {
        node = -1;
        drone(dt);
      }
    },
  };
}
