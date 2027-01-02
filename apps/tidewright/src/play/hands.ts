/** Keys and mouse, gamepad, thumbs. Whoever has no mouse turns with the arrows and works with J and K. */
import { createDevices } from "@vektor/engine";
import { type Controls, createLook, createPad, isPhone, type Look } from "@vektor/shell";
import { Bit } from "../core/sim";

export type With = "keys" | "pad" | "touch";
export interface Acts {
  pause(): void;
  pack(): void;
  almanac(): void;
  /** To a place in the belt, or some places on. */
  slot(to: number, by?: boolean): void;
  /** Whether the world is there to be played in. */
  playing(): boolean;
}
export interface Hands {
  readonly look: Look;
  readonly with: With;
  read(out: Controls): void;
  /** Once per frame; the gamepad also goes through the menus. */
  sync(playing: boolean, dt: number): void;
  release(): void;
  /** Takes the mouse, where there is one. */
  take(): void;
}
export const KEYS = {
  ahead: ["KeyW"],
  left: ["KeyA"],
  back: ["KeyS"],
  right: ["KeyD"],
  jump: ["Space"],
  run: ["ShiftLeft", "ShiftRight"],
  dig: ["KeyJ"],
  use: ["KeyK", "KeyF"],
  pack: ["KeyE", "Tab"],
  almanac: ["KeyM"],
} as const;
const TURN = 1.9;
const joystick = (): Gamepad | null => navigator.getGamepads?.().find((g) => g) ?? null;
const soft = (v: number): number => (Math.abs(v) < 0.14 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.14) / 0.86) ** 1.6); // prettier-ignore

