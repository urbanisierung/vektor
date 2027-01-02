/** Keys, mouse, gamepad and thumbs. A stick and one button do all the work; the rest is looking around. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";
import { ACT_BIT } from "../core/sim";
import type { Eye } from "./eye";

export type With = "keys" | "pad" | "touch";
export interface Hands {
  /** What was used last, for the words. */
  readonly with: With;
  read(out: Controls): void;
  /** Once per frame: looking around, and the gamepad in menus. */
  sync(playing: boolean, dt: number): void;
  release(): void;
}
export const KEYS = {
  up: ["KeyW", "ArrowUp"],
  left: ["KeyA", "ArrowLeft"],
  down: ["KeyS", "ArrowDown"],
  right: ["KeyD", "ArrowRight"],
  act: ["Space", "KeyE"],
  turnLeft: ["KeyQ"],
  turnRight: ["KeyR"],
  nearer: ["KeyZ", "Equal", "NumpadAdd"],
  further: ["KeyX", "Minus", "NumpadSubtract"],
} as const;
export interface Taps {
  pause(): void;
  seed(by: number): void;
  book(): void;
  card(): void;
}
const pressed = (keys: ReadonlySet<string>, codes: readonly string[]): number =>
  Number(codes.some((c) => keys.has(c)));
const joystick = (): Gamepad | null => navigator.getGamepads?.().find((g) => g) ?? null;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** From the way on the screen to the way on the shell, for a camera turned by `turn`. */
export function heading(right: number, up: number, turn: number): [number, number] {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return [up * s - right * c, up * c + right * s];
}

export function createHands(root: HTMLElement, view: HTMLElement, eye: Eye, taps: Taps): Hands {
  const { keys } = createDevices();
  const phone = isPhone();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = phone
    ? createPad(sticks, {
        stick: "Walk",
        look: "Look",
        holds: [{ name: "act", label: "Do", bit: ACT_BIT, turns: false }],
      })
    : null;
  let used: With = phone ? "touch" : "keys";
  let live = false;
  /** A tap counts, even when it is over before the next picture on a slow computer. */
  let tapped = false;
  const was = new Set<number>();
  let way = 0;
  addEventListener("keydown", (e) => {
    used = "keys";
    if (live && !e.repeat && (KEYS.act as readonly string[]).includes(e.code)) tapped = true;
    if (e.target === document.body && (e.code === "Space" || e.code.startsWith("Arrow")))
      e.preventDefault();
  });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
  });
  sticks.addEventListener("pointerdown", () => {
    if (live && pad?.buttons) tapped = true;
  });
  const zoom = (by: number): void => {
    eye.zoom = clamp(eye.zoom + by, 0, 1);
  };
  const turn = (x: number, y: number): void => {
    eye.turn -= x;
    eye.tip = clamp(eye.tip + y, -0.6, 1);
  };
  view.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (live) zoom(clamp(e.deltaY, -120, 120) * 0.0009);
  }, { passive: false }); // prettier-ignore
  view.addEventListener("contextmenu", (e) => e.preventDefault());
  view.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" && live) view.setPointerCapture(e.pointerId);
  });
  view.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch" && live && e.buttons) turn(e.movementX * 0.0055, e.movementY * 0.004); // prettier-ignore
  });
  /** From button to button, and presses it. */
  const browse = (joy: Gamepad): void => {
    const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
    const tilt = Math.abs(joy.axes[0] ?? 0) > Math.abs(joy.axes[1] ?? 0) ? joy.axes[0]! : (joy.axes[1] ?? 0); // prettier-ignore
    const to = Math.abs(tilt) > 0.5 ? Math.sign(tilt) : Number(down(15) || down(13)) - Number(down(14) || down(12)); // prettier-ignore
    if (to && to !== way) {
      used = "pad";
      const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
      const at = all.indexOf(document.activeElement as HTMLElement);
      const next = all[(at + to + all.length) % all.length];
      next?.focus();
      next?.scrollIntoView({ block: "nearest" });
    }
    way = to;
    if (fresh(joy, 0)) (document.activeElement as HTMLElement | null)?.click();
    if (fresh(joy, 1) || fresh(joy, 9)) taps.pause();
  };
  /** Pressed just now. */
  const fresh = (joy: Gamepad, i: number): boolean => {
    const down = joy.buttons[i]?.pressed ?? false;
    const now = down && !was.has(i);
    if (down) was.add(i);
    else was.delete(i);
    return now;
  };
  return {
    get with() {
      return used;
    },
    read(out) {
      let x = pressed(keys, KEYS.right) - pressed(keys, KEYS.left);
      let y = pressed(keys, KEYS.up) - pressed(keys, KEYS.down);
      let act = tapped || pressed(keys, KEYS.act) > 0;
      tapped = false;
      const joy = joystick();
      if (joy) {
        const [ax, ay] = [joy.axes[0] ?? 0, joy.axes[1] ?? 0];
        if (Math.hypot(ax, ay) > 0.22) [x, y] = [ax, -ay];
        const down = joy.buttons[0]?.pressed ?? false;
        // What was held to press a button of a menu is no work yet.
        if (!down) was.delete(0);
        act ||= down && !was.has(0);
        if (joy.buttons.some((b) => b.pressed) || Math.hypot(ax, ay) > 0.4) used = "pad";
      }
      if (pad?.shown) {
        const far = Math.hypot(pad.x, pad.y);
        if (far > 0.12) {
          // At full speed after half the way: thumbs are not joysticks.
          const more = Math.min(1.8, 1 / far);
          [x, y] = [pad.x * more, pad.y * more];
        }
        act ||= pad.buttons !== 0;
      }
      [out.x, out.y] = heading(x, y, eye.yaw);
      out.buttons = act ? ACT_BIT : 0;
    },
    sync(playing, dt) {
      live = playing;
      if (!playing) tapped = false;
      sticks.hidden = !playing;
      const joy = joystick();
      pad?.sync(!playing, joy);
      if (joy && !playing) browse(joy);
      if (!playing) return;
      turn((pressed(keys, KEYS.turnRight) - pressed(keys, KEYS.turnLeft)) * dt * 1.9, 0);
      zoom((pressed(keys, KEYS.further) - pressed(keys, KEYS.nearer)) * dt * 0.7);
      if (pad) {
        turn(pad.lookX * 0.006, 0);
        // Up and down is near and far: there is no wheel on a pane of glass.
        zoom(pad.lookY * 0.0022);
        pad.lookX = pad.lookY = 0;
      }
      if (!joy) return;
      const [rx, ry] = [joy.axes[2] ?? 0, joy.axes[3] ?? 0];
      if (Math.abs(rx) > 0.2) turn(rx * dt * 2.2, 0);
      if (Math.abs(ry) > 0.2) zoom(ry * dt * 0.7);
      if (fresh(joy, 9)) taps.pause();
      if (fresh(joy, 5)) taps.seed(1);
      if (fresh(joy, 4)) taps.seed(-1);
      if (fresh(joy, 3)) taps.book();
      if (fresh(joy, 8)) taps.card();
    },
    release: () => pad?.release(),
  };
}
