/** Keys and mouse, gamepad and thumbs. */
import { createDevices } from "@vektor/engine";
import { type Controls, createLook, createPad, isPhone } from "@vektor/shell";
import type { Kept } from "../core/keep";
import { Button } from "../core/world";

export type With = "keys" | "pad" | "touch";
export interface Hands {
  readonly with: With;
  read(out: Controls): void;
  /** Once per frame; the gamepad also goes through the menus. `self`: one's own size is on the sheet. */
  sync(playing: boolean, self: boolean, dt: number): void;
  /** Looks where the room begins. */
  face(yaw: number, pitch?: number): void;
  /** From a click or a key: takes the mouse. */
  grab(): void;
  release(): void;
}
export const KEYS = {
  up: ["KeyW"],
  left: ["KeyA"],
  down: ["KeyS"],
  right: ["KeyD"],
  jump: ["Space"],
  take: ["KeyQ"],
  give: ["KeyE"],
  use: ["KeyC", "Enter"],
  takeSelf: ["KeyF"],
  giveSelf: ["KeyG"],
  undo: ["KeyZ", "Backspace"],
  reset: ["KeyR"],
} as const;
const TURN = 2.1;
const has = (keys: ReadonlySet<string>, codes: readonly string[]): number =>
  Number(codes.some((c) => keys.has(c)));
const bits: readonly (readonly [keyof typeof KEYS, number])[] = [
  ["jump", Button.jump],
  ["take", Button.take],
  ["give", Button.give],
  ["use", Button.use],
  ["takeSelf", Button.takeSelf],
  ["giveSelf", Button.giveSelf],
  ["undo", Button.undo],
  ["reset", Button.reset],
];
/** Standard buttons of a gamepad. */
const JOY: readonly (readonly [number, number])[] = [
  [0, Button.jump],
  [6, Button.take],
  [7, Button.give],
  [2, Button.use],
  [4, Button.takeSelf],
  [5, Button.giveSelf],
  [1, Button.undo],
  [8, Button.reset],
];

export function createHands(
  root: HTMLElement,
  canvas: HTMLElement,
  kept: Kept,
  pause: () => void,
): Hands {
  // prettier-ignore
  const { keys, gamepad } = createDevices();
  const phone = isPhone();
  let playing = false;
  let used: With = phone ? "touch" : "keys";
  const look = createLook(canvas, (locked) => {
    if (!locked && playing) pause();
  });
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  /** Pressed since the last step, even if it was let go again before that. */
  let tapped = 0;
  const pad = phone
    ? createPad(sticks, {
        stick: "Walk",
        look: "Look",
        holds: [
          { name: "act", label: "Give", bit: Button.give },
          { name: "alt", label: "Take", bit: Button.take },
          { name: "jump", label: "Jump", bit: Button.jump },
          { name: "use", label: "Carry", bit: Button.use },
          { name: "from", label: "From me", bit: Button.takeSelf },
          { name: "to", label: "To me", bit: Button.giveSelf },
        ],
        taps: [
          { name: "undo", label: "Undo", run: () => (tapped |= Button.undo) },
          { name: "pause", label: "Pause", run: pause },
        ],
      })
    : null;
  // The pad's own buttons have heard it first.
  sticks.addEventListener("pointerdown", () => (tapped |= pad?.buttons ?? 0));
  document.addEventListener("mousedown", (e) => {
    if (playing && look.locked) tapped |= e.button === 0 ? Button.take : e.button === 2 ? Button.give : 0; // prettier-ignore
  });
  const was = { pause: false, way: 0, go: false };
  /** What was pressed in a menu does nothing in the room until it is let go. */
  let stale = 0;
  let [jx, jy] = [0, 0];
  addEventListener("keydown", (e) => {
    used = "keys";
    if (playing && !e.repeat)
      for (const [name, bit] of bits) if ((KEYS[name] as readonly string[]).includes(e.code)) tapped |= bit; // prettier-ignore
    if (playing && (e.code === "Space" || e.code === "Backspace" || e.code.startsWith("Arrow")))
      e.preventDefault();
  });
  addEventListener("pointerdown", (e) => {
    used = e.pointerType === "touch" ? "touch" : "keys";
    if (playing && !phone && e.target === canvas && !look.locked) look.lock();
  });
  addEventListener("contextmenu", (e) => playing && e.preventDefault());
  const pressed = (): number => {
    let out = 0;
    for (const [name, bit] of bits) if (has(keys, KEYS[name])) out |= bit;
    if (look.buttons & 1) out |= Button.take;
    if (look.buttons & 2) out |= Button.give;
    const joy = gamepad();
    if (joy) for (const [i, bit] of JOY) if (joy.buttons[i]?.pressed) out |= bit;
    if (pad?.shown) out |= pad.buttons;
    return out;
  };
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
    face(yaw, pitch = 0) {
      look.yaw = yaw;
      look.pitch = pitch;
    },
    grab() {
      if (!phone && used === "keys") look.lock();
    },
    read(out) {
      let x = has(keys, KEYS.right) - has(keys, KEYS.left);
      let y = has(keys, KEYS.up) - has(keys, KEYS.down);
      const joy = gamepad();
      if (joy) {
        const [ax, ay] = [joy.axes[0] ?? 0, joy.axes[1] ?? 0];
        if (Math.hypot(ax, ay) > 0.18) {
          [x, y] = [ax, -ay];
          used = "pad";
        }
      }
      if (pad?.shown && Math.hypot(pad.x, pad.y) > 0.12) [x, y] = [pad.x, pad.y];
      const now = pressed();
      stale &= now;
      out.x = x;
      out.y = y;
      out.buttons = (now & ~stale) | tapped;
      tapped = 0;
      out.yaw = look.yaw;
      out.pitch = look.pitch;
    },
    sync(on, self, dt) {
      if (on && !playing) {
        stale = pressed();
        tapped = 0;
      }
      playing = on;
      sticks.hidden = !on;
      look.sensitivity = 0.0022 * kept.look;
      look.invert = kept.invert;
      const joy = gamepad();
      pad?.sync(!on, joy);
      pad?.setHolds("from", self);
      pad?.setHolds("to", self);
      if (joy) {
        const down = joy.buttons[9]?.pressed ?? false;
        if (down && !was.pause && on) pause();
        was.pause = down;
        if (!on) browse(joy);
      }
      if (!on) return;
      let [tx, ty] = [has(keys, ["ArrowLeft"]) - has(keys, ["ArrowRight"]), has(keys, ["ArrowUp"]) - has(keys, ["ArrowDown"])]; // prettier-ignore
      if (joy) {
        const [ax, ay] = [joy.axes[2] ?? 0, joy.axes[3] ?? 0];
        // Slow near the middle, or nobody hits anything small.
        if (Math.hypot(ax, ay) > 0.14) [tx, ty] = [-ax * Math.abs(ax) * 1.5, -ay * Math.abs(ay) * 1.2]; // prettier-ignore
      }
      // A little run-up, so that a tap is a small turn.
      const ease = 1 - Math.exp(-14 * dt);
      jx += (tx - jx) * ease;
      jy += (ty - jy) * ease;
      look.yaw += jx * TURN * kept.look * dt;
      look.pitch += jy * TURN * 0.7 * kept.look * dt;
      if (pad) {
        look.yaw -= pad.lookX * 0.0052 * kept.look;
        look.pitch -= pad.lookY * 0.0046 * kept.look * (kept.invert ? -1 : 1);
        pad.lookX = pad.lookY = 0;
      }
      look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch));
    },
    release() {
      playing = false;
      pad?.release();
      look.unlock();
    },
  };
}
