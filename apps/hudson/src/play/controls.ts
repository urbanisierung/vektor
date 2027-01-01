import type { Devices } from "@vektor/engine";
import { Button, type Stick, toControls } from "@vektor/hudson-wasm";
import type { Controls } from "@vektor/shell";
import type { Settings } from "./api";
import { type Action, codesOf } from "./bindings";
import { defaultSettings } from "./settings";
import { lever, touch } from "./touch";

/** How fast a key moves the stick, per second. */
const HAND = 3.5;
const DEADZONE = 0.1;
/** The pad's "A" and Start buttons. */
const PAD_BRAKES = 0;
const PAD_START = 9;
/** "Y". */
const PAD_PICTURE = 3;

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
 * As long as the player has changed nothing (`bindings.ts`): arrows or WASD: stick. Q and E: pedals. Shift and Ctrl: throttle. F and R: flaps. Space: brakes.
 * C: photograph. Gamepad and touch too. `settings` is read each frame, so changes count at once.
 */
export function createControls(devices: Devices, settings: Settings = defaultSettings()) {
  const { keys } = devices;
  /** Where the keys have moved the stick to. */
  const hand = { roll: 0, pitch: 0, rudder: 0 };
  const stick: Stick = { roll: 0, pitch: 0, rudder: 0, throttle: 0.65 };
  let throttle = stick.throttle;
  let startWas = false;
  let pictureWas = false;
  let held = false;
  let last = performance.now();
  /** Worked out anew only when the player has changed one. */
  let chosen = settings.keys;
  let codes = codesOf(chosen);
  const down = (action: Action): number => {
    if (settings.keys !== chosen) codes = codesOf((chosen = settings.keys));
    const all = codes[action];
    for (let i = 0; i < all.length; i++) if (keys.has(all[i]!)) return 1;
    return 0;
  };
  return {
    /** A key, stick, trigger or thumb is at work, as of the last `read`. */
    get held(): boolean {
      return held;
    },
    /** What the pilot holds, as of the last `read`. Whoever flies for the pilot may write to it. */
    stick,
    /** Puts the lever somewhere. */
    setThrottle(share: number): void {
      touch.throttle = null;
      stick.throttle = lever.throttle = throttle = clamp(share, 0);
    },
    /** `spring`: a throttle that is let go goes back to the middle, for the Wasp in easy flight. */
    read(out: Controls, spring = false): void {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const pad = devices.gamepad();
      const roll = down("right") - down("left");
      const pitch = down("up") - down("down");
      const rudder = down("rudderRight") - down("rudderLeft");
      hand.roll = toward(hand.roll, roll * 0.7, HAND * dt);
      hand.pitch = toward(hand.pitch, pitch * 0.55, HAND * dt);
      hand.rudder = toward(hand.rudder, rudder * 0.7, HAND * dt);
      const gain = settings.sensitivity;
      stick.roll = clamp((axis(pad, 0) || touch.roll || hand.roll) * gain, -1);
      stick.pitch = clamp((axis(pad, 1) || touch.pitch || hand.pitch) * gain, -1);
      if (settings.invertY) stick.pitch = -stick.pitch;
      stick.rudder = clamp((axis(pad, 2) || touch.rudder || hand.rudder) * gain, -1);

      const more = down("more") + (pad?.buttons[7]?.value ?? 0);
      const less = down("less") + (pad?.buttons[6]?.value ?? 0);
      // A thumb sets the lever once; keys and triggers move it on from there.
      throttle = clamp((touch.throttle ?? throttle) + (more - less) * 0.5 * dt, 0);
      if (spring && more === 0 && less === 0 && !lever.held && touch.throttle === null)
        throttle = toward(throttle, 0.5, 1.5 * dt);
      held =
        roll !== 0 ||
        pitch !== 0 ||
        rudder !== 0 ||
        more + less > 0.1 ||
        lever.held ||
        axis(pad, 0) !== 0 ||
        axis(pad, 1) !== 0 ||
        axis(pad, 2) !== 0 ||
        Math.abs(touch.roll) + Math.abs(touch.pitch) > 0.15;
      touch.throttle = null;
      stick.throttle = lever.throttle = throttle;

      toControls(stick, out);
      const brakes = down("brakes") || pad?.buttons[PAD_BRAKES]?.pressed;
      out.buttons =
        touch.buttons |
        (brakes ? Button.brakes : 0) |
        (down("flapsOut") || pad?.buttons[5]?.pressed ? Button.flapsDown : 0) |
        (down("flapsIn") || pad?.buttons[4]?.pressed ? Button.flapsUp : 0);
    },
    /** Call once per frame: true once per press of C, the pad's "Y" or the touch photo button. */
    picturePressed(): boolean {
      const pressing =
        down("picture") > 0 || (devices.gamepad()?.buttons[PAD_PICTURE]?.pressed ?? false);
      const hit = (pressing && !pictureWas) || touch.photo;
      pictureWas = pressing;
      touch.photo = false;
      return hit;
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
