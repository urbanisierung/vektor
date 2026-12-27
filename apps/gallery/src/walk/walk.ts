/** The player on foot: a `Sim` for the shell, 60 steps a second, without allocation after creation. */
import {
  type Controls,
  CUE_STRIDE,
  MAX_CUES,
  MAX_SEATS,
  NAME_BYTES,
  type Sim,
  SOLID_STRIDE,
  TICK_HZ,
} from "@vektor/shell";
import { createCollider, RADIUS, STEP } from "./collide";

export const Button = { jump: 1, run: 2, crouch: 4 } as const;
/** Offsets into `Sim.floats`. `pos` are the feet; `bob` counts metres walked, for the sound of steps. */
export const Walk = {
  pos: 0,
  eye: 3,
  yaw: 4,
  pitch: 5,
  speed: 6,
  grounded: 7,
  crouched: 8,
  bob: 9,
} as const;
export const WALK_FLOATS = 10;

const DT = 1 / TICK_HZ;
const HEIGHT = 1.8;
const LOW = 1.2;
const EYE = 1.65;
const LOW_EYE = 1.05;
const WALK_SPEED = 3.2;
const RUN_SPEED = 5.5;
const CROUCH_SPEED = 1.6;
/** Metres per second squared. */
const PUSH = 30;
const AIR_PUSH = 6;
const GRAVITY = 14;
/** Half a metre high. */
const JUMP = 3.7;
/** Per second: how fast the eye follows steps and crouching. */
const EYE_FOLLOW = 14;

export interface Pose {
  /** Feet. */
  at: readonly [number, number, number];
  /** 0 looks along -Z and grows to the left. */
  yaw: number;
}

export interface WalkSim extends Omit<Sim, "solids" | "solidCount"> {
  solids: Sim["solids"];
  solidCount: number;
  /** Puts the player somewhere, standing still. The look is the controls' business. */
  place(pose: Pose): void;
  /** Into another world, with nothing `passable`. */
  enter(solids: Float32Array<ArrayBuffer>, pose: Pose): void;
  /** Metres after which the world comes back to where it began, along z around 0: a floor bent into a ring. 0: never. */
  loop: number;
  /** 1 for each solid that lets the player through. May change at any time. */
  passable: Uint8Array;
  /** Things that come and go, such as the cluster's machines. Moves `at` (x, feet, z) out of them. */
  obstacles: { push(at: Float64Array, height: number, radius: number): void } | null;
}

