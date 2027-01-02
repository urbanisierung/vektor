/** Keys, controller, wheel and fingers, merged into what the sim takes; and what comes back to the hands. */
import { createDevices } from "@vektor/engine";
import {
  Button,
  Car,
  CAR_STRIDE,
  CueKind,
  gearOf,
  Surface,
  surfaceOf,
  Word,
} from "@vektor/formula-wasm";
import {
  createHands,
  createRumble,
  createWheel,
  type Feeling,
  isWheel,
  shapeStick,
  shapeTrigger,
  type Wheel,
  type WheelMap,
} from "@vektor/racing";
import { type Controls, Cue, CUE_STRIDE } from "@vektor/shell";
import type { Stage } from "../part";
import { loadPrefs, prefs } from "./prefs";
import { teacher } from "./teach";
import { createTouch } from "./touch";

/** `KeyboardEvent.code`s of everything one can press on the road. play/ has those from `recover` on. */
export const KEYS = {
  go: ["ArrowUp", "KeyW"],
  brake: ["ArrowDown", "KeyS"],
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  battery: ["Space"],
  wings: ["ShiftLeft", "ShiftRight"],
  up: ["KeyE"],
  down: ["KeyQ"],
  back: ["KeyB"],
  camera: ["KeyC"],
  recover: ["KeyR"],
  box: ["KeyF"],
  brakesRear: ["Digit1"],
  brakesFront: ["Digit2"],
  page: ["KeyT"],
  pause: ["KeyP", "Escape"],
} as const satisfies Record<string, readonly string[]>;

export type Device = "keys" | "gamepad" | "wheel" | "touch";

export interface Inputs {
  /** Once per frame, unless paused. */
  update(out: Controls): void;
  /** The one used last. */
  readonly device: Device;
  /** `teach.ts` teaches it, and keeps the map in `prefs.wheel`. */
  readonly wheel: Wheel;
  /** What the followed car runs over and into in this frame, 0..1 each. Written by `rumble`. */
  readonly felt: Readonly<Required<Feeling>>;
  /** Once per frame, paused or not, after the sim's view. `cues`: how many there are in this frame. */
  rumble(dt: number, cues: number): void;
}

/** Metres. */
const WHEEL_RADIUS = 0.355;
/** N on a wheel of a car that stands. */
const STANDING = 1900;

/** What `feelOf` saw last. */
export interface Memory {
  car: number;
  gear: number;
}

const share = (v: number): number => Math.max(0, Math.min(1, v));

/** What of the followed car is felt, from its floats at `o` and its word. Writes `out` and `was`. */
export function feelOf(
  floats: Float32Array,
  o: number,
  word: number,
  car: number,
  was: Memory,
  out: Required<Feeling>,
): void {
  const speed = floats[o + Car.speed]!;
  let slip = 0;
  let lock = 0;
  let kerbs = 0;
  let rough = 0;
  for (let i = 0; i < 4; i++) {
    const surface = surfaceOf(word, i);
    if (surface < 0) continue;
    // What hardly touches the road hardly shakes the car.
    const press = share(floats[o + Car.load + i]! / STANDING);
    const spin = floats[o + Car.spin + i]! * WHEEL_RADIUS;
    const over = share((Math.abs(floats[o + Car.slip + i]!) - 1) / 0.6);
    // A wheel much slower than the road is locked; one that slides otherwise, or spins faster, has lost grip.
    const locked = speed > 5 ? share(((speed - spin) / speed - 0.15) / 0.4) : 0;
    lock = Math.max(lock, press * locked);
    if (locked === 0)
      slip = Math.max(slip, press * Math.max(over, share((spin - speed * 1.1 - 1) / 8)));
    if (surface === Surface.kerb) kerbs += press;
    else if (surface === Surface.gravel) rough = 1;
    else if (surface === Surface.grass) rough = Math.max(rough, 0.7);
  }
  let flat = 0;
  for (let i = 0; i < 4; i++) {
    const side = floats[o + Car.air + i]! < 0.3 ? 1 : floats[o + Car.flat + i]!;
    if (side <= flat) continue;
    flat = side;
    out.turns = Math.abs(floats[o + Car.spin + i]!) / (2 * Math.PI);
  }
  out.flat = flat;
  // Standing, nothing pulls.
  out.front = Math.abs(floats[o + Car.align]!) * share(speed / 15);
  const gear = gearOf(word);
  out.speed = speed;
  out.slip = slip;
  out.lock = lock;
  out.kerb = kerbs ? (0.6 + kerbs * 0.1) * share(speed / 10) : 0;
  out.rough = rough * share(speed / 20);
  // Most strikes are light ones.
  out.floor = Math.sqrt(floats[o + Car.floor]!);
  out.shift = car === was.car && gear !== was.gear ? 1 : 0;
  was.car = car;
  was.gear = gear;
}

