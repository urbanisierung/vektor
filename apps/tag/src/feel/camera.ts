/** The first-person view: the angles are the mouse's, only position, roll and fov are animated. */
import type { Camera } from "@vektor/engine";
import { Move, Runner } from "@vektor/tag-wasm";

export interface ViewOptions {
  /** Vertical radians at rest. */
  fov: number;
  /** False also with reduced motion. */
  bob: boolean;
}

/** Below the top of the capsule. */
const BROW = 0.15;
const STEP = 0.4;
const TELEPORT = 3;
/** Time of the deepest point of a landing, seconds. */
const DIP_TIME = 0.05;
const DIP_MAX = 0.12;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
/** Share of the remaining distance covered in `dt` with time constant `tau`. */
const ease = (tau: number, dt: number): number => 1 - Math.exp(-dt / tau);

export function createView() {
  let started = false;
  let x = 0;
  let y = 0;
  let z = 0;
  let grounded = false;
  let height = 0;
  /** How far the eye still is below the feet after a step up. */
  let step = 0;
  let roll = 0;
  let widen = 0;
  let bobbing = 0;
  let dip = 0;
  let dipSpeed = 0;

  const reset = (): void => {
    started = false;
    step = bobbing = dip = dipSpeed = 0;
  };

  return {
    update(
      camera: Camera,
      floats: Float32Array,
      own: number,
      yaw: number,
      pitch: number,
      dt: number,
      options: Readonly<ViewOptions>,
    ): void {
      const px = floats[own + Runner.pos]!;
      const py = floats[own + Runner.pos + 1]!;
      const pz = floats[own + Runner.pos + 2]!;
      const move = floats[own + Runner.move];
      const speed = Math.hypot(floats[own + Runner.vel]!, floats[own + Runner.vel + 2]!);
      const onGround = move === Move.ground || move === Move.slide;
      if (started && Math.hypot(px - x, py - y, pz - z) > TELEPORT) reset();

      const rise = py - y;
      if (started && onGround && grounded && rise > 0.01 && rise <= STEP) {
        step = Math.min(STEP, step + rise);
      }
      step *= 1 - ease(0.04, dt);
      x = px;
      y = py;
      z = pz;
      grounded = onGround;

      const aimHeight = floats[own + Runner.height]!;
      const aimRoll = -floats[own + Runner.lean]! * (options.bob ? 1 : 0.5);
      const aimWiden = options.bob ? 0.12 * clamp01((speed - 7) / 6) : 0;
      const aimBob = options.bob && move === Move.ground ? clamp01((speed - 0.5) / 4) : 0;
      height += (aimHeight - height) * (started ? ease(0.035, dt) : 1);
      roll += (aimRoll - roll) * (started ? ease(0.035, dt) : 1);
      widen += (aimWiden - widen) * (started ? ease(0.15, dt) : 1);
      bobbing += (aimBob - bobbing) * ease(0.07, dt);
      started = true;

      // Critically damped, so it never swings past; exact for any dt.
      const w = 1 / DIP_TIME;
      const decay = Math.exp(-w * dt);
      const pull = (dipSpeed + w * dip) * dt;
      dipSpeed = (dipSpeed - w * pull) * decay;
      dip = (dip + pull) * decay;
      if (!options.bob) dip = dipSpeed = 0;

      // Lowest as a foot comes down, at every half stride.
      const phase = 2 * Math.PI * floats[own + Runner.stride]!;
      const up = -0.0125 * Math.cos(2 * phase) * bobbing;
      const side = 0.0075 * Math.sin(phase) * bobbing;

      // `lunge` refills from 0 over the four seconds after one.
      const since = floats[own + Runner.lunge]! * 4;
      const kick =
        options.bob && since < 0.35 ? 0.06 * clamp01(since / 0.05) * (1 - since / 0.35) : 0;

      const { position, target } = camera;
      position[0] = px + Math.cos(yaw) * side;
      position[1] = py + height - BROW - step + up + dip;
      position[2] = pz - Math.sin(yaw) * side;
      target[0] = position[0]! - Math.sin(yaw) * Math.cos(pitch);
      target[1] = position[1]! + Math.sin(pitch);
      target[2] = position[2]! - Math.cos(yaw) * Math.cos(pitch);
      // Positive camera roll tips the head to the left, positive lean is right.
      camera.roll = roll;
      camera.fov = options.fov * (1 + widen + kick);
    },
    /** `speed`: falling, m/s. */
    land(speed: number): void {
      const depth = DIP_MAX * clamp01((speed - 3) / 12);
      dipSpeed = Math.min(dipSpeed, (-depth * Math.E) / DIP_TIME);
    },
    reset,
  };
}
