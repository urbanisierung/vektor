/** Keys, gamepad and thumbs. One stick and one button are the whole game. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";
import { DASH_BIT } from "../core/sim";

export type With = "keys" | "pad" | "touch";
export interface Hands {
  /** What was used last, for the words. */
  readonly with: With;
  read(out: Controls): void;
  /** Once per frame; the gamepad also goes through the menus. */
  sync(playing: boolean, rested: boolean): void;
  release(): void;
}
export const KEYS = {
  up: ["KeyW", "ArrowUp"],
  left: ["KeyA", "ArrowLeft"],
  down: ["KeyS", "ArrowDown"],
  right: ["KeyD", "ArrowRight"],
  dash: ["Space", "ShiftLeft", "ShiftRight", "KeyJ"],
} as const;
const pressed = (keys: ReadonlySet<string>, codes: readonly string[]): number =>
  Number(codes.some((c) => keys.has(c)));

const joystick = (): Gamepad | null => navigator.getGamepads?.().find((g) => g) ?? null;

export function createHands(root: HTMLElement, pause: () => void): Hands {
  const { keys } = createDevices();
  const phone = isPhone();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = phone
    ? createPad(sticks, { stick: "Walk", holds: [{ name: "act", label: "Dash", bit: DASH_BIT }] })
    : null;
  const button = [...sticks.querySelectorAll("button")].find((b) => b.textContent === "Dash");
  let used: With = phone ? "touch" : "keys";
  let ready = true;
  const was = { pause: false, way: 0, go: false };
  addEventListener("keydown", (e) => {
    used = "keys";
    if (e.target === document.body && (e.code === "Space" || e.code.startsWith("Arrow")))
      e.preventDefault();
  });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
  });
  /** From button to button, and presses it. */
  const browse = (joy: Gamepad): void => {
    const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
    const tilt = (joy.axes[0] ?? 0) + (joy.axes[1] ?? 0);
    const way = Math.abs(tilt) > 0.5 ? Math.sign(tilt) : Number(down(15) || down(13)) - Number(down(14) || down(12)); // prettier-ignore
    if (way && way !== was.way) {
      used = "pad";
      const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + way + all.length) % all.length]?.focus();
    }
    was.way = way;
    if (down(0) && !was.go) (document.activeElement as HTMLElement | null)?.click();
    was.go = down(0);
  };
  return {
    get with() {
      return used;
    },
    read(out) {
      let x = pressed(keys, KEYS.right) - pressed(keys, KEYS.left);
      let y = pressed(keys, KEYS.up) - pressed(keys, KEYS.down);
      let dash = pressed(keys, KEYS.dash) > 0;
      const joy = joystick();
      if (joy) {
        const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
        const [ax, ay] = [joy.axes[0] ?? 0, joy.axes[1] ?? 0];
        const [px, py] = [Number(down(15)) - Number(down(14)), Number(down(12)) - Number(down(13))];
        if (Math.hypot(ax, ay) > 0.22) [x, y] = [ax, -ay];
        else if (px || py) [x, y] = [px, py];
        // What was held to choose a card is not a dash yet.
        if (!down(0)) was.go = false;
        dash ||= (down(0) && !was.go) || down(1) || down(7);
        if (joy.buttons.some((b) => b.pressed) || Math.hypot(ax, ay) > 0.4) used = "pad";
        if (down(9) && !was.pause) pause();
        was.pause = down(9);
      }
      if (pad?.shown) {
        if (Math.hypot(pad.x, pad.y) > 0.12) {
          // At full speed after half the way: thumbs are not joysticks.
          const more = Math.min(1.8, 1 / Math.hypot(pad.x, pad.y));
          [x, y] = [pad.x * more, pad.y * more];
        }
        dash ||= pad.buttons !== 0;
      }
      out.x = x;
      out.y = y;
      out.buttons = dash ? DASH_BIT : 0;
    },
    sync(playing, rested) {
      sticks.hidden = !playing;
      const joy = joystick();
      pad?.sync(!playing, joy);
      if (joy && !playing) browse(joy);
      if (rested !== ready) button?.classList.toggle("idle", !(ready = rested));
    },
    release: () => pad?.release(),
  };
}