/** `solids` as in `Sim.solids`: level boxes, turned about the vertical only. */
export function createWalk(
  solids: Float32Array<ArrayBuffer>,
  spawn: Pose,
  passable: Uint8Array = new Uint8Array(solids.length / SOLID_STRIDE),
): WalkSim {
  let collider = createCollider(solids, passable);
  const at = new Float64Array(3);
  const before = new Float64Array(4);
  const input: Controls = { x: 0, y: 0, buttons: 0, yaw: spawn.yaw, pitch: 0 };
  const floats = new Float32Array(WALK_FLOATS);
  let vx = 0;
  let vy = 0;
  let vz = 0;
  let grounded = true;
  let crouched = false;
  let jumpHeld = false;
  let bob = 0;
  /** Height of the eye in the world; lags behind the feet so that stairs feel like a ramp. */
  let eye = 0;

  const place = (pose: Pose): void => {
    at.set(pose.at);
    vx = vy = vz = 0;
    grounded = true;
    crouched = false;
    eye = at[1]! + EYE;
    before.set(at);
    before[3] = eye;
    input.yaw = pose.yaw;
  };
  place(spawn);
  let start = spawn;

  const step = (): void => {
    // Out of the world through a hole in somebody's floor.
    if (at[1]! < -30) place(start);
    if (sim.loop > 0 && Math.abs(at[2]!) > sim.loop / 2) at[2]! -= Math.sign(at[2]!) * sim.loop;
    before.set(at);
    before[3] = eye;
    const { buttons } = input;
    if (buttons & Button.crouch) crouched = true;
    else if (crouched && collider.free(at[0]!, at[1]!, at[2]!, HEIGHT)) crouched = false;
    const height = crouched ? LOW : HEIGHT;

    const length = Math.max(1, Math.hypot(input.x, input.y));
    const top = crouched ? CROUCH_SPEED : buttons & Button.run ? RUN_SPEED : WALK_SPEED;
    const right = (input.x / length) * top;
    const ahead = (input.y / length) * top;
    const c = Math.cos(input.yaw);
    const s = Math.sin(input.yaw);
    const dx = c * right - s * ahead - vx;
    const dz = -s * right - c * ahead - vz;
    const gain = Math.min(1, ((grounded ? PUSH : AIR_PUSH) * DT) / (Math.hypot(dx, dz) || 1));
    vx += dx * gain;
    vz += dz * gain;

    const x = at[0]!;
    const z = at[2]!;
    at[0]! += vx * DT;
    at[2]! += vz * DT;
    collider.push(at, height);
    if (sim.obstacles) {
      sim.obstacles.push(at, height, RADIUS);
      collider.push(at, height); // or it might end up in a wall
    }
    // Standing against a wall must not store up speed.
    vx = (at[0]! - x) / DT;
    vz = (at[2]! - z) / DT;

    const jump = (buttons & Button.jump) !== 0;
    if (jump && !jumpHeld && grounded) {
      vy = JUMP;
      grounded = false;
    }
    jumpHeld = jump;
    const feet = at[1]!;
    const ground = collider.ground(at[0]!, at[2]!, feet, height);
    if (grounded && ground >= feet - STEP - 1e-4) {
      at[1] = ground;
      vy = 0;
      bob += Math.hypot(vx, vz) * DT;
    } else {
      grounded = false;
      vy -= GRAVITY * DT;
      const next = feet + vy * DT;
      if (vy <= 0 && next <= ground) {
        at[1] = ground;
        vy = 0;
        grounded = true;
      } else if (vy > 0 && !collider.free(at[0]!, next, at[2]!, height)) vy = 0;
      else at[1] = next;
    }

    const wanted = at[1]! + (crouched ? LOW_EYE : EYE);
    if (grounded) eye += (wanted - eye) * (1 - Math.exp(-EYE_FOLLOW * DT));
    else eye = wanted;
  };

  const sim: WalkSim = {
    exports: {},
    seats: 1,
    floats,
    words: new Uint32Array(1),
    solids,
    solidCount: solids.length / SOLID_STRIDE,
    cues: new Float32Array(MAX_CUES * CUE_STRIDE),
    names: new Uint8Array(MAX_SEATS * NAME_BYTES),
    namesRevision: 0,
    seat: 0,
    status: 0,
    timeScale: 1,
    place,
    loop: 0,
    enter(next, pose) {
      sim.passable = new Uint8Array(next.length / SOLID_STRIDE);
      sim.solids = next;
      sim.solidCount = sim.passable.length;
      collider = createCollider(next, sim.passable);
      start = pose;
      place(pose);
    },
    passable,
    obstacles: null,
    solo: () => place(start),
    setControls(controls) {
      input.x = controls.x;
      input.y = controls.y;
      input.buttons = controls.buttons;
      input.yaw = controls.yaw;
      input.pitch = controls.pitch;
    },
    step,
    view(alpha) {
      for (let i = 0; i < 3; i++) floats[Walk.pos + i] = before[i]! + (at[i]! - before[i]!) * alpha;
      floats[Walk.eye] = before[3]! + (eye - before[3]!) * alpha;
      floats[Walk.yaw] = input.yaw;
      floats[Walk.pitch] = input.pitch;
      floats[Walk.speed] = Math.hypot(vx, vz);
      floats[Walk.grounded] = +grounded;
      floats[Walk.crouched] = +crouched;
      floats[Walk.bob] = bob;
    },
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
  return sim;
}
