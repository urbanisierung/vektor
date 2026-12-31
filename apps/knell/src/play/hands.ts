/** Keys, mouse, gamepad and thumbs, all to the same few buttons. */
import { createDevices } from "@vektor/engine";
import { type Controls, createLook, createPad, isPhone, type Pad } from "@vektor/shell";
import { Button } from "../core/world";
import type { Kept } from "../core/keep";
import type { Eye } from "./eye";

export type With = "keys" | "pad" | "touch";
export interface Hands {
  /** What was used last, for the words. */
  readonly with: With;
  read(out: Controls): void;
  /** Once per frame; the gamepad also goes through the menus. */
  sync(playing: boolean, dt: number): void;
  /** Takes the mouse: only from a click or a key. */
  take(): void;
  release(): void;
  /** Which thumb buttons there are just now. */
  offer(use: string | null, tones: readonly (string | null)[]): void;
}
export const KEYS = {
  up: ["KeyW"],
  left: ["KeyA"],
  down: ["KeyS"],
  right: ["KeyD"],
  turnLeft: ["ArrowLeft"],
  turnRight: ["ArrowRight"],
  turnUp: ["ArrowUp"],
  turnDown: ["ArrowDown"],
  run: ["ShiftLeft", "ShiftRight"],
  dodge: ["Space"],
  light: ["KeyJ"],
  heavy: ["KeyK"],
  tap: ["KeyE", "KeyL"],
  use: ["KeyF", "Enter"],
  drink: ["KeyR"],
  tone1: ["KeyQ"],
  tone2: ["KeyC"],
  lock: ["Tab"],
  next: ["KeyX"],
} as const;
const BITS = [
  "run",
  "dodge",
  "light",
  "heavy",
  "tap",
  "use",
  "drink",
  "tone1",
  "tone2",
  "lock",
  "next",
] as const;
const pressed = (keys: ReadonlySet<string>, codes: readonly string[]): number => {
  for (const c of codes) if (keys.has(c)) return 1;
  return 0;
};
const joystick = (): Gamepad | null => {
  const all = navigator.getGamepads?.() ?? [];
  for (const g of all) if (g) return g;
  return null;
};
const bent = (v: number): number =>
  Math.abs(v) < 0.14 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.14) / 0.86) ** 1.6;
/** Ticks that a tap on the glass counts as held. */
const TAP = 4;