/** The hardest blow that the car took in this frame, 0..1. */
export function hitOf(all: Float32Array, cues: number, car: number): number {
  let hard = 0;
  for (let c = 0; c < cues * CUE_STRIDE; c += CUE_STRIDE)
    if (all[c + Cue.kind] === CueKind.hit && all[c + Cue.seat] === car)
      hard = Math.max(hard, 0.2 + 0.8 * share(all[c + Cue.strength]! / 10));
  return hard;
}

/** Whether a device moved since it last had the car. A stick that rests off centre does not. */
export function claims(was: Float32Array, a: number, b: number, c = 0, d = 0): boolean {
  if (
    Math.abs(a - was[0]!) <= 0.04 &&
    Math.abs(b - (was[1] ?? 0)) <= 0.04 &&
    Math.abs(c - (was[2] ?? 0)) <= 0.04 &&
    Math.abs(d - (was[3] ?? 0)) <= 0.04
  )
    return false;
  was[0] = a;
  was[1] = b;
  was[2] = c;
  was[3] = d;
  return true;
}

/** Sensitivity bends the response: more or less in the middle, the same at both ends. */
export const respond = (v: number, sensitivity: number): number =>
  Math.sign(v) * Math.abs(v) ** (1 / sensitivity);

const still = (): Required<Feeling> => ({
  kerb: 0,
  slip: 0,
  lock: 0,
  rough: 0,
  hit: 0,
  shift: 0,
  floor: 0,
  speed: 0,
  flat: 0,
  turns: 0,
  front: 0,
});

const on = (pad: Gamepad | null, i: number): number => (pad?.buttons[i]?.pressed ? 1 : 0);

/** A number that changes when other buttons are down. */
function pressed(pad: Gamepad | null): number {
  let sum = 0;
  for (let i = 0; i < (pad?.buttons.length ?? 0); i++) if (on(pad, i)) sum += i + 1;
  return sum;
}

