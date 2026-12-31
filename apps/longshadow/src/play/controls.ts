/** Keyboard, mouse, gamepad and touch, mapped to the sim's controls and the game's own actions. */
import { createDevices, type Devices } from "@vektor/engine";
import { Button } from "@vektor/longshadow-wasm";
import type { Controls, Look } from "@vektor/shell";
import { ACTIONS, type Action, type Settings } from "./api";
import { touch } from "./touch";

const DEADZONE = 0.14;
/** The look stick at full travel, radians per second: about 200 degrees. */
const TURN = 3.5;
/** Radians per CSS pixel of a dragging finger. */
const DRAG = 0.005;
/** As far as the game lets the mouse look up and down. */
const PITCH = 1.2;
/** Mouse pixels from the middle of the hour ring to its rim. */
const RING = 120;
/** A stick pushed this far picks on the ring; let go, the pick stays. */
const PICK = 0.5;
/** `MouseEvent.buttons` bit of each `MouseEvent.button`. */
const MOUSE_BITS = [1, 4, 2, 8, 16];
const HOUR_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6"] as const;

const FORWARD = ACTIONS.indexOf("forward");
const BACK = ACTIONS.indexOf("back");
const LEFT = ACTIONS.indexOf("left");
const RIGHT = ACTIONS.indexOf("right");
const SPRINT = ACTIONS.indexOf("sprint");
const GUARD = ACTIONS.indexOf("guard");
const HOUR = ACTIONS.indexOf("hour");
/** The sim's bit of each action, 0 for those it does not know. */
const BITS = ACTIONS.map((a): number => (a in Button ? Button[a as keyof typeof Button] : 0));

/** Zero near the centre, rescaled so the travel stays continuous up to 1. */
export function deadzone(v: number): number {
  const size = Math.abs(v);
  return size <= DEADZONE ? 0 : Math.sign(v) * Math.min(1, (size - DEADZONE) / (1 - DEADZONE));
}