export function createHands(
  root: HTMLElement,
  canvas: HTMLElement,
  eye: Eye,
  kept: Kept,
  pause: () => void,
): Hands {
  // prettier-ignore
  const { keys } = createDevices();
  const phone = isPhone();
  let playing = false;
  let used: With = phone ? "touch" : "keys";
  let tapped = 0;
  let taps = 0;
  const look = createLook(canvas, (locked) => {
    // Esc gives the mouse back, and that is also a pause.
    if (!locked && playing) pause();
  });
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const tap = (bit: number) => (): void => {
    tapped = bit;
    taps = TAP;
  };
  const pad: Pad | null = phone
    ? createPad(sticks, {
        stick: "Walk",
        look: "Look",
        holds: [
          { name: "light", label: "Strike", bit: Button.light },
          { name: "dodge", label: "Dodge", bit: Button.dodge },
          { name: "still", label: "Still", bit: Button.tap },
          { name: "heavy", label: "Heavy", bit: Button.heavy },
          { name: "tone1", label: "Tone", bit: Button.tone1 },
          { name: "tone2", label: "Tone", bit: Button.tone2 },
        ],
        taps: [
          { name: "use", label: "Use", run: tap(Button.use) },
          { name: "drink", label: "Draught", run: tap(Button.drink) },
          { name: "lock", label: "Hold", run: tap(Button.lock) },
        ],
      })
    : null;
  const button = (name: string): HTMLElement | null =>
    sticks.querySelector<HTMLElement>(`.${name}`);
  // A thumb that is down and up again between two pictures counts, too.
  let brief = 0;
  let briefs = 0;
  for (const name of ["light", "dodge", "still", "heavy", "tone1", "tone2"] as const)
    button(name)?.addEventListener("pointerdown", () => {
      brief |= Button[name === "still" ? "tap" : name];
      briefs = 2;
    });
  const names = { use: button("use"), tone1: button("tone1"), tone2: button("tone2") };
  const was = { pause: false, way: 0, go: false, flick: false };
  addEventListener("keydown", (e) => {
    used = "keys";
    if (!playing) return;
    if (e.code === "Tab" || e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  });
  addEventListener("pointerdown", (e) => {
    used = e.pointerType === "touch" ? "touch" : "keys";
    if (playing && e.pointerType === "mouse" && !look.locked && e.target === canvas) look.lock();
  });
  addEventListener("contextmenu", (e) => {
    if (playing) e.preventDefault();
  });
  addEventListener(
    "wheel",
    () => {
      if (playing) tap(Button.next)();
    },
    { passive: true },
  );
  /** From button to button, and presses it. */
  const browse = (joy: Gamepad): void => {
    const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
    const tilt = (joy.axes[0] ?? 0) + (joy.axes[1] ?? 0);
    const way = Math.abs(tilt) > 0.5 ? Math.sign(tilt) : Number(down(15) || down(13)) - Number(down(14) || down(12)); // prettier-ignore
    if (way && way !== was.way) {
      used = "pad";
      const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
      const at = all.indexOf(document.activeElement as HTMLElement);
      const next = all[(at + way + all.length) % all.length];
      next?.focus();
      next?.scrollIntoView?.({ block: "nearest" });
    }
    was.way = way;
    if (down(0) && !was.go) (document.activeElement as HTMLElement | null)?.click();
    if (down(1) && !was.pause)
      document.querySelector<HTMLElement>(".menu:not([hidden]) [data-back]")?.click();
    was.pause = down(1) || down(9);
    was.go = down(0);
  };
  return {
    get with() {
      return used;
    },
    take() {
      if (!phone && used === "keys" && matchMedia("(pointer: fine)").matches) look.lock();
    },
    read(out) {
      let x = pressed(keys, KEYS.right) - pressed(keys, KEYS.left);
      let y = pressed(keys, KEYS.up) - pressed(keys, KEYS.down);
      let buttons = 0;
      for (const b of BITS) if (pressed(keys, KEYS[b])) buttons |= Button[b];
      if (look.locked) {
        if (look.buttons & 1) buttons |= Button.light;
        if (look.buttons & 2) buttons |= Button.heavy;
        if (look.buttons & 4) buttons |= Button.lock;
      }
      const joy = joystick();
      if (joy) {
        const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
        const [ax, ay] = [bent(joy.axes[0] ?? 0), bent(joy.axes[1] ?? 0)];
        if (ax || ay) [x, y] = [ax, -ay];
        // What was held to leave a menu is not a word yet.
        if (!down(0)) was.go = false;
        if (down(0) && !was.go) buttons |= Button.use;
        if (down(1)) buttons |= Button.dodge | Button.run;
        if (down(2)) buttons |= Button.drink;
        if (down(3)) buttons |= Button.tone2;
        if (down(4)) buttons |= Button.tap;
        if (down(5)) buttons |= Button.light;
        if (down(6)) buttons |= Button.tone1;
        if (down(7)) buttons |= Button.heavy;
        if (down(11)) buttons |= Button.lock;
        const flick = Math.abs(joy.axes[2] ?? 0) > 0.8;
        if (flick && !was.flick) buttons |= Button.next;
        was.flick = flick;
        if (joy.buttons.some((b) => b.pressed) || ax || ay) used = "pad";
        if (down(9) && !was.pause) pause();
        was.pause = down(9);
      }
      if (pad?.shown) {
        const far = Math.hypot(pad.x, pad.y);
        if (far > 0.14) {
          // A walk up to the middle of the way, a run at the rim.
          const more = Math.min(1.5, 1 / far);
          [x, y] = [pad.x * more, pad.y * more];
          if (far > 0.94) buttons |= Button.run;
        }
        buttons |= pad.buttons;
      }
      if (taps > 0) {
        taps--;
        buttons |= tapped;
      }
      if (briefs > 0) {
        briefs--;
        buttons |= brief;
      } else brief = 0;
      out.x = x;
      out.y = y;
      out.yaw = eye.yaw;
      out.pitch = eye.pitch;
      out.buttons = buttons;
    },
    sync(now, dt) {
      if (now !== playing) {
        playing = now;
        if (!now) look.unlock();
      }
      sticks.hidden = !playing;
      const joy = joystick();
      pad?.sync(!playing, joy);
      if (joy && !playing) browse(joy);
      if (!playing) {
        look.yaw = look.pitch = 0;
        return;
      }
      // The mouse moves the shell's look from nought; the eye takes it.
      const { turn, turned } = kept;
      const up = turned ? -1 : 1;
      eye.yaw += look.yaw * turn;
      eye.pitch += look.pitch * turn * up;
      look.yaw = look.pitch = 0;
      const sx = pressed(keys, KEYS.turnLeft) - pressed(keys, KEYS.turnRight);
      const sy = pressed(keys, KEYS.turnUp) - pressed(keys, KEYS.turnDown);
      eye.yaw += sx * dt * 2.3 * turn;
      eye.pitch += sy * dt * 1.3 * turn * up;
      if (joy) {
        eye.yaw -= bent(joy.axes[2] ?? 0) * dt * 3.2 * turn;
        eye.pitch -= bent(joy.axes[3] ?? 0) * dt * 2 * turn * up;
      }
      if (pad) {
        eye.yaw -= pad.lookX * 0.0062 * turn;
        eye.pitch -= pad.lookY * 0.0046 * turn * up;
        pad.lookX = pad.lookY = 0;
      }
    },
    release() {
      pad?.release();
      taps = briefs = brief = 0;
      look.unlock();
    },
    offer(use, tones) {
      if (!pad) return;
      if (names.use) {
        names.use.hidden = !use;
        if (use && names.use.textContent !== use) names.use.textContent = use;
      }
      for (const [i, name] of (["tone1", "tone2"] as const).entries()) {
        const el = names[name];
        const text = tones[i] ?? null;
        if (!el) continue;
        if (el.hidden !== !text) pad.setHolds(name, text !== null);
        if (text && el.textContent !== text) el.textContent = text;
      }
    },
  };
}
