/** Keys, gamepad and thumbs. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";
import { Button } from "../core/world";
import type { With } from "./words";

export interface Hands {
  /** What was used last, for the words. */
  readonly with: With;
  /** In the lesson Enter belongs to its card. */
  lesson: boolean;
  read(out: Controls): void;
  /** Once per frame. `act`: what the button does now, null for nothing. */
  sync(playing: boolean, act: string | null): void;
  release(): void;
}
export const KEYS = {
  right: ["KeyD", "ArrowRight"],
  left: ["KeyA", "ArrowLeft"],
  act: ["Space", "KeyE", "Enter"],
  back: ["KeyR"],
} as const;
/** In the lesson Enter skips a step. */
const LESSON = KEYS.act.filter((k) => k !== "Enter");

export function createHands(root: HTMLElement, pause: () => void, back: () => void): Hands {
  const { keys } = createDevices();
  const phone = isPhone();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = phone
    ? createPad(sticks, { stick: "Walk", holds: [{ name: "act", label: "Lift", bit: Button.act }] })
    : null;
  const button = [...sticks.querySelectorAll("button")].find((b) => b.textContent === "Lift");
  let used: With = phone ? "touch" : "keys";
  let says = "Lift";
  const was = { pause: false, back: false };
  addEventListener("keydown", (e) => {
    used = "keys";
    if (e.target === document.body && (e.code === "Space" || e.code.startsWith("Arrow")))
      e.preventDefault();
    if (e.code === KEYS.back[0] && !e.repeat) back();
  });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
  });
  const has = (codes: readonly string[]): boolean => {
    for (const code of codes) if (keys.has(code)) return true;
    return false;
  };
  const hands: Hands = {
    lesson: false,
    get with() {
      return used;
    },
    read(out) {
      let x = Number(has(KEYS.right)) - Number(has(KEYS.left));
      let act = has(hands.lesson ? LESSON : KEYS.act);
      const joy = navigator.getGamepads?.().find((g) => g) ?? null;
      if (joy) {
        const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
        const ax = joy.axes[0] ?? 0;
        const way = Number(down(15)) - Number(down(14));
        if (Math.abs(ax) > 0.25 || way) x = way || ax;
        act ||= down(0) || down(2);
        if (joy.buttons.some((b) => b.pressed) || Math.abs(ax) > 0.4) used = "pad";
        if (down(9) && !was.pause) pause();
        if (down(3) && !was.back) back();
        [was.pause, was.back] = [down(9), down(3)];
      }
      if (pad?.shown) {
        if (Math.abs(pad.x) > 0.18) x = Math.sign(pad.x) * Math.min(1, Math.abs(pad.x) * 1.4);
        act ||= pad.buttons !== 0;
      }
      out.x = x;
      out.y = 0;
      out.buttons = act ? Button.act : 0;
    },
    sync(playing, act) {
      sticks.hidden = !playing;
      pad?.sync(!playing, navigator.getGamepads?.().find((g) => g) ?? null);
      if (!button) return;
      button.classList.toggle("idle", !act);
      if (act && act !== says) button.textContent = says = act;
    },
    release: () => pad?.release(),
  };
  return hands;
}
