import type { Devices } from "@vektor/engine";
import { Button, type Stick, toControls } from "@vektor/hudson-wasm";
import type { Controls } from "@vektor/shell";
import type { Settings } from "./api";
import { defaultSettings } from "./settings";
import { lever, touch } from "./touch";

/** How fast a key moves the stick, per second. */
const HAND = 3.5;
const DEADZONE = 0.1;
/** The pad's "A" and Start buttons. */
const PAD_BRAKES = 0;
const PAD_START = 9;

const toward = (now: number, wanted: number, step: number): number =>
  now + Math.max(-step, Math.min(step, wanted - now));
const clamp = (v: number, min: number): number => Math.max(min, Math.min(1, v));

const axis = (pad: Gamepad | null, i: number): number => {
  const v = pad?.axes[i] ?? 0;
  return Math.abs(v) < DEADZONE ? 0 : v * Math.abs(v);
};

/** Shakes the pad, if it can. `strength` is 0..1. */
export function rumble(strength: number, ms: number): void {
  const pad = globalThis.navigator?.getGamepads?.().find((p) => p !== null);
  const magnitude = clamp(strength, 0);
  pad?.vibrationActuator
    ?.playEffect("dual-rumble", {
      duration: ms,
      strongMagnitude: magnitude,
      weakMagnitude: magnitude,
    })
    .catch(() => {});
}

/**
 * Arrows or WASD: stick. Q and E: pedals. Shift and Ctrl: throttle. F and R: flaps. Space: brakes.
 * Gamepad and touch too. `settings` is read each frame, so changes count at once.
 */
export function createControls(devices: Devices, settings: Settings = defaultSettings()) {
  const { keys } = devices;
  /** Where the keys have moved the stick to. */
  const hand = { roll: 0, pitch: 0, rudder: 0 };
  const stick: Stick = { roll: 0, pitch: 0, rudder: 0, throttle: 0.65 };
  let throttle = stick.throttle;
  let startWas = false;
  let last = performance.now();
  const down = (code: string, other?: string): number =>
    keys.has(code) || (other !== undefined && keys.has(other)) ? 1 : 0;
  return {
    read(out: Controls): void {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const pad = devices.gamepad();
      const roll = down("ArrowRight", "KeyD") - down("ArrowLeft", "KeyA");
      const pitch = down("ArrowDown", "KeyS") - down("ArrowUp", "KeyW");
      const rudder = down("KeyE") - down("KeyQ");
      hand.roll = toward(hand.roll, roll * 0.7, HAND * dt);
      hand.pitch = toward(hand.pitch, pitch * 0.55, HAND * dt);
      hand.rudder = toward(hand.rudder, rudder * 0.7, HAND * dt);
      const gain = settings.sensitivity;
      stick.roll = clamp((axis(pad, 0) || touch.roll || hand.roll) * gain, -1);
      stick.pitch = clamp((axis(pad, 1) || touch.pitch || hand.pitch) * gain, -1);
      if (settings.invertY) stick.pitch = -stick.pitch;
      stick.rudder = clamp((axis(pad, 2) || touch.rudder || hand.rudder) * gain, -1);

      const more = down("ShiftLeft", "ShiftRight") + (pad?.buttons[7]?.value ?? 0);
      const less = down("ControlLeft", "ControlRight") + (pad?.buttons[6]?.value ?? 0);
      // A thumb sets the lever once; keys and triggers move it on from there.
      throttle = clamp((touch.throttle ?? throttle) + (more - less) * 0.5 * dt, 0);
      touch.throttle = null;
      stick.throttle = lever.throttle = throttle;

      toControls(stick, out);
      const brakes = down("Space") || pad?.buttons[PAD_BRAKES]?.pressed;
      out.buttons =
        touch.buttons |
        (brakes ? Button.brakes : 0) |
        (down("KeyF") || pad?.buttons[5]?.pressed ? Button.flapsDown : 0) |
        (down("KeyR") || pad?.buttons[4]?.pressed ? Button.flapsUp : 0);
    },
    /** Call once per frame: true once per press of the pad's Start or the touch menu button. */
    menuPressed(): boolean {
      const start = devices.gamepad()?.buttons[PAD_START]?.pressed ?? false;
      const hit = (start && !startWas) || touch.menu;
      startWas = start;
      touch.menu = false;
      return hit;
    },
  };
}