export function createControls(settings: Settings, look: Look, devices: Devices = createDevices()) {
  let pad: Gamepad | null = null;
  let menu = false;
  /** Per action: down now, down in the last poll, and held over from before a menu. */
  const down = ACTIONS.map(() => false);
  const was = ACTIONS.map(() => false);
  const blocked = ACTIONS.map(() => false);
  const pressed = ACTIONS.map(() => false);
  let blockedTouch = 0;
  const keyWas = HOUR_KEYS.map(() => false);
  let hourKey = -1;

  let sprinting = false;
  let guarding = false;
  let ringOn = false;
  let ringHeld = false;
  let touchHour = false;
  const hourAim = { x: 0, y: 0 };
  /** Mouse movement since the last poll, and summed since the ring opened. */
  let movedX = 0;
  let movedY = 0;
  let sumX = 0;
  let sumY = 0;
  /** The view stands still while the ring is open. */
  let yaw = 0;
  let pitch = 0;
  globalThis.addEventListener?.("mousemove", (e) => {
    movedX += (e as MouseEvent).movementX;
    movedY += (e as MouseEvent).movementY;
  });

  const raw = (i: number): boolean => {
    const action = ACTIONS[i]!;
    const codes = settings.bindings[action];
    for (let k = 0; k < codes.length; k++) {
      const code = codes[k]!;
      if (devices.keys.has(code)) return true;
      if (code.startsWith("Mouse") && look.buttons & (MOUSE_BITS[Number(code.slice(5))] ?? 0))
        return true;
    }
    const buttons = settings.pad[action];
    for (let k = 0; k < buttons.length; k++) {
      if (pad?.buttons[buttons[k]!]?.pressed) return true;
    }
    return i === HOUR && touch.hour;
  };

  const pick = (x: number, y: number): void => {
    const size = Math.max(1, Math.hypot(x, y));
    hourAim.x = x / size;
    hourAim.y = y / size;
  };
  const turn = (dx: number, dy: number): void => {
    look.yaw -= dx;
    const up = settings.invertY ? dy : -dy;
    look.pitch = Math.max(-PITCH, Math.min(PITCH, look.pitch + up));
  };

  const ring = (): void => {
    if (settings.toggle.hour) {
      if (pressed[HOUR]) ringOn = !ringOn;
      // A finger holds the hour itself: toggled or not, the ring closes with it.
      if (hourKey >= 0 || (touchHour && !touch.hour)) ringOn = false;
    } else ringOn = down[HOUR]!;
    const open = ringOn && !menu;
    // A finger may have dragged and let go since the last poll.
    const dragged = touch.hour || touchHour;
    touchHour = touch.hour;
    if (open && !ringHeld) {
      hourAim.x = hourAim.y = sumX = sumY = 0;
      yaw = look.yaw;
      pitch = look.pitch;
    } else if (ringHeld && !menu) {
      // Also in the poll that closes it: the mouse has turned the view since the last one.
      look.yaw = yaw;
      look.pitch = pitch;
      if (movedX || movedY) {
        sumX += movedX / RING;
        sumY -= movedY / RING;
        const size = Math.max(1, Math.hypot(sumX, sumY));
        sumX /= size;
        sumY /= size;
        pick(sumX, sumY);
      }
    }
    const closing = ringHeld && !open && !menu;
    ringHeld = open;
    movedX = movedY = 0;
    if (dragged && (open || closing) && (touch.hourX || touch.hourY))
      pick(touch.hourX, touch.hourY);
    if (!open) return;
    const x = pad?.axes[2] ?? 0;
    const y = pad?.axes[3] ?? 0;
    const size = Math.hypot(x, y);
    if (size > PICK) pick(x / size, -y / size);
  };

  return {
    /** Each frame, also in menus. */
    poll(dt: number): void {
      pad = devices.gamepad();
      look.sensitivity = 0.0022 * settings.sensitivity;
      look.invert = settings.invertY;
      for (let i = 0; i < ACTIONS.length; i++) {
        const now = raw(i);
        if (menu) blocked[i] = now;
        else if (!now) blocked[i] = false;
        // Edges ignore the block: a press is new by itself, and menus need them.
        pressed[i] = now && !was[i];
        was[i] = now;
        down[i] = now && !blocked[i];
      }
      blockedTouch = menu ? touch.buttons : blockedTouch & touch.buttons;
      hourKey = -1;
      for (let i = 0; i < HOUR_KEYS.length; i++) {
        const now = devices.keys.has(HOUR_KEYS[i]!);
        if (now && !keyWas[i]) hourKey = i;
        keyWas[i] = now;
      }
      if (!menu) {
        if (pressed[SPRINT] && !blocked[SPRINT]) sprinting = !sprinting;
        if (pressed[GUARD] && !blocked[GUARD]) guarding = !guarding;
      }
      ring();
      if (!menu && !ringHeld) {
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
    },
    read(out: Controls): void {
      out.yaw = look.yaw;
      out.pitch = look.pitch;
      out.x = out.y = out.buttons = 0;
      if (menu) return;
      if (!ringHeld) {
        out.x = Number(down[RIGHT]) - Number(down[LEFT]) || deadzone(pad?.axes[0] ?? 0) || touch.x;
        out.y =
          Number(down[FORWARD]) - Number(down[BACK]) || -deadzone(pad?.axes[1] ?? 0) || touch.y;
      }
      for (let i = 0; i < ACTIONS.length; i++) if (down[i]) out.buttons |= BITS[i]!;
      if (settings.toggle.sprint) {
        out.buttons = sprinting ? out.buttons | Button.sprint : out.buttons & ~Button.sprint;
      }
      if (settings.toggle.guard) {
        out.buttons = guarding ? out.buttons | Button.guard : out.buttons & ~Button.guard;
      }
      out.buttons |= touch.buttons & ~blockedTouch;
    },
    /** True once per press, in the frame of the `poll` that saw it. */
    taken(action: "pause" | "map" | "journal" | "use"): boolean {
      const i = ACTIONS.indexOf(action as Action);
      const hit = pressed[i]!;
      pressed[i] = false;
      return hit;
    },
    /** It is held right now. */
    holds: (action: Action): boolean => down[ACTIONS.indexOf(action)]!,
    /** The hour ring is open. */
    get hourHeld(): boolean {
      return ringHeld;
    },
    /** -1..1, `y` up. Zero when the ring opens; stays readable after it closes. */
    hourAim: hourAim as Readonly<typeof hourAim>,
    /** 0..5 for a digit key 1..6 pressed in this frame, else -1. */
    takeHourKey(): number {
      const key = hourKey;
      hourKey = -1;
      return key;
    },
    setMenu(open: boolean): void {
      menu = touch.menu = open;
      // What is held right now must be let go before it counts again.
      for (let i = 0; i < ACTIONS.length; i++) {
        blocked[i] = raw(i);
        was[i] = blocked[i]!;
        down[i] = false;
      }
      blockedTouch = touch.buttons;
      sprinting = guarding = ringOn = ringHeld = false;
      movedX = movedY = 0;
    },
  };
}
