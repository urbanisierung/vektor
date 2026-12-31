/** Keys and mouse, gamepad and thumbs. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";
import { BUTTON } from "../core/sim";

export type With = "keys" | "pad" | "touch";
export interface Hands {
  /** What was used last, for the words. */
  readonly with: With;
  read(out: Controls): void;
  /** Once per frame; the gamepad also goes through the menus. `duel`: blade and ward are of use. */
  sync(playing: boolean, duel: boolean): void;
  release(): void;
}
export const KEYS = {
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  up: ["KeyW", "ArrowUp"],
  down: ["KeyS", "ArrowDown"],
  leap: ["Space"],
  careful: ["ShiftLeft", "ShiftRight"],
  ember: ["KeyE", "Enter"],
  thrust: ["KeyJ", "KeyX"],
  parry: ["KeyK", "KeyC"],
} as const;
const pressed = (keys: ReadonlySet<string>, codes: readonly string[]): number =>
  Number(codes.some((c) => keys.has(c)));
const joystick = (): Gamepad | null => navigator.getGamepads?.().find((g) => g) ?? null;
/** From here on a stick means all of a direction. */
const FULL = 0.45;
const way = (v: number): number => (Math.abs(v) > FULL ? Math.sign(v) : 0);

export function createHands(root: HTMLElement, view: HTMLElement, pause: () => void): Hands {
  const { keys } = createDevices();
  const phone = isPhone();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = phone
    ? createPad(sticks, {
        stick: "Move",
        holds: [
          { name: "leap", label: "Leap", bit: BUTTON.leap },
          { name: "ember", label: "Ember", bit: BUTTON.ember },
          { name: "careful", label: "Careful", bit: BUTTON.careful },
          { name: "thrust", label: "Thrust", bit: BUTTON.thrust },
          { name: "parry", label: "Parry", bit: BUTTON.parry },
        ],
      })
    : null;
  let used: With = phone ? "touch" : "keys";
  let fighting: boolean | null = null;
  let mouse = 0;
  const was = { pause: false, way: 0, go: false };
  addEventListener("keydown", (e) => {
    used = "keys";
    if (e.target === document.body && (e.code === "Space" || e.code.startsWith("Arrow")))
      e.preventDefault();
  });
  view.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
    else if (e.pointerType === "mouse") mouse |= e.button === 2 ? BUTTON.parry : e.button === 0 ? BUTTON.thrust : 0; // prettier-ignore
  });
  addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") mouse = 0;
  });
  view.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("blur", () => (mouse = 0));
  /** From button to button, and presses it. */
  const browse = (joy: Gamepad): void => {
    const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
    const tilt = (joy.axes[0] ?? 0) + (joy.axes[1] ?? 0);
    const to = Math.abs(tilt) > 0.5 ? Math.sign(tilt) : Number(down(15) || down(13)) - Number(down(14) || down(12)); // prettier-ignore
    if (to && to !== was.way) {
      used = "pad";
      const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + to + all.length) % all.length]?.focus();
    }
    was.way = to;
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
      let bits = mouse;
      if (pressed(keys, KEYS.leap)) bits |= BUTTON.leap;
      if (pressed(keys, KEYS.careful)) bits |= BUTTON.careful;
      if (pressed(keys, KEYS.ember)) bits |= BUTTON.ember;
      if (pressed(keys, KEYS.thrust)) bits |= BUTTON.thrust;
      if (pressed(keys, KEYS.parry)) bits |= BUTTON.parry;
      const joy = joystick();
      if (joy) {
        const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
        const [jx, jy] = [way(joy.axes[0] ?? 0), -way(joy.axes[1] ?? 0)];
        x ||= jx || Number(down(15)) - Number(down(14));
        y ||= jy || Number(down(12)) - Number(down(13));
        // What was held to choose something is not a leap yet.
        if (!down(0)) was.go = false;
        else if (!was.go) bits |= BUTTON.leap;
        if (down(2)) bits |= BUTTON.thrust;
        if (down(1)) bits |= BUTTON.parry;
        if (down(3) || down(7)) bits |= BUTTON.ember;
        if (down(4) || down(5) || down(6)) bits |= BUTTON.careful;
        if (joy.buttons.some((b) => b.pressed) || jx || jy) used = "pad";
        if (down(9) && !was.pause) pause();
        was.pause = down(9);
      }
      if (pad?.shown) {
        x ||= way(pad.x);
        y ||= way(pad.y * 0.8);
        bits |= pad.buttons;
      }
      out.x = x;
      out.y = y;
      out.buttons = bits;
    },
    sync(playing, duel) {
      sticks.hidden = !playing;
      const joy = joystick();
      pad?.sync(!playing, joy);
      if (pad && duel !== fighting) {
        fighting = duel;
        pad.setHolds("thrust", duel);
        pad.setHolds("parry", duel);
        pad.setHolds("careful", !duel);
      }
      if (joy && !playing) browse(joy);
    },
    release() {
      pad?.release();
      mouse = 0;
    },
  };
}
