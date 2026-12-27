/** Keys, gamepad and thumbs. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";
import { Button } from "../core/world";

export interface Hands {
  /** What was used last, for the words of hints. */
  readonly with: "keys" | "pad" | "touch";
  read(out: Controls): void;
  /** Once per frame. `playing`: the pad is shown. */
  sync(playing: boolean): void;
  release(): void;
}
const JUMP = ["Space", "KeyW", "ArrowUp", "KeyK"];
const STEAM = ["ShiftLeft", "ShiftRight", "KeyJ", "KeyX"];
const RIGHT = ["KeyD", "ArrowRight"];
const LEFT = ["KeyA", "ArrowLeft"];
const DOWN = ["KeyS", "ArrowDown"];

export function createHands(root: HTMLElement, pause: () => void): Hands {
  const { keys } = createDevices();
  const phone = isPhone();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = phone
    ? createPad(sticks, {
        stick: "Run",
        holds: [
          { name: "jump", label: "Jump", bit: Button.jump },
          { name: "steam", label: "Steam", bit: Button.steam },
        ],
      })
    : null;
  let used: Hands["with"] = phone ? "touch" : "keys";
  let start = false;
  addEventListener("keydown", (e) => {
    used = "keys";
    if (e.target === document.body && (e.code === "Space" || e.code.startsWith("Arrow")))
      e.preventDefault();
  });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
  });
  const has = (codes: readonly string[]): boolean => {
    for (const code of codes) if (keys.has(code)) return true;
    return false;
  };
  return {
    get with() {
      return used;
    },
    read(out) {
      let x = Number(has(RIGHT)) - Number(has(LEFT));
      let y = has(DOWN) ? -1 : 0;
      let buttons = (has(JUMP) ? Button.jump : 0) | (has(STEAM) ? Button.steam : 0);
      const joy = navigator.getGamepads?.().find((g) => g) ?? null;
      if (joy) {
        const down = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
        const [ax, ay] = [joy.axes[0] ?? 0, joy.axes[1] ?? 0];
        const way = Number(down(15)) - Number(down(14));
        if (Math.abs(ax) > 0.25 || way) x = way || ax;
        if (ay > 0.7 || down(13)) y = -1;
        if (down(0)) buttons |= Button.jump;
        if (down(2) || down(1) || down(5) || down(7)) buttons |= Button.steam;
        if (joy.buttons.some((b) => b.pressed) || Math.abs(ax) > 0.4) used = "pad";
        if (down(9) && !start) pause();
        start = down(9);
      }
      if (pad?.shown) {
        if (Math.abs(pad.x) > 0.18) x = Math.sign(pad.x) * Math.min(1, Math.abs(pad.x) * 1.5);
        // Straight down only, or running hard would slam.
        if (pad.y < -0.82) y = -1;
        buttons |= pad.buttons;
      }
      out.x = x;
      out.y = y;
      out.buttons = buttons;
    },
    sync(playing) {
      sticks.hidden = !playing;
      pad?.sync(!playing, navigator.getGamepads?.().find((g) => g) ?? null);
    },
    release: () => pad?.release(),
  };
}
