/** Keys, gamepad and thumbs. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";
import { Button } from "../core/world";

export interface Hands {
  /** What was used last, for the words of hints. */
  readonly with: "keys" | "pad" | "touch";
  /** Codes of the keys that are down. */
  readonly keys: ReadonlySet<string>;
  read(out: Controls): void;
  /** Once per frame. `playing`: the pad is shown. */
  sync(playing: boolean): void;
  release(): void;
}
export const KEYS = {
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  jump: ["Space", "KeyW", "ArrowUp", "KeyK"],
  steam: ["ShiftLeft", "ShiftRight", "KeyJ", "KeyX"],
  down: ["KeyS", "ArrowDown"],
} as const;

const has = (keys: ReadonlySet<string>, codes: readonly string[]): boolean => {
  for (const code of codes) if (keys.has(code)) return true;
  return false;
};
export function readKeys(
  keys: ReadonlySet<string>,
  out: Pick<Controls, "x" | "y" | "buttons">,
): void {
  out.x = Number(has(keys, KEYS.right)) - Number(has(keys, KEYS.left));
  out.y = has(keys, KEYS.down) ? -1 : 0;
  out.buttons =
    (has(keys, KEYS.jump) ? Button.jump : 0) | (has(keys, KEYS.steam) ? Button.steam : 0);
}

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
  return {
    keys,
    get with() {
      return used;
    },
    read(out) {
      readKeys(keys, out);
      let { x, y, buttons } = out;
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