export function createControls(stage: Stage, nextCamera: () => void): Inputs {
  const { sim, view, session } = stage;
  loadPrefs();
  const devices = createDevices();
  const hands = createHands();
  const wheel = createWheel();
  const rumble = createRumble();
  const root = document.getElementById("hud");
  const touch = root && !stage.still ? createTouch(root, nextCamera) : null;
  addEventListener("keydown", (e) => {
    if (!e.repeat && e.code === KEYS.camera[0]) nextCamera();
  });

  const key = (of: readonly string[]): number => {
    for (let i = 0; i < of.length; i++) if (devices.keys.has(of[i]!)) return 1;
    return 0;
  };
  let saved: WheelMap | null = null;
  let gamepad: Gamepad | null = null;
  let wheelPad: Gamepad | null = null;
  const poll = (): void => {
    gamepad = wheelPad = null;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad) continue;
      if (pad.mapping !== "standard" && isWheel(pad.id)) wheelPad ??= pad;
      else gamepad ??= pad;
    }
    if (wheelPad) {
      // Only when the menu has changed it: a fresh teaching must not be undone by what was saved before.
      if (prefs.wheel !== saved) wheel.use((saved = prefs.wheel));
      wheel.read(wheelPad);
    }
    teacher.read(wheel, wheelPad);
  };

  let device: Device = touch?.shown ? "touch" : "keys";
  const used = {
    keys: new Float32Array(4),
    keyButtons: new Float32Array(4),
    pad: new Float32Array(4),
    wheel: new Float32Array(4),
    touch: new Float32Array(4),
  };
  let camera = false;
  let last = 0;
  const feel = still();
  const memory: Memory = { car: -1, gear: 0 };

  return {
    wheel,
    felt: feel,
    get device() {
      return device;
    },
    update(out) {
      const now = performance.now();
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      poll();
      // Buttons of a wheel count the same as a controller's.
      const press = (i: number): number => on(gamepad, i) | on(wheelPad, i);

      const left = key(KEYS.left);
      const right = key(KEYS.right);
      const up = key(KEYS.go);
      const down = key(KEYS.brake);
      let buttons =
        key(KEYS.battery) * Button.push +
        key(KEYS.wings) * Button.wings +
        key(KEYS.up) * Button.up +
        key(KEYS.down) * Button.down;
      const back = key(KEYS.back);
      const keyed = claims(used.keys, left, right, up, down);
      if (claims(used.keyButtons, buttons / 16, back) || keyed) device = "keys";

      const stick = shapeStick(gamepad?.axes[0] ?? 0, 0.08, 1);
      const pull =
        shapeTrigger(gamepad?.buttons[7]?.value ?? 0) -
        shapeTrigger(gamepad?.buttons[6]?.value ?? 0);
      const cross = on(gamepad, 15) - on(gamepad, 14);
      if (claims(used.pad, stick, pull, cross, pressed(gamepad))) device = "gamepad";
      if (
        wheelPad &&
        claims(used.wheel, wheel.steer, wheel.throttle, wheel.brake, pressed(wheelPad))
      )
        device = "wheel";
      if (touch?.shown) {
        if (claims(used.touch, touch.fingers, touch.steer && prefs.steerBy === "thumb" ? 1 : 0))
          device = "touch";
      }
      // What is gone cannot drive.
      if (device === "touch" && !touch?.shown) device = "keys";
      if (device === "gamepad" && !gamepad) device = wheelPad ? "wheel" : "keys";
      if (device === "wheel" && !wheelPad) device = "keys";

      const speed = sim.floats[view.car * CAR_STRIDE + Car.speed]!;
      if (device === "wheel") {
        // A real wheel needs no help and no curve.
        hands.steer = wheel.turned(prefs.turn);
        hands.pedal = wheel.throttle - wheel.brake;
      } else if (device === "gamepad") {
        if (cross) hands.update(cross, pull, true, speed, dt, false);
        else hands.update(respond(stick, prefs.sensitivity), pull, false, speed, dt);
      } else if (device === "touch") {
        // Pads on a screen are all or nothing, like keys.
        hands.update(touch!.steer, touch!.throttle - touch!.brake, false, speed, dt, true);
      } else hands.update(right - left, up - down, true, speed, dt);
      out.x = hands.steer;
      out.y = hands.pedal;

      buttons |=
        (touch?.buttons ?? 0) |
        (press(0) * Button.push) |
        (press(3) * Button.wings) |
        (press(5) * Button.up) |
        (press(4) * Button.down);
      out.buttons = buttons;
      stage.hands.x = out.x;
      stage.hands.y = out.y;
      stage.hands.buttons = buttons;
      view.back = back > 0 || press(1) > 0 || !!touch?.back;
      const view8 = press(8) > 0;
      // In the lesson this button skips a step.
      if (view8 && !camera && !view.learning) nextCamera();
      camera = view8;
    },
    rumble(dt, cues) {
      poll();
      touch?.sync(session.paused, gamepad ?? wheelPad);
      const at = device === "gamepad" ? gamepad : device === "wheel" ? wheelPad : null;
      if (session.paused && !stage.still) {
        memory.car = -1;
        feel.kerb = feel.slip = feel.lock = feel.rough = feel.hit = feel.shift = feel.floor = 0;
        feel.flat = feel.front = 0;
        rumble.update(dt, gamepad ?? wheelPad, feel, 0);
        return;
      }
      const o = view.car * CAR_STRIDE;
      // The floor strikes for a tick, a motor needs longer.
      const struck = memory.car === view.car ? feel.floor * Math.exp(-dt * 12) : 0;
      feelOf(sim.floats, o, sim.words[Word.cars + view.car]!, view.car, memory, feel);
      feel.floor = Math.max(struck, feel.floor);
      feel.hit = hitOf(sim.cues, cues, view.car);
      rumble.update(dt, at, feel, prefs.rumble);
      // A phone has one motor and no shades: only hits.
      if (device === "touch" && feel.hit > 0 && prefs.rumble > 0)
        navigator.vibrate?.(Math.round(20 + 60 * feel.hit * prefs.rumble));
    },
  };
}