export function createHands(
  root: HTMLElement,
  canvas: HTMLElement,
  acts: Acts,
  turn: () => number,
): Hands {
  // prettier-ignore
  const { keys } = createDevices();
  const phone = isPhone();
  let taken = false;
  const look = createLook(canvas, (locked) => {
    // The browser takes its time: a book opened meanwhile needs the pointer back.
    if (locked && !acts.playing()) {
      taken = false;
      return look.unlock();
    }
    if (taken && !locked && acts.playing()) acts.pause();
    taken = locked;
  });
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = phone
    ? createPad(sticks, {
        stick: "Walk",
        look: "Look",
        holds: [
          { name: "act", label: "Dig", bit: Bit.dig },
          { name: "use", label: "Use", bit: Bit.use },
          { name: "jump", label: "Jump", bit: Bit.jump },
        ],
        taps: [{ name: "pack", label: "Pack", run: acts.pack }],
      })
    : null;
  let used: With = phone ? "touch" : "keys";
  let way = 0;
  /** Buttons of the gamepad in the last frame. */
  let was = 0;
  /** Seconds that the stick has been at its rim: then one runs. */
  let far = 0;
  const down = (codes: readonly string[]): boolean => codes.some((c) => keys.has(c));
  addEventListener("keydown", (e) => {
    used = "keys";
    if (e.target instanceof HTMLInputElement || !acts.playing()) return;
    if (e.code === "Space" || e.code === "Tab" || e.code.startsWith("Arrow")) e.preventDefault();
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    const n = /^Digit([1-8])$/.exec(e.code);
    if (n) acts.slot(Number(n[1]) - 1);
    // Prevented: game.ts hears the same key and would close at once what it has just opened.
    else if ((KEYS.pack as readonly string[]).includes(e.code)) {
      e.preventDefault();
      acts.pack();
    } else if ((KEYS.almanac as readonly string[]).includes(e.code)) {
      e.preventDefault();
      acts.almanac();
    }
  });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
  });
  canvas.addEventListener("mousedown", () => {
    if (acts.playing() && !look.locked && !phone) look.lock();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  let rolled = 0;
  addEventListener(
    "wheel",
    (e) => {
      if (!acts.playing()) return;
      rolled += Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 60);
      if (Math.abs(rolled) < 1) return;
      acts.slot(Math.sign(rolled), true);
      rolled = 0;
    },
    { passive: true },
  );
  const browse = (joy: Gamepad, pressed: (i: number) => boolean): void => {
    const held = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
    const tilt = (joy.axes[0] ?? 0) + (joy.axes[1] ?? 0);
    const to = Math.abs(tilt) > 0.5 ? Math.sign(tilt) : Number(held(15) || held(13)) - Number(held(14) || held(12)); // prettier-ignore
    if (to && to !== way) {
      used = "pad";
      const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
      all[(all.indexOf(document.activeElement as HTMLElement) + to + all.length) % all.length]?.focus(); // prettier-ignore
    }
    way = to;
    if (pressed(0)) (document.activeElement as HTMLElement | null)?.click();
    if (pressed(1)) dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }));
  };
  return {
    look,
    get with() {
      return used;
    },
    read(out) {
      let x = Number(down(KEYS.right)) - Number(down(KEYS.left));
      let y = Number(down(KEYS.ahead)) - Number(down(KEYS.back));
      let buttons = 0;
      if (down(KEYS.jump)) buttons |= Bit.jump;
      if (down(KEYS.run)) buttons |= Bit.run;
      if (down(KEYS.dig) || look.buttons & 1) buttons |= Bit.dig;
      if (down(KEYS.use) || look.buttons & 2) buttons |= Bit.use;
      const joy = joystick();
      if (joy) {
        const held = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
        const [ax, ay] = [joy.axes[0] ?? 0, joy.axes[1] ?? 0];
        if (Math.hypot(ax, ay) > 0.2) [x, y] = [ax, -ay];
        if (held(0)) buttons |= Bit.jump;
        if (held(10) || held(1)) buttons |= Bit.run;
        if (held(7)) buttons |= Bit.dig;
        if (held(6) || held(2)) buttons |= Bit.use;
      }
      if (pad?.shown) {
        const size = Math.hypot(pad.x, pad.y);
        if (size > 0.12) {
          const more = Math.min(1.5, 1 / size);
          [x, y] = [pad.x * more, pad.y * more];
        }
        if (far > 0.8) buttons |= Bit.run;
        buttons |= pad.buttons;
      }
      out.x = x;
      out.y = y;
      out.buttons = buttons;
      out.yaw = look.yaw;
      out.pitch = look.pitch;
    },
    sync(playing, dt) {
      sticks.hidden = !playing;
      look.sensitivity = 0.0022 * turn();
      const joy = joystick();
      pad?.sync(!playing, joy);
      let now = 0;
      if (joy) for (let i = 0; i < 16; i++) if (joy.buttons[i]?.pressed) now |= 1 << i;
      const pressed = (i: number): boolean => ((now & ~was) >> i) % 2 === 1;
      if (!playing) {
        far = 0;
        if (joy) browse(joy, pressed);
        was = now;
        return;
      }
      let [tx, ty] = [0, 0];
      if (keys.has("ArrowLeft")) tx--;
      if (keys.has("ArrowRight")) tx++;
      if (keys.has("ArrowUp")) ty--;
      if (keys.has("ArrowDown")) ty++;
      if (joy) {
        const [ax, ay] = [soft(joy.axes[2] ?? 0), soft(joy.axes[3] ?? 0)];
        if (ax || ay || now) used = "pad";
        tx += ax * 1.5;
        ty += ay * 1.5;
        if (pressed(9)) acts.pause();
        if (pressed(3)) acts.pack();
        if (pressed(8)) acts.almanac();
        if (pressed(4) || pressed(14)) acts.slot(-1, true);
        if (pressed(5) || pressed(15)) acts.slot(1, true);
      }
      was = now;
      const step = TURN * turn() * dt;
      const up = look.invert ? -1 : 1;
      look.yaw -= tx * step;
      look.pitch -= ty * step * 0.8 * up;
      if (pad) {
        look.yaw -= pad.lookX * 0.0062 * turn();
        look.pitch -= pad.lookY * 0.0052 * turn() * up;
        pad.lookX = pad.lookY = 0;
        far = Math.hypot(pad.x, pad.y) > 0.94 ? far + dt : 0;
      }
      look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch));
    },
    release() {
      pad?.release();
      if (look.locked) {
        taken = false;
        look.unlock();
      }
    },
    take() {
      if (!phone && !look.locked) look.lock();
    },
  };
}
