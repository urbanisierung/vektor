/** Keyboard, mouse buttons, gamepad and touch, mapped to the sim's controls. */
import { createDevices, type Devices } from "@vektor/engine";
import { type Controls, createPad, type Look, type Pad as TouchPad } from "@vektor/shell";
import { Button } from "@vektor/tag-wasm";
import { ui } from "../ui";
import type { Settings } from "./settings";

/** The controls on a touch screen. */
export const createTouchPad = (root: HTMLElement, pause: () => void): TouchPad =>
  createPad(root, {
    stick: "Move",
    look: "Look",
    // The buttons turn the view too, so the thumb that holds jump still aims.
    holds: [
      { name: "jump", label: "Jump", bit: Button.jump },
      { name: "crouch", label: "Crouch", bit: Button.crouch },
      { name: "lunge", label: "Lunge", bit: Button.lunge },
    ],
    taps: [{ name: "pause", label: "Pause", run: pause }],
  });

/** Standard-layout gamepad button indices. */
export const Pad = {
  a: 0,
  b: 1,
  x: 2,
  rt: 7,
  start: 9,
  ls: 10,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;

const DEADZONE = 0.14;
/** The look stick at full travel, radians per second: about 200 degrees. */
const TURN = 3.5;
/** Radians per CSS pixel of a dragging finger. */
const DRAG = 0.005;
const PITCH = 1.54;
/** `MouseEvent.buttons` bit of each `MouseEvent.button`. */
const MOUSE_BITS = [1, 4, 2, 8, 16];

/** Zero near the centre, rescaled so the travel stays continuous up to 1. */
export function deadzone(v: number): number {
  const size = Math.abs(v);
  return size <= DEADZONE ? 0 : Math.sign(v) * Math.min(1, (size - DEADZONE) / (1 - DEADZONE));
}

export function held(keys: ReadonlySet<string>, mouse: number, codes: readonly string[]): boolean {
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i]!;
    if (keys.has(code)) return true;
    if (code.startsWith("Mouse") && mouse & (MOUSE_BITS[Number(code.slice(5))] ?? 0)) return true;
  }
  return false;
}

export function createControls(
  settings: Settings,
  look: Look,
  devices: Devices = createDevices(),
  touch: Pick<TouchPad, "x" | "y" | "buttons" | "lookX" | "lookY"> = {
    x: 0,
    y: 0,
    buttons: 0,
    lookX: 0,
    lookY: 0,
  },
) {
  let pad: Gamepad | null = null;
  /** The button that closed the menu is still down. */
  let stale = false;
  const turn = (yaw: number, pitch: number): void => {
    look.yaw -= yaw;
    const up = settings.invertY ? pitch : -pitch;
    look.pitch = Math.max(-PITCH, Math.min(PITCH, look.pitch + up));
  };
  return {
    /** Before each frame, also in menus. */
    poll(dt: number): Gamepad | null {
      pad = devices.gamepad();
      look.sensitivity = 0.0022 * settings.sensitivity;
      look.invert = settings.invertY;
      if (ui.menuOpen) stale = true;
      else {
        const x = pad?.axes[2] ?? 0;
        const y = pad?.axes[3] ?? 0;
        // Round dead zone and a squared response: fine aim near the centre, fast at the rim.
        const size = Math.hypot(x, y);
        if (size > DEADZONE) {
          const k = (deadzone(Math.min(1, size)) ** 2 / size) * TURN * settings.sensitivity * dt;
          turn(x * k, y * k * 0.75);
        }
        const drag = DRAG * settings.sensitivity;
        if (touch.lookX || touch.lookY) turn(touch.lookX * drag, touch.lookY * drag);
      }
      touch.lookX = touch.lookY = 0;
      return pad;
    },
    read(out: Controls, _dt: number): void {
      out.yaw = look.yaw;
      out.pitch = look.pitch;
      out.x = out.y = out.buttons = 0;
      if (ui.menuOpen) return;
      const { keys } = devices;
      const b = settings.bindings;
      const mouse = look.buttons;
      const on = (codes: readonly string[]): number => +held(keys, mouse, codes);
      out.x = on(b.right) - on(b.left) || deadzone(pad?.axes[0] ?? 0) || touch.x;
      out.y = on(b.forward) - on(b.back) || -deadzone(pad?.axes[1] ?? 0) || touch.y;
      if (stale && !pad?.buttons.some((p) => p.pressed)) stale = false;
      const press = (i: number): boolean => !stale && pad?.buttons[i]?.pressed === true;
      if (on(b.jump) || press(Pad.a)) out.buttons |= Button.jump;
      if (on(b.crouch) || press(Pad.b) || press(Pad.ls)) out.buttons |= Button.crouch;
      if (on(b.lunge) || press(Pad.x) || press(Pad.rt)) out.buttons |= Button.lunge;
      out.buttons |= touch.buttons;
    },
  };
}
